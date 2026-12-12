import type { RuneType } from '../enums'
import {
    addStartingRune,
    endAdventure,
    gainRune,
    removeRune,
    removeStartingRune,
    resetStartingRunes
} from '../domain/bag-contents'
import { defaultRunesFor, MAX_LOG_ENTRIES, newId, nowIso, trimUndo } from '../domain/campaign'
import { addDraw } from '../domain/luck'
import type {
    AppData,
    BagState,
    Campaign,
    CampaignCharacter,
    Journal,
    LogEntry,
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
          type: 'bag/set'
          campaignId: string
          characterId: string
          bag: BagState
          entry?: LogEntry | undefined
      }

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
    progress: character.progress
})

const restore = (current: CampaignCharacter, entry: UndoEntry): CampaignCharacter => ({
    ...current,
    runes: entry.runes,
    gained: entry.gained,
    bag: entry.bag,
    log: entry.log,
    luck: entry.luck,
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
                return { ...campaign, characters, activeCharacterId, undo }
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
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                'reset-runes',
                (character) => {
                    const runes = defaultRunesFor(character)
                    return runes ? resetStartingRunes(character, runes) : character
                }
            )
        case 'campaign/end-adventure':
            return updateCampaign(state, action.campaignId, (campaign) => {
                // One undo step for the whole party: every entry of the action shares a group.
                const group = newId()
                const entries: UndoEntry[] = []
                const characters = campaign.characters.map((character) => {
                    const next = endAdventure(character)
                    if (next !== character)
                        entries.push(snapshot(character, 'end-adventure', group))
                    return next
                })
                if (entries.length === 0) return campaign
                return {
                    ...campaign,
                    characters,
                    undo: trimUndo([...campaign.undo, ...entries])
                }
            })
        case 'bag/set': {
            const { entry } = action
            return updateCharacterWithUndo(
                state,
                action.campaignId,
                action.characterId,
                entry?.kind ?? 'reset',
                (character) => ({
                    ...character,
                    bag: action.bag,
                    log: entry
                        ? [entry, ...character.log].slice(0, MAX_LOG_ENTRIES)
                        : character.log,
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
                // A single step selects its character again; a party step keeps the selection.
                const owner = characters.find((character) => character.id === last.characterId)
                const activeCharacterId =
                    last.group === undefined && owner ? owner.id : campaign.activeCharacterId
                return { ...campaign, characters, undo, activeCharacterId }
            })
    }
}
