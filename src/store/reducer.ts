import type { RuneType } from '../enums'
import {
    addStartingRune,
    endAdventure,
    gainRune,
    removeRune,
    removeStartingRune,
    resetStartingRunes
} from '../domain/bag-contents'
import {
    defaultRunesFor,
    logEntry,
    MAX_LOG_ENTRIES,
    newId,
    nowIso,
    trimUndo
} from '../domain/campaign'
import { freeDraw, returnAll, returnRune } from '../domain/bag'
import { addDraw } from '../domain/luck'
import { exhaustHeroCard, refreshHeroCard } from '../domain/hero-card'
import { drawForTest, endTest, isValidTest, redrawForTest } from '../domain/hero-test'
import {
    canJoinCombat,
    canStartResolution,
    combatOf,
    endCombatForHero,
    exhaustInPlanning,
    moveRune,
    nextCombatNumber,
    placeGroup,
    planningOf,
    sendBackToBag,
    startPlanning,
    startResolution,
    stopPlanning,
    COMBAT_END_XP,
    type CombatEnd,
    type RunePlace
} from '../domain/combat'
import type {
    AppData,
    BagState,
    Campaign,
    CampaignCharacter,
    Combat,
    HeroPlanning,
    HeroTest,
    Journal,
    LogEntry,
    LogKind,
    Progress,
    UndoEntry,
    UndoKind
} from '../types'

export type Action =
    | { type: 'campaign/create'; campaign: Campaign }
    | { type: 'campaign/import'; campaigns: Campaign[] }
    | { type: 'campaign/delete'; campaignId: string }
    | {
          type: 'campaign/update'
          campaignId: string
          changes: Partial<Pick<Campaign, 'name' | 'notes'>>
      }
    | { type: 'character/add'; campaignId: string; character: CampaignCharacter }
    | { type: 'character/remove'; campaignId: string; characterId: string }
    | { type: 'character/move'; campaignId: string; characterId: string; offset: -1 | 1 }
    | { type: 'character/select'; campaignId: string; characterId: string }
    | {
          type: 'character/update'
          campaignId: string
          characterId: string
          changes: Partial<Pick<CampaignCharacter, 'name' | 'notes'>>
      }
    | {
          type: 'character/rune'
          campaignId: string
          characterId: string
          rune: RuneType
          /** 1 gains a rune, -1 removes one (a gained rune first). */
          delta: 1 | -1
          /** Set to change the starting runes (the hero card) instead. */
          starting?: boolean | undefined
      }
    | { type: 'character/reset-runes'; campaignId: string; characterId: string }
    | { type: 'campaign/end-adventure'; campaignId: string }
    | { type: 'campaign/journal'; campaignId: string; journal: Journal }
    | {
          type: 'character/progress'
          campaignId: string
          characterId: string
          progress: Progress
          /** Set for a change the players may undo (XP, level up). A feat rename is not undoable. */
          undoKind?: UndoKind | undefined
      }
    | { type: 'campaign/undo'; campaignId: string }
    | {
          /** A free draw for a card effect. Not in a combat, nor during a test. */
          type: 'free/draw'
          campaignId: string
          characterId: string
          /** The runes drawn at random from the bag, outside the reducer. */
          runes: RuneType[]
      }
    /** Puts one rune of a free draw back in the bag: `index` in the runes on the table. */
    | { type: 'free/return'; campaignId: string; characterId: string; index: number }
    /** Puts every rune of a free draw back in the bag. */
    | { type: 'free/return-all'; campaignId: string; characterId: string }
    | {
          type: 'bag/set'
          campaignId: string
          characterId: string
          bag: BagState
          entry?: LogEntry | undefined
      }
    | {
          type: 'combat/start'
          campaignId: string
          /** The id of the new combat, made outside the reducer. */
          combatId: string
          /** A hero of the region, not in a combat yet. */
          characterId: string
          /** The other heroes of that region who fight too. A hero already in a combat stays out. */
          others?: string[] | undefined
      }
    | {
          type: 'combat/draw'
          campaignId: string
          characterId: string
          /** The runes drawn at random from the bag, outside the reducer. */
          runes: RuneType[]
      }
    | {
          type: 'combat/move'
          campaignId: string
          characterId: string
          from: RunePlace
          index: number
      }
    | { type: 'combat/stop'; campaignId: string; characterId: string }
    | {
          type: 'combat/send-back'
          campaignId: string
          characterId: string
          /** The index of the rune on the feats. */
          index: number
      }
    | {
          type: 'combat/end'
          campaignId: string
          /** The combat that ends. The other combats of the campaign go on. */
          combatId: string
          /** Enemies defeated (each hero in the combat gains 1 XP) or Combat over (no XP). */
          end: CombatEnd
      }
    /**
     * "Start resolution" for a combat whose heroes are all done planning: the effect of each
     * hero's Miss track is kept from then on.
     */
    | { type: 'combat/resolve'; campaignId: string; combatId: string }
    /** "Exhaust hero card" in planning: the card flips and the last group returns to the bag. */
    | { type: 'combat/exhaust'; campaignId: string; characterId: string }
    /** A forced exhaust: an effect flips the hero card, and no rune returns to the bag. */
    | { type: 'character/exhaust'; campaignId: string; characterId: string }
    | { type: 'character/refresh'; campaignId: string; characterId: string }
    | {
          /** The draw of a test: it starts the test. Not in a combat, nor during another test. */
          type: 'test/draw'
          campaignId: string
          characterId: string
          test: HeroTest
          /** The runes drawn at random from every rune of the bag, outside the reducer. */
          runes: RuneType[]
      }
    | {
          /** "Exhaust and draw again": the card flips, the runes drawn go back, `runes` come out. */
          type: 'test/redraw'
          campaignId: string
          characterId: string
          runes: RuneType[]
      }
    | { type: 'test/end'; campaignId: string; characterId: string }

/** The undo step of each end of a combat. */
const END_UNDO_KINDS: Record<CombatEnd, UndoKind> = {
    victory: 'combat-victory',
    over: 'combat-end'
}

/** The free draw actions. */
type FreeAction = Extract<Action, { type: 'free/draw' | 'free/return' | 'free/return-all' }>

/** The single source of the undo step and the log entry of each free draw action. */
const FREE_KINDS = {
    'free/draw': 'free',
    'free/return': 'return',
    'free/return-all': 'reset'
} as const satisfies Record<FreeAction['type'], LogKind & UndoKind>

/** The change of a character/rune action: a gain or a removal, of any rune or of a starting rune. */
const RUNE_CHANGES = {
    [1]: { bag: gainRune, starting: addStartingRune },
    [-1]: { bag: removeRune, starting: removeStartingRune }
} as const

const updateCampaign = (
    state: AppData,
    campaignId: string,
    update: (campaign: Campaign) => Campaign
): AppData => {
    const index = state.campaigns.findIndex((campaign) => campaign.id === campaignId)
    const current = state.campaigns[index]
    if (!current) return state
    const next = update(current)
    if (next === current) return state
    const campaigns = [...state.campaigns]
    campaigns[index] = { ...next, updatedAt: nowIso() }
    return { ...state, campaigns }
}

const updateCharacter = (
    state: AppData,
    campaignId: string,
    characterId: string,
    update: (character: CampaignCharacter) => CampaignCharacter
): AppData =>
    updateCampaign(state, campaignId, (campaign) => {
        const index = campaign.characters.findIndex((character) => character.id === characterId)
        const current = campaign.characters[index]
        if (!current) return campaign
        const next = update(current)
        if (next === current) return campaign
        const characters = [...campaign.characters]
        characters[index] = next
        return { ...campaign, characters }
    })

/** The state of a character before an action, for the undo list. */
const snapshot = (character: CampaignCharacter, kind: UndoKind, group?: string): UndoEntry => ({
    id: newId(),
    characterId: character.id,
    kind,
    ...(group === undefined ? {} : { group }),
    runes: character.runes,
    gained: character.gained,
    bag: character.bag,
    log: character.log,
    luck: character.luck,
    progress: character.progress,
    exhausted: character.exhausted,
    test: character.test
})

const restore = (current: CampaignCharacter, entry: UndoEntry): CampaignCharacter => ({
    ...current,
    runes: entry.runes,
    gained: entry.gained,
    bag: entry.bag,
    log: entry.log,
    luck: entry.luck,
    exhausted: entry.exhausted,
    test: entry.test ?? null,
    // Names and the class are not undo steps: keep the ones typed since the snapshot.
    progress: {
        ...entry.progress,
        heroClass: current.progress.heroClass,
        feats: entry.progress.feats.map((feat) => ({
            ...feat,
            customName:
                current.progress.feats.find((item) => item.slot === feat.slot)?.customName ?? null
        }))
    }
})

/**
 * Updates one character and keeps its state before the change in the undo list of the campaign.
 */
const updateCharacterWithUndo = (
    state: AppData,
    campaignId: string,
    characterId: string,
    kind: UndoKind,
    update: (character: CampaignCharacter) => CampaignCharacter
): AppData =>
    updateCampaign(state, campaignId, (campaign) => {
        const index = campaign.characters.findIndex((character) => character.id === characterId)
        const current = campaign.characters[index]
        if (!current) return campaign
        const next = update(current)
        if (next === current) return campaign
        const characters = [...campaign.characters]
        characters[index] = next
        // A series of bag or XP changes on one character is one undo step: it keeps the state before the series.
        const last = campaign.undo.at(-1)
        if (
            (kind === 'edit' || kind === 'xp') &&
            last?.kind === kind &&
            last.characterId === characterId
        ) {
            return { ...campaign, characters }
        }
        const entry = snapshot(current, kind)
        return { ...campaign, characters, undo: trimUndo([...campaign.undo, entry]) }
    })

const isInCombat = (state: AppData, campaignId: string, characterId: string): boolean => {
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    return campaign !== undefined && planningOf(campaign, characterId) !== undefined
}

/** True when the combat of the hero is in resolution: planning actions are over for it. */
const isInResolution = (state: AppData, campaignId: string, characterId: string): boolean => {
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    return campaign !== undefined && combatOf(campaign, characterId)?.resolution !== undefined
}

/** The combats with the planning of one hero replaced in the combat the hero is in. */
const withPlanning = (combats: Combat[], planning: HeroPlanning): Combat[] =>
    combats.map((combat) =>
        combat.heroes.some((item) => item.characterId === planning.characterId)
            ? {
                  ...combat,
                  heroes: combat.heroes.map((item) =>
                      item.characterId === planning.characterId ? planning : item
                  )
              }
            : combat
    )

/** The combats without the heroes that are not in the campaign any more. An empty combat goes. */
const keepKnownHeroes = (combats: Combat[], characters: CampaignCharacter[]): Combat[] => {
    const known = (id: string) => characters.some((character) => character.id === id)
    return combats.flatMap((combat): Combat[] => {
        const heroes = combat.heroes.filter((planning) => known(planning.characterId))
        if (heroes.length === combat.heroes.length) return [combat]
        if (heroes.length === 0) return []
        const { resolution, ...rest } = combat
        const kept = resolution?.filter((effect) => known(effect.characterId))
        return [{ ...rest, heroes, ...(kept ? { resolution: kept } : {}) }]
    })
}

type CombatChange = { character: CampaignCharacter; planning: HeroPlanning }

/**
 * Updates one hero and its planning in the combat of the campaign, and keeps the state of both
 * before the change in the undo list.
 */
const updateCombatWithUndo = (
    state: AppData,
    campaignId: string,
    characterId: string,
    kind: UndoKind,
    update: (character: CampaignCharacter, planning: HeroPlanning) => CombatChange | null
): AppData =>
    updateCampaign(state, campaignId, (campaign) => {
        const index = campaign.characters.findIndex((character) => character.id === characterId)
        const current = campaign.characters[index]
        const planning = planningOf(campaign, characterId)
        if (!current || !planning) return campaign
        const change = update(current, planning)
        if (!change) return campaign
        const characters = [...campaign.characters]
        characters[index] = change.character
        const entry: UndoEntry = { ...snapshot(current, kind), combats: campaign.combats }
        return {
            ...campaign,
            characters,
            combats: withPlanning(campaign.combats, change.planning),
            undo: trimUndo([...campaign.undo, entry])
        }
    })

const withLog = (character: CampaignCharacter, entry: LogEntry): LogEntry[] =>
    [entry, ...character.log].slice(0, MAX_LOG_ENTRIES)

const isInTest = (state: AppData, campaignId: string, characterId: string): boolean =>
    Boolean(
        state.campaigns
            .find((campaign) => campaign.id === campaignId)
            ?.characters.find((character) => character.id === characterId)?.test
    )

/** A change that puts every rune back in the bag also ends the test of the hero. */
const withoutTest = (character: CampaignCharacter): CampaignCharacter =>
    character.test === null ? character : { ...character, test: null }

/** The runes of a free draw leave the bag for the table, with a log entry and the luck stats. */
const drawFree = (character: CampaignCharacter, runes: RuneType[]): CampaignCharacter => {
    const bag = freeDraw(character.bag, runes)
    if (!bag) return character
    return {
        ...character,
        bag,
        log: withLog(character, logEntry(FREE_KINDS['free/draw'], runes)),
        luck: addDraw(character.luck, character.bag.inBag, runes)
    }
}

/** Puts runes of a free draw back in the bag, with a log entry. Nothing returned: no change. */
const putBackFree = (
    character: CampaignCharacter,
    type: 'free/return' | 'free/return-all',
    result: { bag: BagState; returned: RuneType[] }
): CampaignCharacter =>
    result.returned.length === 0
        ? character
        : {
              ...character,
              bag: result.bag,
              log: withLog(character, logEntry(FREE_KINDS[type], result.returned))
          }

/**
 * Applies a free draw action to its hero, with its undo step. A hero in a combat or a test keeps
 * its runes: the free draw waits for the end.
 */
const updateFreeDraw = (
    state: AppData,
    action: FreeAction,
    update: (character: CampaignCharacter) => CampaignCharacter
): AppData =>
    isInCombat(state, action.campaignId, action.characterId) ||
    isInTest(state, action.campaignId, action.characterId)
        ? state
        : updateCharacterWithUndo(
              state,
              action.campaignId,
              action.characterId,
              FREE_KINDS[action.type],
              update
          )

export const reducer = (state: AppData, action: Action): AppData => {
    switch (action.type) {
        case 'campaign/create':
            return { ...state, campaigns: [...state.campaigns, action.campaign] }
        case 'campaign/import':
            return { ...state, campaigns: [...state.campaigns, ...action.campaigns] }
        case 'campaign/delete':
            return {
                ...state,
                campaigns: state.campaigns.filter((campaign) => campaign.id !== action.campaignId)
            }
        case 'campaign/update':
            return updateCampaign(state, action.campaignId, (campaign) => ({
                ...campaign,
                ...action.changes
            }))
        case 'character/add':
            return updateCampaign(state, action.campaignId, (campaign) => ({
                ...campaign,
                characters: [...campaign.characters, action.character],
                activeCharacterId: campaign.activeCharacterId ?? action.character.id
            }))
        case 'character/remove':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const characters = campaign.characters.filter(
                    (character) => character.id !== action.characterId
                )
                if (characters.length === campaign.characters.length) return campaign
                const activeCharacterId =
                    campaign.activeCharacterId === action.characterId
                        ? (characters[0]?.id ?? null)
                        : campaign.activeCharacterId
                const undo = campaign.undo.filter(
                    (entry) => entry.characterId !== action.characterId
                )
                const combats = keepKnownHeroes(campaign.combats, characters)
                return { ...campaign, characters, activeCharacterId, undo, combats }
            })
        case 'character/move':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const from = campaign.characters.findIndex(
                    (character) => character.id === action.characterId
                )
                const to = from + action.offset
                if (from === -1 || to < 0 || to >= campaign.characters.length) return campaign
                const characters = [...campaign.characters]
                const [moved] = characters.splice(from, 1)
                if (!moved) return campaign
                characters.splice(to, 0, moved)
                return { ...campaign, characters }
            })
        case 'character/select':
            return updateCampaign(state, action.campaignId, (campaign) =>
                campaign.activeCharacterId === action.characterId ||
                !campaign.characters.some((character) => character.id === action.characterId)
                    ? campaign
                    : { ...campaign, activeCharacterId: action.characterId }
            )
        case 'character/update':
            return updateCharacter(state, action.campaignId, action.characterId, (character) => ({
                ...character,
                ...action.changes
            }))
        case 'character/rune':
            // In a combat or a test, the runes on the table belong to it: only a rune in the bag can go.
            if (
                action.delta === -1 &&
                (isInCombat(state, action.campaignId, action.characterId) ||
                    isInTest(state, action.campaignId, action.characterId)) &&
                !state.campaigns
                    .find((campaign) => campaign.id === action.campaignId)
                    ?.characters.find((character) => character.id === action.characterId)
                    ?.bag.inBag.includes(action.rune)
            )
                return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'edit',
                (character) =>
                    RUNE_CHANGES[action.delta][action.starting ? 'starting' : 'bag'](
                        character,
                        action.rune
                    )
            )
        case 'character/reset-runes':
            if (isInCombat(state, action.campaignId, action.characterId)) return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'reset-runes',
                (character) => {
                    const runes = defaultRunesFor(character)
                    return runes ? withoutTest(resetStartingRunes(character, runes)) : character
                }
            )
        case 'campaign/end-adventure':
            return updateCampaign(state, action.campaignId, (campaign) => {
                // The end of an adventure would break the planning of a combat: end every combat first.
                if (campaign.combats.length > 0) return campaign
                // One undo step for the whole party: every entry of the action shares a group.
                const group = newId()
                const entries: UndoEntry[] = []
                const characters = campaign.characters.map((character) => {
                    const next = endAdventure(character)
                    if (next === character) return character
                    entries.push(snapshot(character, 'end-adventure', group))
                    return withoutTest(next)
                })
                if (entries.length === 0) return campaign
                return {
                    ...campaign,
                    characters,
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'free/draw':
            return updateFreeDraw(state, action, (character) => drawFree(character, action.runes))
        case 'free/return':
            return updateFreeDraw(state, action, (character) =>
                putBackFree(character, action.type, returnRune(character.bag, action.index))
            )
        case 'free/return-all':
            return updateFreeDraw(state, action, (character) =>
                putBackFree(character, action.type, returnAll(character.bag))
            )
        case 'bag/set': {
            // The free draw mode does not apply to a hero in a combat or a test.
            if (
                isInCombat(state, action.campaignId, action.characterId) ||
                isInTest(state, action.campaignId, action.characterId)
            )
                return state
            const { entry } = action
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                entry?.kind ?? 'reset',
                (character) => ({
                    ...character,
                    bag: action.bag,
                    log: entry ? withLog(character, entry) : character.log,
                    luck:
                        entry && (entry.kind === 'draw' || entry.kind === 'test')
                            ? addDraw(character.luck, character.bag.inBag, entry.runes)
                            : character.luck
                })
            )
        }
        case 'character/progress': {
            const update = (character: CampaignCharacter) =>
                character.progress === action.progress
                    ? character
                    : { ...character, progress: action.progress }
            return action.undoKind
                ? updateCharacterWithUndo(
                      state,
                      action.campaignId,
                      action.characterId,
                      action.undoKind,
                      update
                  )
                : updateCharacter(state, action.campaignId, action.characterId, update)
        }
        case 'combat/start':
            return updateCampaign(state, action.campaignId, (campaign) => {
                // The heroes of one region start a new combat. A hero is in one combat at most.
                if (campaign.combats.some((combat) => combat.id === action.combatId))
                    return campaign
                const ids = [action.characterId, ...(action.others ?? [])]
                const heroes = campaign.characters.filter(
                    (character) => ids.includes(character.id) && canJoinCombat(campaign, character)
                )
                if (heroes.length === 0) return campaign
                // One undo step for every hero of the start.
                const group = heroes.length > 1 ? newId() : undefined
                const entries: UndoEntry[] = []
                const plannings: HeroPlanning[] = []
                const characters = campaign.characters.map((character) => {
                    if (!heroes.includes(character)) return character
                    entries.push({
                        ...snapshot(character, 'combat-start', group),
                        combats: campaign.combats
                    })
                    const result = startPlanning(character.bag, character.id)
                    plannings.push(result.planning)
                    return {
                        ...character,
                        bag: result.bag,
                        log:
                            result.returned.length > 0
                                ? withLog(character, logEntry('reset', result.returned))
                                : character.log
                    }
                })
                return {
                    ...campaign,
                    characters,
                    combats: [
                        ...campaign.combats,
                        {
                            id: action.combatId,
                            number: nextCombatNumber(campaign.combats),
                            heroes: plannings
                        }
                    ],
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'combat/draw':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'combat-draw',
                (character, planning) => {
                    const result = placeGroup(character.bag, planning, action.runes)
                    if (result.planning === planning) return null
                    return {
                        character: {
                            ...character,
                            bag: result.bag,
                            log: withLog(character, logEntry('draw', action.runes)),
                            luck: addDraw(character.luck, character.bag.inBag, action.runes)
                        },
                        planning: result.planning
                    }
                }
            )
        case 'combat/move':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'combat-move',
                (character, planning) => {
                    const result = moveRune(character.bag, planning, action.from, action.index)
                    if (result.planning === planning) return null
                    return {
                        character: { ...character, bag: result.bag },
                        planning: result.planning
                    }
                }
            )
        case 'combat/stop':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'combat-stop',
                (character, planning) => {
                    const stopped = stopPlanning(planning)
                    return stopped === planning ? null : { character, planning: stopped }
                }
            )
        case 'combat/send-back':
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'combat-return',
                (character, planning) => {
                    const result = sendBackToBag(character.bag, planning, action.index)
                    if (result.planning === planning) return null
                    return {
                        character: { ...character, bag: result.bag },
                        planning: result.planning
                    }
                }
            )
        case 'combat/end':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const combat = campaign.combats.find((item) => item.id === action.combatId)
                if (!combat) return campaign
                const inIt = (id: string) => combat.heroes.some((item) => item.characterId === id)
                // One undo step for every hero in the combat; the steps keep the combats too.
                const group = newId()
                const kind = END_UNDO_KINDS[action.end]
                const xp = COMBAT_END_XP[action.end]
                const entries: UndoEntry[] = []
                const characters = campaign.characters.map((character) => {
                    if (!inIt(character.id)) return character
                    entries.push({
                        ...snapshot(character, kind, group),
                        combats: campaign.combats
                    })
                    const { hero, returned } = endCombatForHero(character, xp)
                    return returned.length > 0
                        ? { ...hero, log: withLog(hero, logEntry('reset', returned)) }
                        : hero
                })
                return {
                    ...campaign,
                    characters,
                    combats: campaign.combats.filter((item) => item !== combat),
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'combat/resolve':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const combat = campaign.combats.find((item) => item.id === action.combatId)
                if (!combat || !canStartResolution(combat)) return campaign
                const inIt = (id: string) => combat.heroes.some((item) => item.characterId === id)
                const isExhausted = (id: string) =>
                    campaign.characters.find((character) => character.id === id)?.exhausted ?? false
                // One undo step for every hero in the combat; the steps keep the combats.
                const group = combat.heroes.length > 1 ? newId() : undefined
                const entries = campaign.characters
                    .filter((character) => inIt(character.id))
                    .map((character): UndoEntry => ({
                        ...snapshot(character, 'combat-resolve', group),
                        combats: campaign.combats
                    }))
                return {
                    ...campaign,
                    combats: campaign.combats.map((item) =>
                        item === combat ? startResolution(item, isExhausted) : item
                    ),
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'combat/exhaust':
            // "Exhaust hero card" is a planning action: no more once the combat is in resolution.
            if (isInResolution(state, action.campaignId, action.characterId)) return state
            return updateCombatWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'exhaust-card',
                (character, planning) => {
                    const result = exhaustInPlanning(character, planning)
                    if (!result) return null
                    return {
                        character: {
                            ...result.hero,
                            log: withLog(character, logEntry('exhaust', result.returned))
                        },
                        planning: result.planning
                    }
                }
            )
        case 'character/exhaust':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'forced-exhaust',
                exhaustHeroCard
            )
        case 'character/refresh':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'refresh',
                refreshHeroCard
            )
        case 'test/draw': {
            const { test, runes } = action
            if (!isValidTest(test) || isInCombat(state, action.campaignId, action.characterId))
                return state
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'test-draw',
                (character) => {
                    if (character.test) return character
                    const result = drawForTest(character.bag, runes)
                    if (!result) return character
                    const log =
                        result.returned.length > 0
                            ? withLog(character, logEntry('reset', result.returned))
                            : character.log
                    const before = [...character.bag.inBag, ...character.bag.drawn]
                    return {
                        ...character,
                        test: { type: test.type, difficulty: test.difficulty },
                        bag: result.bag,
                        log: withLog({ ...character, log }, logEntry('test', runes)),
                        luck: addDraw(character.luck, before, runes)
                    }
                }
            )
        }
        case 'test/redraw':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'test-redraw',
                (character) => {
                    if (!character.test) return character
                    const result = redrawForTest(character, action.runes)
                    if (!result) return character
                    const exhausted = withLog(character, logEntry('exhaust', result.returned))
                    const before = [...character.bag.inBag, ...result.returned]
                    return {
                        ...result.hero,
                        log: withLog(
                            { ...character, log: exhausted },
                            logEntry('test', action.runes)
                        ),
                        luck: addDraw(character.luck, before, action.runes)
                    }
                }
            )
        case 'test/end':
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'test-end',
                (character) => {
                    if (!character.test) return character
                    const result = endTest(character.bag)
                    return {
                        ...character,
                        test: null,
                        bag: result.bag,
                        log:
                            result.returned.length > 0
                                ? withLog(character, logEntry('reset', result.returned))
                                : character.log
                    }
                }
            )
        case 'campaign/journal':
            return updateCampaign(state, action.campaignId, (campaign) => ({
                ...campaign,
                journal: action.journal
            }))
        case 'campaign/undo':
            return updateCampaign(state, action.campaignId, (campaign) => {
                const last = campaign.undo.at(-1)
                if (!last) return campaign
                let start = campaign.undo.length - 1
                while (last.group !== undefined && campaign.undo[start - 1]?.group === last.group)
                    start--
                const entries = campaign.undo.slice(start)
                const undo = campaign.undo.slice(0, start)
                const characters = campaign.characters.map((character) => {
                    const entry = entries.find((item) => item.characterId === character.id)
                    return entry ? restore(character, entry) : character
                })
                // A step that changed the combats restores them; any other step leaves them as they are.
                const withCombats = entries.find((item) => item.combats !== undefined)
                const combats = withCombats?.combats
                    ? keepKnownHeroes(withCombats.combats, characters)
                    : campaign.combats
                // A single step selects its character again; a party step keeps the selection.
                const owner = characters.find((character) => character.id === last.characterId)
                const activeCharacterId =
                    last.group === undefined && owner ? owner.id : campaign.activeCharacterId
                return { ...campaign, characters, undo, combats, activeCharacterId }
            })
    }
}
