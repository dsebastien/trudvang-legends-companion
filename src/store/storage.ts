import { CharacterName, RuneType } from '../enums'
import { runeOrder } from '../k'
import type {
    AppData,
    BagState,
    Campaign,
    CampaignCharacter,
    Combat,
    DiscardedFeat,
    Enemy,
    EnemyKind,
    DrawMode,
    HeroPlanning,
    HeroTest,
    Item,
    HeroResolution,
    Journal,
    JournalSession,
    LogEntry,
    LogKind,
    Feat,
    FeatCardId,
    FeatDeck,
    FeatMode,
    FeatLevel,
    FeatSlot,
    Guard,
    HexInPlay,
    Hexes,
    LevelUp,
    LuckStats,
    MissZone,
    PlacedRune,
    SlotRef,
    PartyTest,
    Progress,
    Quest,
    AttackCardKind,
    AttackDeck,
    Rune,
    StatusMoves,
    StatusToken,
    StatusTotals,
    Title,
    Companion,
    UndoEntry,
    UndoKind
} from '../types'
import { countOf, freshBag, isBagConsistent, returnAll } from '../domain/bag'
import { allRunes, MAX_RUNES_OF_A_TYPE } from '../domain/bag-contents'
import { companionName, MAX_COMPANIONS } from '../domain/companions'
import { MAX_ACTIVE_TITLES, titleRunes } from '../domain/titles'
import { addItem, MAX_ITEMS, newItem } from '../domain/items'
import {
    emptyJournal,
    emptyRunes,
    MAX_LOG_ENTRIES,
    newId,
    startingDeck,
    trimUndo
} from '../domain/campaign'
import { emptyLuck } from '../domain/luck'
import { CLASSES } from '../data/feats'
import { classOf, emptyProgress, FEAT_SLOTS } from '../domain/progress'
import {
    isPlanningOver,
    MISS_TRACK_SIZE,
    nextCombatNumber,
    partyTestOf,
    planningOf
} from '../domain/combat'
import { isValidTest } from '../domain/hero-test'
import { canHoldHeroes, isOutcomePair } from '../domain/party-test'
import { fullAttackDeck, isAttackCardKind, isValidReveal } from '../domain/attack-deck'
import {
    enemiesOf,
    enemyKindFrom,
    heroesInGame,
    MAX_ENEMIES_IN_COMBAT,
    MAX_ENEMIES_ON_MAP,
    MAX_ENEMY_KINDS,
    settleEnemy,
    survivorsOf,
    withoutSpentCard
} from '../domain/enemies'
import { fullFeatDeck, withTrueFeatDeck } from '../domain/feat-deck'
import {
    BACK_IN_THE_GAME_HEALTH,
    HEALTH_TRACK_TOP,
    isValidMaxHealth,
    MAX_CHRONICLE_POINTS,
    maxHealthOf
} from '../domain/health'
import { hasHumTokens, MAX_HUM_TOKENS } from '../domain/hum-tokens'
import { parseSheikStance } from '../domain/sheik-stance'
import { hasRotTokens, MAX_ROT_TOKENS } from '../domain/rot-tokens'
import { capThornrootTokens, MAX_THORNROOT_TOKENS } from '../domain/thornroot-tokens'
import { GUARD_HEALTH, newGuards } from '../domain/guards'
import { HEX_COUNT, newHexes } from '../domain/hexes'
import { isStatusToken, STATUS_ASPECTS, STATUS_SLOTS, STATUS_TOTAL_LIMIT } from '../domain/statuses'

export const STORAGE_KEY = 'trudvang-legends-companion:data'
export const EXPORT_APP = 'trudvang-legends-companion'
export const EXPORT_VERSION = 1

/** The errors of parseImport that a caller may word for its own source, such as a share link. */
export const INVALID_JSON = 'The file is not valid JSON.'
export const NO_CAMPAIGN = 'The file holds no campaign.'

export type ExportFile = {
    app: typeof EXPORT_APP
    version: number
    exportedAt: string
    campaigns: Campaign[]
}

type FieldName =
    | 'id'
    | 'name'
    | 'type'
    | 'count'
    | 'runes'
    | 'gained'
    | 'titles'
    | 'companions'
    | 'used'
    | 'items'
    | 'usedItems'
    | 'cost'
    | 'instant'
    | 'effects'
    | 'mandatory'
    | 'active'
    | 'group'
    | 'inBag'
    | 'drawn'
    | 'mode'
    | 'at'
    | 'kind'
    | 'template'
    | 'bag'
    | 'notes'
    | 'log'
    | 'characters'
    | 'activeCharacterId'
    | 'createdAt'
    | 'updatedAt'
    | 'campaigns'
    | 'luck'
    | 'expected'
    | 'journal'
    | 'sessions'
    | 'quests'
    | 'keywords'
    | 'date'
    | 'title'
    | 'done'
    | 'undo'
    | 'characterId'
    | 'progress'
    | 'xp'
    | 'totalXp'
    | 'heroClass'
    | 'feats'
    | 'ultimate'
    | 'levelUps'
    | 'slot'
    | 'customName'
    | 'level'
    | 'to'
    | 'combat'
    | 'combats'
    | 'attackDeck'
    | 'revealed'
    | 'reshuffledBy'
    | 'number'
    | 'resolution'
    | 'zone'
    | 'heroCardMiss'
    | 'moved'
    | 'heroes'
    | 'onFeats'
    | 'toPlace'
    | 'on'
    | 'stays'
    | 'card'
    | 'missTrack'
    | 'groups'
    | 'leftovers'
    | 'stopped'
    | 'exhausted'
    | 'test'
    | 'featMode'
    | 'featCards'
    | 'featLevels'
    | 'extraFeats'
    | 'discarded'
    | 'featDeck'
    | 'deck'
    | 'discard'
    | 'maxHealth'
    | 'health'
    | 'chroniclePoints'
    | 'humTokens'
    | 'sheikStance'
    | 'rotTokens'
    | 'thornrootTokens'
    | 'thornBeast'
    | 'guards'
    | 'hexes'
    | 'first'
    | 'second'
    | 'token'
    | 'bonusRunes'
    | 'battlecry'
    | 'uses'
    | 'statuses'
    | 'aspect'
    | 'side'
    | 'enemyKinds'
    | 'enemies'
    | 'enemiesOnMap'
    | 'kindId'
    | 'damage'
    | 'defeated'
    | 'attacks'
    | 'pending'
    | 'fromMap'
    | 'partyTests'
    | 'outcome'

/** An object read from JSON, with the fields this file knows about, each of unknown type. */
type Json = Partial<Record<FieldName, unknown>>

const isRecord = (value: unknown): value is Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const isRuneType = (value: unknown): value is RuneType =>
    typeof value === 'string' && (Object.values(RuneType) as string[]).includes(value)

const isCharacterName = (value: unknown): value is CharacterName =>
    typeof value === 'string' && (Object.values(CharacterName) as string[]).includes(value)

/**
 * The roster names the app spelled another way before, with the name of today. A save, an export
 * file or a share link with the old spelling loads with the new one (#103).
 */
const RENAMED_HEROES = new Map<string, CharacterName>([['Hjalamr', CharacterName.Hjalmar]])

/** The roster hero a saved template names, with its old spelling too, or null for none. */
const parseTemplate = (value: unknown): CharacterName | null =>
    (typeof value === 'string' ? RENAMED_HEROES.get(value) : undefined) ??
    (isCharacterName(value) ? value : null)

/** A saved hero name. Only a name that is exactly an old roster spelling changes. */
const heroName = (name: string): string => RENAMED_HEROES.get(name) ?? name

const LOG_KINDS: LogKind[] = ['draw', 'test', 'exhaust', 'return', 'reset', 'free']
const UNDO_KINDS: UndoKind[] = [
    ...LOG_KINDS,
    'edit',
    'reset-runes',
    'xp',
    'level-up',
    'ultimate',
    'end-adventure',
    'combat-start',
    'combat-draw',
    'combat-move',
    'rune-place',
    'combat-stop',
    'combat-return',
    'combat-end',
    'combat-victory',
    'combat-resolve',
    'exhaust-card',
    'forced-exhaust',
    'refresh',
    'test-draw',
    'test-redraw',
    'test-end',
    'party-test-start',
    'party-test-end',
    'feat-pick',
    'feat-more',
    'feat-discard',
    'feat-deck-reset',
    'health',
    'chronicle',
    'hum-tokens',
    'sheik-stance',
    'rot-tokens',
    'thornroot-tokens',
    'guard-1-health',
    'guard-2-health',
    'guard-1-state',
    'guard-2-state',
    'hex-cast',
    'hex-consume',
    'hex-forecast',
    'hex-strengthen',
    'hex-use',
    'hex-round',
    'hex-battlecry',
    'max-health',
    'hero-setup',
    'back-in-game',
    'status-add',
    'status-remove',
    'attack-card',
    'attack-shuffle',
    'title-add',
    'title-toggle',
    'title-remove',
    'companion-add',
    'companion-rename',
    'companion-use',
    'companion-ready',
    'companion-remove',
    'item-add',
    'item-move',
    'item-use',
    'item-remove',
    'enemy-kind-add',
    'enemy-kind-edit',
    'enemy-kind-remove',
    'enemy-damage',
    'enemy-defeat',
    'enemy-remove',
    'enemy-attack',
    'enemy-card',
    'enemy-map-remove'
]

const text = (value: unknown, fallback = ''): string =>
    typeof value === 'string' ? value : fallback

const requireText = (value: unknown, what: string): string => {
    if (typeof value !== 'string' || value.trim() === '') throw new Error(`${what} is missing.`)
    return value
}

const parseRunes = (value: unknown, owner: string): Rune[] => {
    if (!Array.isArray(value)) throw new Error(`The runes of ${owner} are missing.`)
    const counts = new Map<RuneType, number>()
    for (const rune of value) {
        if (
            !isRecord(rune) ||
            !isRuneType(rune.type) ||
            typeof rune.count !== 'number' ||
            !Number.isSafeInteger(rune.count) ||
            rune.count < 0 ||
            rune.count > 99 ||
            counts.has(rune.type)
        ) {
            throw new Error(`The runes of ${owner} are not valid.`)
        }
        counts.set(rune.type, rune.count)
    }
    return runeOrder.map((type) => ({ type, count: counts.get(type) ?? 0 }))
}

/** The gained runes. A save from before gained runes has none: its runes are all starting runes. */
const parseGained = (value: unknown, owner: string): Rune[] =>
    value === undefined || value === null ? emptyRunes() : parseRunes(value, owner)

/**
 * Reads the Companions of a hero (R p.13). A save from before Companions has none. An item with
 * no name or a repeated id is dropped or given a new id, and the list stops at the cap.
 */
const MAX_COMPANION_ID = 80

const parseCompanions = (value: unknown): Companion[] => {
    if (!Array.isArray(value)) return []
    const ids = new Set<string>()
    const companions: Companion[] = []
    for (const item of value) {
        if (companions.length >= MAX_COMPANIONS) break
        if (!isRecord(item) || typeof item.name !== 'string') continue
        const name = companionName(item.name)
        if (name === '') continue
        const given = text(item.id).slice(0, MAX_COMPANION_ID)
        const id = given && !ids.has(given) ? given : newId()
        ids.add(id)
        companions.push({ id, name, used: item.used === true })
    }
    return companions
}

const MAX_TITLES = 50
const MAX_TITLE_RUNES = 10

/**
 * Reads the Titles of a hero. A save from before Titles has none. A Title with no name or an
 * invalid id is dropped, the rune types that do not exist are dropped, and at most 4 stay active.
 * Titles past the 50 stored Titles are dropped too. `base` is the starting and gained runes of
 * the hero: the last active Titles are turned inactive until no rune type passes the cap.
 */
const parseTitles = (value: unknown, base: Rune[]): Title[] => {
    if (!Array.isArray(value)) return []
    const ids = new Set<string>()
    const titles: Title[] = []
    let active = 0
    for (const item of value.slice(0, MAX_TITLES)) {
        if (!isRecord(item) || typeof item.name !== 'string' || item.name.trim() === '') continue
        const id = text(item.id) && !ids.has(text(item.id)) ? text(item.id) : newId()
        ids.add(id)
        const runes = Array.isArray(item.runes)
            ? item.runes.filter(isRuneType).slice(0, MAX_TITLE_RUNES)
            : []
        const mandatory = item.mandatory === true
        const isActive = item.active === true && active < MAX_ACTIVE_TITLES
        if (isActive) active++
        titles.push({ id, name: item.name.trim().slice(0, 80), runes, active: isActive, mandatory })
    }
    for (let index = titles.length - 1; index >= 0; index--) {
        const counts = titleRunes(titles)
        if (
            runeOrder.every(
                (type) => countOf(base, type) + countOf(counts, type) <= MAX_RUNES_OF_A_TYPE
            )
        )
            break
        const title = titles[index]
        if (title?.active) titles[index] = { ...title, active: false }
    }
    return titles
}

/**
 * Reads the Items deck of a hero, top first. Undefined when the data has no deck (a save from
 * before items): the caller decides the default. An item with no name, of a class with no
 * starting item, or a second starting item of the same class is dropped; an id already used gets
 * a new one; the deck holds 30 items at most.
 */
const parseItems = (value: unknown): Item[] | undefined => {
    if (!Array.isArray(value)) return undefined
    const ids = new Set<string>()
    let items: Item[] = []
    for (const raw of value) {
        if (!isRecord(raw) || items.length >= MAX_ITEMS) continue
        const id = text(raw.id) && !ids.has(text(raw.id)) ? text(raw.id) : newId()
        const item =
            raw.kind === 'starting'
                ? newItem(id, { kind: 'starting', heroClass: text(raw.heroClass) })
                : raw.kind === 'typed'
                  ? newItem(id, {
                        kind: 'typed',
                        name: text(raw.name),
                        cost: typeof raw.cost === 'number' ? raw.cost : 0,
                        instant: raw.instant === true,
                        effects: Array.isArray(raw.effects)
                            ? raw.effects.filter((line) => typeof line === 'string')
                            : []
                    })
                  : null
        if (!item) continue
        const next = addItem(items, item, 'bottom')
        if (next !== items) ids.add(id)
        items = next
    }
    return items
}

/** The items used in a combat: their ids, once each. Undefined when none is recorded. */
const parseUsedItems = (value: unknown): { usedItems?: string[] } =>
    Array.isArray(value)
        ? {
              usedItems: [
                  ...new Set(value.filter((id): id is string => typeof id === 'string'))
              ].slice(0, MAX_ITEMS)
          }
        : {}

/**
 * The combats with only the used-item marks of items in the deck of each hero: a mark of an
 * unknown item, or of an item of another hero, is dropped.
 */
const withKnownUsedItems = (
    combats: Combat[],
    itemsOf: (characterId: string) => readonly Item[]
): Combat[] =>
    combats.map((combat) => ({
        ...combat,
        heroes: combat.heroes.map((planning) => {
            if (planning.usedItems === undefined) return planning
            const deck = itemsOf(planning.characterId)
            const usedItems = planning.usedItems.filter((id) => deck.some((item) => item.id === id))
            return { ...planning, usedItems }
        })
    }))

const parseRuneList = (value: unknown): RuneType[] | null =>
    Array.isArray(value) && value.every(isRuneType) ? [...value] : null

const DRAW_MODES: DrawMode[] = ['draw', 'test', 'free']

const parseBag = (value: unknown, runes: Rune[]): BagState => {
    if (!isRecord(value)) return freshBag(runes)
    const inBag = parseRuneList(value.inBag)
    const drawn = parseRuneList(value.drawn)
    if (!inBag || !drawn) return freshBag(runes)
    const mode = DRAW_MODES.includes(value.mode as DrawMode) ? (value.mode as DrawMode) : null
    const bag: BagState = { inBag, drawn, mode: drawn.length > 0 ? (mode ?? 'draw') : null }
    return isBagConsistent(bag, runes) ? bag : freshBag(runes)
}

const parseLog = (value: unknown): LogEntry[] => {
    if (!Array.isArray(value)) return []
    return value
        .flatMap((entry): LogEntry[] => {
            if (!isRecord(entry)) return []
            const runes = parseRuneList(entry.runes)
            if (
                !runes ||
                !LOG_KINDS.includes(entry.kind as LogKind) ||
                typeof entry.at !== 'string'
            )
                return []
            return [
                { id: text(entry.id) || newId(), at: entry.at, kind: entry.kind as LogKind, runes }
            ]
        })
        .slice(0, MAX_LOG_ENTRIES)
}

const parseTally = (value: unknown): LuckStats['drawn'] | null => {
    if (!isRecord(value)) return null
    const tally = emptyLuck().drawn
    for (const type of runeOrder) {
        const count = (value as Partial<Record<RuneType, unknown>>)[type]
        if (count === undefined) continue
        if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) return null
        tally[type] = count
    }
    return tally
}

const parseLuck = (value: unknown): LuckStats => {
    if (!isRecord(value)) return emptyLuck()
    const drawn = parseTally(value.drawn)
    const expected = parseTally(value.expected)
    return drawn && expected ? { drawn, expected } : emptyLuck()
}

const parseJournal = (value: unknown): Journal => {
    if (!isRecord(value)) return emptyJournal()
    const sessions = Array.isArray(value.sessions)
        ? value.sessions.flatMap((item): JournalSession[] =>
              isRecord(item) && typeof item.date === 'string'
                  ? [
                        {
                            id: text(item.id) || newId(),
                            date: item.date,
                            title: text(item.title),
                            notes: text(item.notes)
                        }
                    ]
                  : []
          )
        : []
    const quests = Array.isArray(value.quests)
        ? value.quests.flatMap((item): Quest[] =>
              isRecord(item) && typeof item.title === 'string'
                  ? [{ id: text(item.id) || newId(), title: item.title, done: item.done === true }]
                  : []
          )
        : []
    const keywords = Array.isArray(value.keywords)
        ? [
              ...new Set(
                  value.keywords.filter(
                      (item): item is string => typeof item === 'string' && item.trim() !== ''
                  )
              )
          ]
        : []
    return { sessions, quests, keywords }
}

/** Reads a test in progress. Null for a save from before tests, or a test that is not valid. */
const parseTest = (value: unknown): HeroTest | null =>
    isValidTest(value) ? { type: value.type, difficulty: value.difficulty } : null

/** A rune slot of a card in hand, or undefined when it cannot be read. */
const parseSlotRef = (value: unknown): SlotRef | undefined =>
    isRecord(value) &&
    isFeatCardId(value.card) &&
    typeof value.slot === 'number' &&
    Number.isSafeInteger(value.slot) &&
    value.slot >= 0
        ? { card: value.card, slot: value.slot }
        : undefined

/**
 * Reads runes on the table. With `slots`, a rune keeps its rune slot when the slot can be read and
 * no earlier rune holds it; otherwise it is on a feat with no known slot, as in an older save. A
 * rune on a feat with no slot keeps its record that it sits on a card. With no record (an older
 * save), it may take a free slot later. A rune that loses a saved slot sat on a card: it stays.
 */
const parsePlaced = (value: unknown, slots = false): PlacedRune[] | null => {
    if (!Array.isArray(value)) return null
    const placed: PlacedRune[] = []
    for (const item of value) {
        if (
            !isRecord(item) ||
            !isRuneType(item.type) ||
            typeof item.group !== 'number' ||
            !Number.isSafeInteger(item.group) ||
            item.group < 1
        )
            return null
        const on = slots ? parseSlotRef(item.on) : undefined
        const taken =
            on !== undefined &&
            placed.some((rune) => rune.on?.card === on.card && rune.on.slot === on.slot)
        const slot = on && !taken ? { on } : {}
        const lost = item.on !== undefined && item.on !== null
        const stays =
            slots && !('on' in slot) && (item.stays === true || lost) ? { stays: true } : {}
        placed.push({ type: item.type, group: item.group, ...slot, ...stays })
    }
    return placed
}

const sameRunes = (a: RuneType[], b: RuneType[]): boolean =>
    a.length === b.length &&
    runeOrder.every(
        (type) =>
            a.filter((rune) => rune === type).length === b.filter((rune) => rune === type).length
    )

/**
 * Reads the planning of one hero. Null when it is not valid: an unknown hero, a Dark rune on the
 * feats or to place, more than 5 runes on the Miss track, or runes on the table that are not the
 * drawn runes of the live bag (when `bagOf` gives that bag). A planning saved before rune slots
 * has no rune to place, and its runes stay on a feat with no slot.
 */
const parsePlanning = (
    value: unknown,
    ids: Set<string>,
    bagOf: (characterId: string) => BagState | null
): HeroPlanning | null => {
    if (!isRecord(value) || typeof value.characterId !== 'string' || !ids.has(value.characterId))
        return null
    const featCards = parseFeatCards(value.featCards)
    const featLevels = parseFeatLevels(value.featLevels, featCards)
    // A rune on a slot of a card that is not in hand stays on a feat with no slot, on that card.
    const onFeats = parsePlaced(value.onFeats, true)?.map((rune): PlacedRune => {
        if (!rune.on || featCards.includes(rune.on.card)) return rune
        const { on: _on, ...bare } = rune
        return { ...bare, stays: true }
    })
    const missTrack = parsePlaced(value.missTrack)
    const toPlace = value.toPlace === undefined ? [] : parsePlaced(value.toPlace)
    const discarded = parseDiscarded(value.discarded)
    if (
        !onFeats ||
        !missTrack ||
        !toPlace ||
        missTrack.length > MISS_TRACK_SIZE ||
        [...onFeats, ...toPlace].some((rune) => rune.type === RuneType.Dark) ||
        discarded.some((card) => card.runes.includes(RuneType.Dark))
    )
        return null
    const table = [...onFeats, ...missTrack, ...toPlace]
    const bag = bagOf(value.characterId)
    if (
        bag &&
        !sameRunes(bag.drawn, [
            ...table.map((rune) => rune.type),
            ...discarded.flatMap((card) => card.runes)
        ])
    )
        return null
    const groups = Math.max(count(value.groups), ...table.map((rune) => rune.group))
    return {
        characterId: value.characterId,
        onFeats,
        toPlace,
        missTrack,
        groups,
        leftovers: parseRuneList(value.leftovers) ?? [],
        stopped: value.stopped === true,
        // A planning saved before feat cards: the players pick their cards, none picked yet.
        featMode: parseFeatMode(value.featMode),
        featCards,
        ...featLevels,
        extraFeats: count(value.extraFeats),
        ...(discarded.length > 0 ? { discarded } : {}),
        ...parseUsedItems(value.usedItems)
    }
}

/**
 * Reads the feat cards discarded in a combat, with the runes of their slots. A card it cannot read
 * is dropped, and a level it cannot read too. None for a combat saved before the discard.
 */
const parseDiscarded = (value: unknown): DiscardedFeat[] =>
    Array.isArray(value)
        ? value.flatMap((item): DiscardedFeat[] => {
              if (!isRecord(item) || !isFeatCardId(item.card)) return []
              const runes = parseRuneList(item.runes)
              if (!runes) return []
              const level = FEAT_LEVELS.includes(item.level as FeatLevel)
                  ? { level: item.level as FeatLevel }
                  : {}
              return [{ card: item.card, runes, ...level }]
          })
        : []

/**
 * The level of each card in hand, kept since it joined the hand. Nothing for a combat saved
 * before it (the current level applies), and levels of cards not in hand are dropped.
 */
const parseFeatLevels = (
    value: unknown,
    cards: readonly FeatCardId[]
): { featLevels?: Partial<Record<FeatSlot, FeatLevel>> } => {
    if (!isRecord(value)) return {}
    const levels: Partial<Record<FeatSlot, FeatLevel>> = {}
    for (const [slot, level] of Object.entries(value))
        if (isFeatSlot(slot) && cards.includes(slot) && FEAT_LEVELS.includes(level as FeatLevel))
            levels[slot] = level as FeatLevel
    return { featLevels: levels }
}

const FEAT_MODES: FeatMode[] = ['draw', 'pick']

/**
 * Reads the enemy attack deck. A save from before the deck, or a deck that no real deck can show
 * (an unknown card, a card more often than it has copies), gives a full deck; the way to know
 * the cards stays when it is readable ("Record my cards" otherwise).
 */
const parseAttackDeck = (value: unknown): AttackDeck => {
    if (!isRecord(value)) return fullAttackDeck()
    const mode = value.mode === 'draw' ? 'draw' : 'record'
    const revealed = Array.isArray(value.revealed) ? value.revealed : []
    if (!revealed.every(isAttackCardKind) || !isValidReveal(revealed)) return fullAttackDeck(mode)
    const cards: AttackCardKind[] = revealed
    const by = value.reshuffledBy
    const reshuffledBy = cards.length === 0 && (by === 'plus3' || by === 'miss') ? by : null
    return { mode, revealed: cards, reshuffledBy }
}

/** A feat mode, or 'pick' (the players pick their physical cards) when there is none. */
const parseFeatMode = (value: unknown): FeatMode =>
    FEAT_MODES.includes(value as FeatMode) ? (value as FeatMode) : 'pick'

const isFeatCardId = (value: unknown): value is FeatCardId =>
    value === 'ultimate' || isFeatSlot(value)

/** A list of feat cards: each card once, the cards the app does not know dropped. */
const parseFeatCards = (value: unknown): FeatCardId[] =>
    Array.isArray(value) ? [...new Set(value.filter(isFeatCardId))] : []

/**
 * Reads a feat deck: the cards of both piles, each card once (the deck pile first). Null when it
 * is not there, for a save from before feat decks: the caller gives a default.
 */
const parseFeatDeck = (value: unknown): FeatDeck | null => {
    if (!isRecord(value) || !Array.isArray(value.deck) || !Array.isArray(value.discard)) return null
    const deck = parseFeatCards(value.deck)
    return { deck, discard: parseFeatCards(value.discard).filter((card) => !deck.includes(card)) }
}

const MISS_ZONES: MissZone[] = ['positive', 'neutral', 'negative']

const isMissZone = (value: unknown): value is MissZone =>
    typeof value === 'string' && (MISS_ZONES as string[]).includes(value)

/**
 * Reads the sum of the statuses that triggered at the start of resolution. Undefined when one
 * aspect is not a whole number (a combat saved before status tokens has none): the panel then shows
 * no status effect. A whole number comes into the range a trigger can give.
 */
const parseStatusTotals = (value: unknown): StatusTotals | undefined => {
    if (!isRecord(value)) return undefined
    const record = value as Record<string, unknown>
    const totals: StatusTotals = { health: 0, chronicle: 0, attack: 0, defense: 0 }
    for (const aspect of STATUS_ASPECTS) {
        const amount = record[aspect]
        if (typeof amount !== 'number' || !Number.isSafeInteger(amount)) return undefined
        totals[aspect] = Math.min(Math.max(amount, -STATUS_TOTAL_LIMIT), STATUS_TOTAL_LIMIT)
    }
    return totals
}

/**
 * Reads what the statuses really moved at the start of resolution. Undefined when a value is not a
 * whole number (health may be null: no health track then); a whole number comes into the size of
 * the tracks.
 */
const parseStatusMoves = (value: unknown): StatusMoves | undefined => {
    if (!isRecord(value)) return undefined
    const { health, chronicle } = value as Record<string, unknown>
    const whole = (amount: unknown): amount is number =>
        typeof amount === 'number' && Number.isSafeInteger(amount)
    if (!whole(chronicle) || (health !== null && !whole(health))) return undefined
    const within = (amount: number) =>
        Math.min(Math.max(amount, -HEALTH_TRACK_TOP), HEALTH_TRACK_TOP)
    return { health: health === null ? null : within(health), chronicle: within(chronicle) }
}

/**
 * Reads the effects kept at the start of resolution. Undefined when they are not valid: a hero of
 * the combat still plans, or a hero has no effect.
 */
const parseResolution = (value: unknown, heroes: HeroPlanning[]): HeroResolution[] | undefined => {
    if (!Array.isArray(value) || heroes.some((planning) => !isPlanningOver(planning)))
        return undefined
    const effects = heroes.flatMap(({ characterId }): HeroResolution[] => {
        const item: unknown = value.find(
            (effect) => isRecord(effect) && effect.characterId === characterId
        )
        if (!isRecord(item) || !isMissZone(item.zone) || typeof item.heroCardMiss !== 'boolean')
            return []
        const statuses = parseStatusTotals(item.statuses)
        const moved = parseStatusMoves(item.moved)
        return [
            {
                characterId,
                zone: item.zone,
                heroCardMiss: item.heroCardMiss,
                ...(statuses ? { statuses } : {}),
                ...(moved ? { moved } : {})
            }
        ]
    })
    return effects.length === heroes.length ? effects : undefined
}

/** The id read from JSON, or a new id when it is missing or repeats one in `seen`. */
const uniqueId = (value: unknown, seen: Set<string>): string => {
    const read = text(value)
    const id = read && !seen.has(read) ? read : newId()
    seen.add(id)
    return id
}

/**
 * Reads the enemy kinds of a campaign or of an undo step. A save from before enemies has none. A
 * kind with no name, no health or a stat out of range is dropped; a repeated id gets a new one.
 */
const parseEnemyKinds = (value: unknown): EnemyKind[] => {
    if (!Array.isArray(value)) return []
    const ids = new Set<string>()
    return value.slice(0, MAX_ENEMY_KINDS).flatMap((item): EnemyKind[] => {
        if (!isRecord(item)) return []
        const kind = enemyKindFrom(item)
        if (!kind) return []
        return [{ id: uniqueId(item.id, ids), ...kind }]
    })
}

/** The most damage an enemy can hold. */
const MAX_ENEMY_DAMAGE = 999

/** The most attacks an enemy can have made in a combat. */
const MAX_ENEMY_ATTACKS = 99

/** True for a count of enemy attacks worth keeping: a whole number from 1. */
const isAttackCount = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_ENEMY_ATTACKS

/**
 * The enemy kinds an enemy may have, and the heroes in the game, which set the health of a Boss
 * (R p.17). Null in an undo step, whose kinds may be gone since.
 */
type EnemyScale = { kinds: Map<string, EnemyKind>; heroes: number } | null

/**
 * Reads the enemies of a combat. An enemy of an unknown kind (when `scale` is set), or with a
 * damage that is not a whole number from 0, is dropped; a repeated id gets a new one. An enemy
 * whose damage reaches its maximum health is defeated, its damage capped at that health.
 */
const parseEnemies = (
    value: unknown,
    scale: EnemyScale,
    max = MAX_ENEMIES_IN_COMBAT,
    /** The ids already in use: an enemy with one of them gets a new id. */
    ids = new Set<string>()
): Enemy[] => {
    if (!Array.isArray(value)) return []
    return value
        .flatMap((item): Enemy[] => {
            if (!isRecord(item) || typeof item.kindId !== 'string') return []
            const kind = scale?.kinds.get(item.kindId)
            if (scale && !kind) return []
            const { damage } = item
            if (typeof damage !== 'number' || !Number.isInteger(damage)) return []
            if (damage < 0 || damage > MAX_ENEMY_DAMAGE) return []
            const id = uniqueId(item.id, ids)
            // A save from before enemy attacks has no count: no attack made yet.
            const { attacks, pending } = item
            const defeated = item.defeated === true
            // A card drawn for the next attack: a card of the deck, on an enemy still standing.
            // A save from before drawn cards has none.
            const enemy: Enemy = {
                id,
                kindId: item.kindId,
                damage,
                defeated,
                ...(isAttackCount(attacks) ? { attacks } : {}),
                ...(!defeated && isAttackCardKind(pending) ? { pending } : {}),
                // A save from before the mark has none: such an enemy just leaves on "Remove".
                ...(item.fromMap === true ? { fromMap: true as const } : {})
            }
            if (!kind || !scale) return [enemy]
            // A card drawn for an attack the enemy no longer makes is dropped: it stays revealed.
            return [withoutSpentCard(settleEnemy(enemy, kind, scale.heroes), kind, scale.heroes)]
        })
        .slice(0, max)
}

/**
 * Reads the enemies still on the map: a save from before them has none. Each is read as an enemy
 * of a combat, then a defeated enemy leaves the map, and an enemy keeps no attack count and no
 * drawn card: those belong to a combat. An enemy whose id an enemy of a combat uses (`combats`)
 * gets a new id. The 100 newest stay.
 */
const parseEnemiesOnMap = (value: unknown, scale: EnemyScale, combats: Combat[] = []): Enemy[] => {
    const ids = new Set(combats.flatMap((combat) => enemiesOf(combat).map((enemy) => enemy.id)))
    // The newest enemies stay, as when a combat ends (withSurvivors).
    return survivorsOf(parseEnemies(value, scale, Infinity, ids)).slice(-MAX_ENEMIES_ON_MAP)
}

/**
 * Reads a combat. A hero whose planning is not valid, or who is already in another combat
 * (`seen`), leaves the combat; with no hero left, no combat.
 */
const parseCombat = (
    value: unknown,
    ids: Set<string>,
    bagOf: (characterId: string) => BagState | null,
    seen: Set<string>,
    scale: EnemyScale
): Combat | null => {
    if (!isRecord(value) || !Array.isArray(value.heroes)) return null
    const heroes = value.heroes.flatMap((item): HeroPlanning[] => {
        const planning = parsePlanning(item, ids, bagOf)
        if (!planning || seen.has(planning.characterId)) return []
        seen.add(planning.characterId)
        return [planning]
    })
    if (heroes.length === 0) return null
    const resolution = parseResolution(value.resolution, heroes)
    const enemies = parseEnemies(value.enemies, scale)
    return {
        id: text(value.id) || newId(),
        // 0 for a combat saved without a number: parseCombats gives it one.
        number: count(value.number),
        heroes,
        ...(resolution ? { resolution } : {}),
        ...(enemies.length > 0 ? { enemies } : {})
    }
}

/**
 * Reads the combats of a campaign or of an undo step: the `combats` list, or the single `combat`
 * field of a save from before several combats (null or one combat). Undefined when neither is set.
 */
const parseCombats = (
    value: Json,
    ids: Set<string>,
    bagOf: (characterId: string) => BagState | null,
    scale: EnemyScale
): Combat[] | undefined => {
    const list: unknown[] | undefined = Array.isArray(value.combats)
        ? value.combats
        : value.combat === undefined
          ? undefined
          : [value.combat]
    if (!list) return undefined
    const seen = new Set<string>()
    const combatIds = new Set<string>()
    const combats = list.flatMap((item): Combat[] => {
        const combat = parseCombat(item, ids, bagOf, seen, scale)
        if (!combat) return []
        if (combatIds.has(combat.id)) combat.id = newId()
        combatIds.add(combat.id)
        return [combat]
    })
    // A combat with no number, or with the number of an earlier combat, gets the lowest free
    // number, in list order: old data numbers its combats 1, 2 and so on.
    const numbered: Combat[] = []
    const kept = combats.filter(
        (combat, index) =>
            combat.number > 0 &&
            !combats.slice(0, index).some((other) => other.number === combat.number)
    )
    for (const combat of combats) {
        if (!kept.includes(combat)) combat.number = nextCombatNumber([...kept, ...numbered])
        numbered.push(combat)
    }
    return combats
}

/**
 * Reads the party tests of a campaign or of an undo step. A save from before party tests has
 * none. A hero who is not in the campaign, who is in a combat (`busy`) or in an earlier party test
 * stays out; a party test that is not valid, or that no longer fits its outcome pair, goes.
 */
const parsePartyTests = (
    value: unknown,
    ids: Set<string>,
    busy: Set<string> = new Set()
): PartyTest[] => {
    if (!Array.isArray(value)) return []
    const taken = new Set(busy)
    const testIds = new Set<string>()
    const tests = value.flatMap((item): PartyTest[] => {
        if (
            !isRecord(item) ||
            !isValidTest(item.test) ||
            !isOutcomePair(item.outcome) ||
            !Array.isArray(item.heroes)
        )
            return []
        const heroes = item.heroes.filter(
            (id): id is string => typeof id === 'string' && ids.has(id) && !taken.has(id)
        )
        if (!canHoldHeroes(item.outcome, heroes.length)) return []
        for (const id of heroes) taken.add(id)
        let id = text(item.id) || newId()
        if (testIds.has(id)) id = newId()
        testIds.add(id)
        return [
            {
                id,
                number: count(item.number),
                heroes,
                test: { type: item.test.type, difficulty: item.test.difficulty },
                outcome: item.outcome
            }
        ]
    })
    // A test with no number, or with the number of an earlier test, gets the lowest free number:
    // the numbers that the tests keep are used from the start.
    const used = new Set(tests.map((test) => test.number).filter((number) => number > 0))
    const kept = new Set<number>()
    return tests.map((test) => {
        if (test.number > 0 && !kept.has(test.number)) {
            kept.add(test.number)
            return test
        }
        let number = 1
        while (used.has(number)) number++
        used.add(number)
        return { ...test, number }
    })
}

const parseUndo = (value: unknown, characters: CampaignCharacter[]): UndoEntry[] => {
    if (!Array.isArray(value)) return []
    const ids = new Set(characters.map((character) => character.id))
    const entries = value.flatMap((item): UndoEntry[] => {
        if (
            !isRecord(item) ||
            typeof item.characterId !== 'string' ||
            !ids.has(item.characterId) ||
            !UNDO_KINDS.includes(item.kind as UndoKind)
        )
            return []
        const current = characters.find((character) => character.id === item.characterId)
        if (!current) return []
        try {
            const runes = parseRunes(item.runes, 'an undo step')
            const gained = parseGained(item.gained, 'an undo step')
            const titles = Array.isArray(item.titles)
                ? parseTitles(item.titles, allRunes(runes, gained))
                : undefined
            const bag = parseBag(
                item.bag,
                allRunes(runes, gained, titleRunes(titles ?? current.titles))
            )
            // A step saved before items has none: an undo keeps the deck the hero has now.
            const items = parseItems(item.items)
            const { characterId } = item
            // The live bag of the other heroes may have changed since this step: only the
            // runes of the hero of the step are checked.
            const before = parseCombats(item, ids, (id) => (id === characterId ? bag : null), null)
            // The step restores the deck of its hero: the marks follow that deck.
            const itemsOf = (id: string) =>
                id === characterId
                    ? (items ?? current.items)
                    : (characters.find((character) => character.id === id)?.items ?? [])
            const combats =
                before === undefined ? {} : { combats: withKnownUsedItems(before, itemsOf) }
            return [
                {
                    id: text(item.id) || newId(),
                    characterId,
                    kind: item.kind as UndoKind,
                    ...(typeof item.group === 'string' ? { group: item.group } : {}),
                    runes,
                    gained,
                    ...(titles === undefined ? {} : { titles }),
                    // A step saved before Companions has none: an undo keeps the list the hero has now.
                    ...(Array.isArray(item.companions)
                        ? { companions: parseCompanions(item.companions) }
                        : {}),
                    ...(items === undefined ? {} : { items }),
                    bag,
                    log: parseLog(item.log),
                    luck: parseLuck(item.luck),
                    // An undo step saved before XP tracking, or with unreadable progress,
                    // keeps the progress the character has now.
                    progress: isRecord(item.progress)
                        ? parseProgress(item.progress)
                        : (characters.find((character) => character.id === item.characterId)
                              ?.progress ?? emptyProgress()),
                    // A step saved before the exhausted hero card keeps the card the hero has now.
                    exhausted:
                        typeof item.exhausted === 'boolean'
                            ? item.exhausted
                            : (characters.find((character) => character.id === characterId)
                                  ?.exhausted ?? false),
                    // A step saved before tests: no test then.
                    test: parseTest(item.test),
                    // A step saved before feat decks keeps the deck and the mode of the hero now.
                    featDeck: parseFeatDeck(item.featDeck) ?? current.featDeck,
                    featMode:
                        item.featMode === undefined
                            ? current.featMode
                            : parseFeatMode(item.featMode),
                    // A step saved before health tracking has no tracks: an undo keeps those
                    // the hero has then.
                    ...('chroniclePoints' in item ? parseTracks(item, current.template) : {}),
                    // A step saved before status tokens keeps the tokens the hero has then.
                    ...('statuses' in item ? { statuses: parseStatuses(item.statuses) } : {}),
                    // A step saved before Hum tokens keeps the tokens the hero has then.
                    ...('humTokens' in item
                        ? { humTokens: parseHumTokens(item.humTokens, current.template) }
                        : {}),
                    // A step saved before the Sheik stance keeps the stance the hero has then.
                    ...('sheikStance' in item
                        ? { sheikStance: parseSheikStance(item.sheikStance, current.template) }
                        : {}),
                    // A step saved before Rot tokens keeps the tokens the hero has then.
                    ...('rotTokens' in item
                        ? { rotTokens: parseRotTokens(item.rotTokens, current.template) }
                        : {}),
                    // A step saved before Thornroot tokens keeps the tokens the hero has then.
                    ...('thornrootTokens' in item
                        ? {
                              thornrootTokens:
                                  intoRange(item.thornrootTokens, MAX_THORNROOT_TOKENS) ?? 0
                          }
                        : {}),
                    // A step saved before guards keeps the guards the hero has then.
                    ...('guards' in item ? { guards: parseGuards(item.guards) } : {}),
                    // A step saved before Hexes keeps the Hexes the hero has then.
                    ...('hexes' in item ? { hexes: parseHexes(item.hexes) } : {}),
                    // A step that changed the attack deck keeps the deck before the action.
                    ...(isRecord(item.attackDeck)
                        ? { attackDeck: parseAttackDeck(item.attackDeck) }
                        : {}),
                    // A step that changed the enemy kinds keeps the kinds before the action.
                    ...(Array.isArray(item.enemyKinds)
                        ? { enemyKinds: parseEnemyKinds(item.enemyKinds) }
                        : {}),
                    // A step that changed the enemies on the map keeps them before the action.
                    ...(Array.isArray(item.enemiesOnMap)
                        ? { enemiesOnMap: parseEnemiesOnMap(item.enemiesOnMap, null) }
                        : {}),
                    // A step that changed the party tests keeps them before the action.
                    ...(Array.isArray(item.partyTests)
                        ? { partyTests: parsePartyTests(item.partyTests, ids) }
                        : {}),
                    ...combats
                }
            ]
        } catch {
            return []
        }
    })
    return trimUndo(entries)
}

const FEAT_LEVELS: FeatLevel[] = ['I', 'II', 'Legendary']

const isFeatSlot = (value: unknown): value is FeatSlot =>
    typeof value === 'string' && (FEAT_SLOTS as string[]).includes(value)

const count = (value: unknown): number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0

const parseProgress = (value: unknown): Progress => {
    const empty = emptyProgress()
    if (!isRecord(value)) return empty
    const saved = new Map<FeatSlot, Json>()
    if (Array.isArray(value.feats)) {
        for (const item of value.feats) {
            if (isRecord(item) && isFeatSlot(item.slot)) saved.set(item.slot, item)
        }
    }
    const feats = empty.feats.map((feat): Feat => {
        const item = saved.get(feat.slot)
        if (!item) return feat
        const level = FEAT_LEVELS.includes(item.level as FeatLevel)
            ? (item.level as FeatLevel)
            : 'I'
        const customName =
            typeof item.customName === 'string' && item.customName.trim() !== ''
                ? item.customName
                : null
        return { slot: feat.slot, customName, level }
    })
    const levelUps = Array.isArray(value.levelUps)
        ? value.levelUps.flatMap((item): LevelUp[] => {
              if (!isRecord(item) || typeof item.at !== 'string') return []
              const to = item.to === 'Ultimate' ? 'Ultimate' : (item.to as FeatLevel)
              if (to !== 'Ultimate' && !FEAT_LEVELS.includes(to)) return []
              const slot = isFeatSlot(item.slot) ? item.slot : null
              return [
                  { id: text(item.id) || newId(), at: item.at, slot, to, name: text(item.name) }
              ]
          })
        : []
    const xp = count(value.xp)
    return {
        xp,
        totalXp: Math.max(xp, count(value.totalXp)),
        heroClass:
            typeof value.heroClass === 'string' &&
            (CLASSES as readonly string[]).includes(value.heroClass)
                ? value.heroClass
                : null,
        feats,
        ultimate:
            typeof value.ultimate === 'string' && value.ultimate !== '' ? value.ultimate : null,
        levelUps
    }
}

/** A whole number brought into the range from 0 to `top`, or null when it is not a whole number. */
const intoRange = (value: unknown, top: number): number | null =>
    typeof value === 'number' && Number.isSafeInteger(value)
        ? Math.min(Math.max(value, 0), top)
        : null

/**
 * Reads the health and Chronicle points of a hero or of an undo step. A save from before health
 * tracking has no max health of its own, no health of its own (at max health once the max health
 * is known) and 0 Chronicle points. The rules for other values:
 * - A max health that is not a whole number from 1 to 12 is not a max health: none.
 * - A hero with no max health known has no health.
 * - Health and Chronicle points that are whole numbers out of range come into range: health from
 *   0 to the max health, or to 6 when the max health is under 6 (Back in the game gives 6, R p.33);
 *   Chronicle points from 0 to 12. A value that is not a whole number gives the default.
 */
const parseTracks = (
    value: Json,
    template: CampaignCharacter['template']
): Pick<CampaignCharacter, 'maxHealth' | 'health' | 'chroniclePoints'> => {
    const maxHealth =
        typeof value.maxHealth === 'number' && isValidMaxHealth(value.maxHealth)
            ? value.maxHealth
            : null
    const max = maxHealthOf({ template, maxHealth, health: null, chroniclePoints: 0 })
    return {
        maxHealth,
        health:
            max === null ? null : intoRange(value.health, Math.max(max, BACK_IN_THE_GAME_HEALTH)),
        chroniclePoints: intoRange(value.chroniclePoints, MAX_CHRONICLE_POINTS) ?? 0
    }
}

/**
 * Reads the Hum tokens of Vorkal (DW p.4): a whole number brought into 0 to 6. A save from before
 * Hum tokens, a value that is not a whole number, or another hero: 0.
 */
const parseHumTokens = (value: unknown, template: CampaignCharacter['template']): number =>
    hasHumTokens({ template }) ? (intoRange(value, MAX_HUM_TOKENS) ?? 0) : 0

/**
 * Reads the Rot tokens of Yrvvi (LS p.3): a whole number brought into 0 to 4. A save from before
 * Rot tokens, a value that is not a whole number, or another hero: 0.
 */
const parseRotTokens = (value: unknown, template: CampaignCharacter['template']): number =>
    hasRotTokens({ template }) ? (intoRange(value, MAX_ROT_TOKENS) ?? 0) : 0

/**
 * Reads the 2 guards of a Warlord (WL p.4), for every hero: a hero of another class keeps them,
 * hidden. A save from before guards, or a value that is not a list: 2 guards at 5 health,
 * refreshed. A guard that is not an object is a new guard; a health that is not a whole number is
 * 5, and a whole number comes into 0 to 5; a guard at 0 has fallen, so it is exhausted. Guards
 * past the second are dropped.
 */
const parseGuards = (value: unknown): Guard[] =>
    newGuards().map((fresh, index) => {
        const item: unknown = Array.isArray(value) ? value[index] : undefined
        if (!isRecord(item)) return fresh
        const health = intoRange(item.health, GUARD_HEALTH) ?? GUARD_HEALTH
        return { health, exhausted: health === 0 || item.exhausted === true }
    })

/**
 * Reads the Hexes of a Warlock (WM p.5), for every hero: a hero of another class keeps them,
 * hidden. A save from before Hexes, or a value that is not an object: the 12 Hexes in the pool. A
 * Hex that is not one of the 12 tokens, or that is already on the card, is dropped (it goes back to
 * the pool). `battlecry` is on only when true. The uses of a Hex are capped at the limit of the
 * toggle (2 with it on, 1 with it off) and face down means the limit is reached, so the face
 * follows the count; a count that the face already says is dropped. A revealed Hex must be in
 * the pool; the runes added to the next planning draw are 0 to 2.
 */
const parseHexes = (value: unknown): Hexes => {
    if (!isRecord(value)) return newHexes()
    const seen = new Set<number>()
    const battlecry = value.battlecry === true
    const limit = battlecry ? 2 : 1
    const isToken = (token: unknown): token is number =>
        typeof token === 'number' && Number.isInteger(token) && token >= 0 && token < HEX_COUNT
    const column = (list: unknown): HexInPlay[] =>
        Array.isArray(list)
            ? list.flatMap((item: unknown): HexInPlay[] => {
                  if (!isRecord(item) || !isToken(item.token) || seen.has(item.token)) return []
                  seen.add(item.token)
                  const given = intoRange(item.uses, 2)
                  const uses = Math.min(
                      given !== null && given > 0 ? given : item.used === true ? 1 : 0,
                      limit
                  )
                  const used = uses >= limit
                  return [
                      {
                          token: item.token,
                          used,
                          // A count that is the default of the face (down: 1, up: 0) is dropped.
                          ...(uses !== (used ? 1 : 0) ? { uses } : {})
                      }
                  ]
              })
            : []
    const first = column(value.first)
    const second = column(value.second)
    const revealed = Array.isArray(value.revealed)
        ? [...new Set(value.revealed.filter(isToken))].filter((token) => !seen.has(token))
        : []
    return {
        first,
        second,
        revealed,
        bonusRunes: intoRange(value.bonusRunes, 2) ?? 0,
        battlecry
    }
}

/**
 * Reads the status track: the tokens that are one of the 8 sides, from the left, 3 at most (R p.20).
 * A save from before status tokens, or a value that is not a list: an empty track.
 */
const parseStatuses = (value: unknown): StatusToken[] =>
    Array.isArray(value)
        ? value
              .filter(isStatusToken)
              .slice(0, STATUS_SLOTS)
              .map(({ aspect, side }) => ({ aspect, side }))
        : []

const parseCharacter = (value: unknown, index: number): CampaignCharacter => {
    if (!isRecord(value)) throw new Error(`Character ${index + 1} is not valid.`)
    const name = heroName(requireText(value.name, `The name of character ${index + 1}`))
    const runes = parseRunes(value.runes, name)
    const gained = parseGained(value.gained, `${name} (gained)`)
    const titles = parseTitles(value.titles, allRunes(runes, gained))
    const progress = parseProgress(value.progress)
    const template = parseTemplate(value.template)
    return {
        id: text(value.id) || newId(),
        name,
        template,
        runes,
        gained,
        titles,
        companions: parseCompanions(value.companions),
        // A save from before items: the starting item of the class of the hero (R p.8).
        items: parseItems(value.items) ?? startingDeck(classOf(progress, template)),
        bag: parseBag(value.bag, allRunes(runes, gained, titleRunes(titles))),
        notes: text(value.notes),
        log: parseLog(value.log),
        luck: parseLuck(value.luck),
        progress,
        // A save from before the exhausted hero card: the card is ready.
        exhausted: value.exhausted === true,
        // A save from before tests: no test in progress.
        test: parseTest(value.test),
        // A save from before feat decks: every card in the deck, and the players pick their cards.
        // parseCampaign then checks the deck against the cards in hand.
        featDeck: parseFeatDeck(value.featDeck) ?? fullFeatDeck(progress),
        featMode: parseFeatMode(value.featMode),
        ...parseTracks(value, template),
        statuses: parseStatuses(value.statuses),
        humTokens: parseHumTokens(value.humTokens, template),
        sheikStance: parseSheikStance(value.sheikStance, template),
        rotTokens: parseRotTokens(value.rotTokens, template),
        // A save from before Thornroot tokens, or a bad value: 0. A party past the box is cut
        // back by parseCampaign.
        thornrootTokens: intoRange(value.thornrootTokens, MAX_THORNROOT_TOKENS) ?? 0,
        guards: parseGuards(value.guards),
        hexes: parseHexes(value.hexes)
    }
}

export const parseCampaign = (value: unknown): Campaign => {
    if (!isRecord(value)) throw new Error('A campaign is not valid.')
    const name = requireText(value.name, 'The campaign name')
    if (!Array.isArray(value.characters)) throw new Error(`The characters of ${name} are missing.`)
    const characters = value.characters.map(parseCharacter)
    const ids = new Set<string>()
    for (const character of characters) {
        if (ids.has(character.id)) character.id = newId()
        ids.add(character.id)
    }
    const activeCharacterId = characters.some(
        (character) => character.id === value.activeCharacterId
    )
        ? (value.activeCharacterId as string)
        : (characters[0]?.id ?? null)
    const createdAt = text(value.createdAt) || new Date().toISOString()
    // A save from before enemies has no enemy kind.
    const enemyKinds = parseEnemyKinds(value.enemyKinds)
    const scale = {
        kinds: new Map(enemyKinds.map((kind) => [kind.id, kind])),
        heroes: heroesInGame({ characters })
    }
    const combats = withKnownUsedItems(
        parseCombats(
            value,
            ids,
            (id) => characters.find((character) => character.id === id)?.bag ?? null,
            scale
        ) ?? [],
        (id) => characters.find((character) => character.id === id)?.items ?? []
    )
    const campaign: Campaign = {
        id: text(value.id) || newId(),
        name,
        createdAt,
        updatedAt: text(value.updatedAt) || createdAt,
        activeCharacterId,
        notes: text(value.notes),
        characters,
        journal: parseJournal(value.journal),
        undo: parseUndo(value.undo, characters),
        combats,
        attackDeck: parseAttackDeck(value.attackDeck),
        enemyKinds,
        // A save from before the map has no enemy on it.
        enemiesOnMap: parseEnemiesOnMap(value.enemiesOnMap, scale, combats),
        // A save from before party tests has none. A hero is never in a test and a combat.
        partyTests: parsePartyTests(
            value.partyTests,
            ids,
            new Set(combats.flatMap((combat) => combat.heroes.map((hero) => hero.characterId)))
        ),
        // A save from before the Thorn Beast: not in play.
        thornBeast: value.thornBeast === true
    }
    return {
        ...campaign,
        characters: capThornrootTokens(
            characters.map((hero) =>
                withTrueFeatDeck(
                    campaign,
                    withOldDrawsBack(campaign, withPartyTestAgreed(campaign, hero))
                )
            )
        )
    }
}

/**
 * The own test of a hero in a party test has the type and the difficulty of the party test. A
 * test that does not agree goes: the hero stays in the party test, has not drawn yet, and the
 * runes of the dropped test go back in the bag, as for any test that goes.
 */
const withPartyTestAgreed = (campaign: Campaign, hero: CampaignCharacter): CampaignCharacter => {
    const party = partyTestOf(campaign, hero.id)
    return party &&
        hero.test &&
        (hero.test.type !== party.test.type || hero.test.difficulty !== party.test.difficulty)
        ? { ...hero, test: null }
        : hero
}

/**
 * The runes on the table belong to a combat, a test or a free draw. A save from before the free
 * draw can hold runes of the old free mode (Draw 3, Test 7) with no combat and no test: they go
 * back in the bag (ADR 0001). The undo steps keep their bags as saved.
 */
const withOldDrawsBack = (campaign: Campaign, hero: CampaignCharacter): CampaignCharacter =>
    hero.bag.drawn.length === 0 ||
    hero.bag.mode === 'free' ||
    hero.test !== null ||
    planningOf(campaign, hero.id) !== undefined
        ? hero
        : { ...hero, bag: returnAll(hero.bag).bag }

export const parseAppData = (value: unknown): AppData => {
    if (!isRecord(value) || !Array.isArray(value.campaigns))
        throw new Error('The saved data is not valid.')
    return { campaigns: value.campaigns.map(parseCampaign) }
}

export const exportFile = (campaigns: Campaign[], at = new Date()): ExportFile => ({
    app: EXPORT_APP,
    version: EXPORT_VERSION,
    exportedAt: at.toISOString(),
    // The undo steps belong to this device and this session of play: they stay out of the file.
    campaigns: campaigns.map((campaign) => ({ ...campaign, undo: [] }))
})

/**
 * Reads an export file (or one bare campaign, or a list of campaigns).
 * A campaign whose id is already in use gets a new id, so an import never replaces a campaign.
 */
export const parseImport = (raw: string, existingIds: string[]): Campaign[] => {
    let value: unknown
    try {
        value = JSON.parse(raw)
    } catch {
        throw new Error(INVALID_JSON)
    }
    const list: unknown[] = Array.isArray(value)
        ? value
        : isRecord(value) && Array.isArray(value.campaigns)
          ? value.campaigns
          : [value]
    if (list.length === 0) throw new Error(NO_CAMPAIGN)
    const used = new Set(existingIds)
    return list.map((item) => {
        const campaign = { ...parseCampaign(item), undo: [] }
        if (used.has(campaign.id)) {
            campaign.id = newId()
            campaign.name = `${campaign.name} (imported)`
        }
        used.add(campaign.id)
        return campaign
    })
}

const backupKey = () => `${STORAGE_KEY}:unreadable:${Date.now()}`

export const loadAppData = (storage: Storage = localStorage): AppData => {
    let raw: string | null
    try {
        raw = storage.getItem(STORAGE_KEY)
    } catch (error) {
        console.error('Could not read the saved campaigns.', error)
        return { campaigns: [] }
    }
    if (raw === null) return { campaigns: [] }
    try {
        return parseAppData(JSON.parse(raw))
    } catch (error) {
        console.error(
            'The saved campaigns are not readable. A copy is kept in local storage.',
            error
        )
        try {
            storage.setItem(backupKey(), raw)
        } catch {
            // No room for the copy: nothing more to do.
        }
        return { campaigns: [] }
    }
}

export const saveAppData = (data: AppData, storage: Storage = localStorage): boolean => {
    try {
        storage.setItem(STORAGE_KEY, JSON.stringify(data))
        return true
    } catch (error) {
        console.error('Could not save the campaigns.', error)
        return false
    }
}

export const downloadJson = (fileName: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => {
        URL.revokeObjectURL(url)
    }, 0)
}

export const exportFileName = (name: string, at = new Date()): string => {
    const slug =
        name
            .toLowerCase()
            .normalize('NFKD')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'campaign'
    return `trudvang-${slug}-${at.toISOString().slice(0, 10)}.json`
}
