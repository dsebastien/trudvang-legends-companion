import type { HeroClass } from './data/feats'
import type { Box, CharacterName, RuneType } from './enums'

export type Rune = {
    type: RuneType
    count: number
}

/** A character of the game roster: its box, its class and its default rune bag. */
export type Character = {
    name: CharacterName
    slug: string
    box: Box
    /** The class of the hero card. Null: the players choose the class (Morkka, MU p.4). */
    heroClass: HeroClass | null
    /**
     * The starting runes of the hero card. Null: the app does not know them yet (#88), so a new
     * hero starts with an empty bag that the players fill, as a custom hero does.
     */
    runes: Rune[] | null
}

export type RenderRuneProps = {
    runes: RuneType[]
    size: number
}

/**
 * What the runes on the table belong to: a combat ('draw'), a test ('test') or a free draw
 * ('free'). A save from before the free draw has 'draw' or 'test' with no combat or test: those
 * runes go back in the bag on load.
 */
export type DrawMode = 'draw' | 'test' | 'free'

/** The live state of a rune bag: what is still inside and what is on the table. */
export type BagState = {
    inBag: RuneType[]
    drawn: RuneType[]
    mode: DrawMode | null
}

/** 'free' is a free draw; 'draw' a combat draw (or a draw of the old free mode, in old saves). */
export type LogKind = 'draw' | 'test' | 'exhaust' | 'return' | 'reset' | 'free'

export type LogEntry = {
    id: string
    at: string
    kind: LogKind
    runes: RuneType[]
}

/** A Companion of a hero (R p.13): a name the players type, ready or used in this adventure. */
export type Companion = {
    id: string
    name: string
    /** Used: the card is turned 90 degrees. A used Companion is ready again at the end of the adventure. */
    used: boolean
}

/** A Title of a hero (R p.15): a name the players type, its extra runes, and two flags. */
export type Title = {
    id: string
    name: string
    /** The extra runes of the Title. They are in the bag only while the Title is active. */
    runes: RuneType[]
    /** An active Title gives its runes; a hero has 4 active Titles at most (R p.15). */
    active: boolean
    /** A mandatory Title must stay active (R p.15). */
    mandatory: boolean
}

/**
 * A starting item of the catalog (src/data/items.ts), named by the class that gives it (R p.8):
 * its name, cost, Instant flag and effect lines come from the catalog.
 */
export type StartingItem = { id: string; kind: 'starting'; heroClass: string }

/** An item the players type: a name, a cost in Chronicle points, the Instant flag, short lines. */
export type TypedItem = {
    id: string
    kind: 'typed'
    name: string
    cost: number
    instant: boolean
    effects: string[]
}

/** An item of the Items deck of a hero (R p.14). */
export type Item = StartingItem | TypedItem

/** One of the 3 stance tokens of Sheik (LS p.3). */
export type SheikStance = 'Vulnerable' | 'Aggressive' | 'Defensive'

export type CampaignCharacter = {
    id: string
    name: string
    /** The roster character this one starts from, or null for a custom character. */
    template: CharacterName | null
    /** The starting runes: the runes of the hero card, which stay in the bag across adventures. */
    runes: Rune[]
    /** The gained runes: added during the adventure, they leave the bag at its end. */
    gained: Rune[]
    /** The Titles of the hero. The runes of the active ones are in the bag and stay across adventures. */
    titles: Title[]
    /** The Companions of the hero (R p.13), each ready or used. Empty for a hero with none. */
    companions: Companion[]
    /**
     * The Items deck of the hero, top first: the top item is the active item (R p.14). It stays
     * across adventures.
     */
    items: Item[]
    bag: BagState
    notes: string
    log: LogEntry[]
    luck: LuckStats
    progress: Progress
    /** True when the hero card is on its exhausted side. It stays so until a refresh. */
    exhausted: boolean
    /** The test in progress, or null. Its runes are the drawn runes of the live bag. */
    test: HeroTest | null
    /** The simulated feat deck of the hero, for the combats where the app draws the feat cards. */
    featDeck: FeatDeck
    /** How the hero got the feat cards in the last combat: the default of the next one. */
    featMode: FeatMode
    /**
     * The max health the players set from the hero card (R p.8). Null: it comes from the catalog
     * of max health values, or it is unknown, and then the app tracks no health.
     */
    maxHealth: number | null
    /**
     * The health of the hero, from 0 (defeated) to the max health. Null: the hero is at max
     * health (no health lost since the max health became known or since the last adventure).
     */
    health: number | null
    /** The Chronicle points of the hero, from 0 to 12 (R p.12). */
    chroniclePoints: number
    /** The Hum tokens of the hero, from 0 to 6: only Vorkal has them (DW p.4). 0 for the others. */
    humTokens: number
    /** The active stance of Sheik, Dora's companion (LS p.3): only Dora uses it. Vulnerable for the others. */
    sheikStance: SheikStance
    /** The Rot tokens on the hero card, from 0 to 4: only Yrvvi has them (LS p.3). 0 for the others. */
    rotTokens: number
    /**
     * The Thornroot tokens the hero holds, from 0 to 12 (the Thorn Beast box has 12 for the whole
     * party). Shown only in a campaign with the Thorn Beast in play.
     */
    thornrootTokens: number
    /** The status tokens on the status track, from the leftmost slot: 3 at most (R p.20). */
    statuses: StatusToken[]
    /**
     * The 2 guards of a Warlord (WL p.4). Every hero holds them, at 5 health and refreshed by
     * default; only a hero of the Warlord class shows them, so a change of class hides them.
     */
    guards: Guard[]
    /**
     * The Hexes card of a Warlock (WM p.5). Every hero holds it, empty by default; only a hero of
     * the Warlock class shows it, so a change of class hides it.
     */
    hexes: Hexes
}

/** A Hex token on the Hexes card: its number in the 12 tokens, and whether it is face down (used). */
export type HexInPlay = {
    token: number
    used: boolean
    /**
     * How many times the Hex worked since it was last face up. Missing: 1 when `used`, else 0. It
     * passes 1 only while the Battlecry toggle is on.
     */
    uses?: number
}

/**
 * The Hexes of a Warlock (WM p.5). The pool is every token that is on neither column. `revealed`
 * holds the tokens of the pool that a forecast turned face up. `bonusRunes` is the runes that the
 * rune Hexes used this round add to the next planning draw.
 */
export type Hexes = {
    first: HexInPlay[]
    second: HexInPlay[]
    revealed: number[]
    bonusRunes: number
    /**
     * True while the players say the Battlecry card lets each Hex work twice this round. Off when
     * missing; End round and End adventure turn it off.
     */
    battlecry: boolean
}

/** A guard of the Warlord: its health, from 0 (fallen) to 5, and its side (WL p.4). */
export type Guard = {
    health: number
    /** True on the exhausted side. A guard at 0 health has fallen and is always exhausted. */
    exhausted: boolean
}

/** What a status changes: health, Chronicle points, attack strength or defense (R p.20). */
export type StatusAspect = 'health' | 'chronicle' | 'attack' | 'defense'

/** The side of a status: positive (blue) or negative (red) (R p.20). */
export type StatusSide = 'positive' | 'negative'

/** A status token on the status track: one aspect, on its positive or its negative side. */
export type StatusToken = {
    aspect: StatusAspect
    side: StatusSide
}

/** The sum of the statuses that triggered, for each aspect: +2 is a gain of 2, -1 a loss of 1. */
export type StatusTotals = Record<StatusAspect, number>

/** The kind of a test. Each test type has its rune: see TEST_RUNE in src/domain/hero-test.ts. */
export type TestType = 'Charisma' | 'Agility' | 'Intelligence' | 'Strength'

/** A test of one hero, from the draw of its runes to its end. */
export type HeroTest = {
    type: TestType
    /** The number of successes the test needs. */
    difficulty: number
}

/**
 * The pair of outcomes of a party test (R p.21): "If at least 1 hero succeeds" or "If all heroes
 * fail" ('any'), "If all heroes succeed" or "If at least 1 hero fails" ('all'), "If they succeed"
 * or "If they fail" for a single hero ('single'), and "Each hero that succeeds" or "Each hero that
 * fails" ('each': each hero on their own).
 */
export type OutcomePair = 'any' | 'all' | 'single' | 'each'

/**
 * A party test: the heroes of one region who test together, each with their own test of the same
 * type and difficulty (R p.21). Several party tests can run at once, one per region; a hero is in
 * one test at most. A hero has drawn once their own test is set.
 */
export type PartyTest = {
    id: string
    /** The number the players see, from 1. Set at the start and kept while the test runs. */
    number: number
    /** The ids of the heroes who take part, in party order. */
    heroes: string[]
    test: HeroTest
    outcome: OutcomePair
}

export type FeatLevel = 'I' | 'II' | 'Legendary'

/** One of the 8 feat slots of a hero: 4 of the hero (hero-0 to hero-3), 4 of the class (class-0 to class-3). */
export type FeatSlot =
    'hero-0' | 'hero-1' | 'hero-2' | 'hero-3' | 'class-0' | 'class-1' | 'class-2' | 'class-3'

export type Feat = {
    slot: FeatSlot
    /** A name the players typed. Null: the name comes from the feat catalog of the hero. */
    customName: string | null
    level: FeatLevel
}

/**
 * A feat card of the hero: one of the 8 feat slots, or the Ultimate feat. The card shows the feat
 * at its current level, so a level up changes no card (R p.32).
 */
export type FeatCardId = FeatSlot | 'ultimate'

/** How a hero gets the feat cards of a combat: drawn in the app, or picked by the players. */
export type FeatMode = 'draw' | 'pick'

/**
 * The simulated feat deck of a hero: the cards in the deck and in the discard pile. Both are
 * unordered piles: a draw takes cards at random, so a shuffle changes nothing (R p.25).
 */
export type FeatDeck = {
    deck: FeatCardId[]
    discard: FeatCardId[]
}

export type LevelUp = {
    id: string
    at: string
    /** The upgraded slot, or null when the hero took an Ultimate feat. */
    slot: FeatSlot | null
    to: FeatLevel | 'Ultimate'
    /** The feat name at the time of the level up. */
    name: string
}

/** Experience and feats of a hero. */
export type Progress = {
    /** XP tokens not spent yet. */
    xp: number
    /** Every XP token gained in the campaign. */
    totalXp: number
    /** The class the players chose. Null: the class comes from the catalog of the hero. */
    heroClass: string | null
    feats: Feat[]
    ultimate: string | null
    levelUps: LevelUp[]
}

export type RuneTally = Record<RuneType, number>

/** The runes a character really drew, and the counts the bag made likely at each draw. */
export type LuckStats = {
    drawn: RuneTally
    expected: RuneTally
}

/** A rune slot of a feat card in hand: the card, and the index of the slot on it (from 0). */
export type SlotRef = {
    card: FeatCardId
    slot: number
}

/** A rune on the table in a combat, with the number of the group of 3 it came from (1 for the first). */
export type PlacedRune = {
    type: RuneType
    group: number
    /**
     * The rune slot that holds the rune, for a rune on a feat card with slot data. Absent: the
     * rune is "on a feat" with no known slot (a feat with no slot data, or an older save).
     */
    on?: SlotRef
    /**
     * Set for a rune "on a feat" with no slot that went there while the hero had a feat card in
     * hand: it sits on a card, so it stays there until the end of the combat (R p.19). Absent: the
     * rune went on the feats with no card in hand (or comes from an older save), and it may take a
     * free slot later.
     */
    stays?: boolean
}

/** A feat card discarded from the hand in a combat, before its end. */
export type DiscardedFeat = {
    card: FeatCardId
    /** The runes that were on its rune slots: out of the bag until the combat ends. */
    runes: RuneType[]
    /** The level the card had in the hand. Absent for a card with no stored level. */
    level?: FeatLevel
}

/**
 * The planning of one hero in a combat. A rune is on a rune slot of a feat card in hand, "on a
 * feat" with no known slot, on the Miss track, or waits to be placed.
 */
export type HeroPlanning = {
    characterId: string
    onFeats: PlacedRune[]
    /**
     * The runes of the last group that fit a free slot of a feat card with slot data: they wait
     * for the player to place them (R p.25). Draws and stops wait until none is left.
     */
    toPlace: PlacedRune[]
    /** The runes on the Miss track, from left to right. 5 slots. */
    missTrack: PlacedRune[]
    /** The number of groups drawn so far. The runes of the last group carry this number. */
    groups: number
    /** The runes of the last group that fit nowhere when the Miss track was full: back in the bag. */
    leftovers: RuneType[]
    /** True when the player chose to stop drawing. */
    stopped: boolean
    /** How the hero got the feat cards of this combat. */
    featMode: FeatMode
    /** The feat cards of the hero in this combat: drawn in the app, or picked by the players. */
    featCards: FeatCardId[]
    /**
     * The level each feat card in hand had when it was drawn or picked. A card keeps the slots
     * and values of that level until the combat ends: the upgraded card joins the feat deck, not
     * the hand (R p.32). Absent for a card with no stored level (a combat saved before it): the
     * current level applies.
     */
    featLevels?: Partial<Record<FeatSlot, FeatLevel>>
    /** The extra feat cards that effects gave on top of the 4 (FAQ p.1). */
    extraFeats: number
    /**
     * The feat cards discarded from the hand in this combat, in order, with the runes that were on
     * their rune slots: those runes stay out of the bag until the combat ends. Absent when no card
     * was discarded (or in a combat saved before the discard).
     */
    discarded?: DiscardedFeat[]
    /**
     * The items the hero used in this combat, by id: each item is used once per combat (R p.14).
     * Absent when none is used yet (or in a combat saved before items).
     */
    usedItems?: string[]
}

/** The zone of the Miss track: 3 runes or fewer positive, 4 neutral, 5 negative. */
export type MissZone = 'positive' | 'neutral' | 'negative'

/** The effect of the Miss track of a hero at the start of resolution (R p.20). */
export type MissTrackEffect = {
    /** The statuses that trigger: positive, none (neutral) or negative. */
    zone: MissZone
    /** True when the Miss effect of the hero card triggers too. */
    heroCardMiss: boolean
    /**
     * The sum of the statuses that triggered. Absent in a combat saved before status tokens:
     * the app did not know them then.
     */
    statuses?: StatusTotals
    /**
     * What the statuses really moved on the tracks, after their limits. Absent in a combat saved
     * before it: the app shows the sum that triggered only.
     */
    moved?: StatusMoves
}

/**
 * The change of the health and Chronicle point tracks at the start of resolution: -1 is 1 space
 * lost. Health is null when the app tracked no health then (no max health known).
 */
export type StatusMoves = { health: number | null; chronicle: number }

/** The effect of the Miss track of one hero, as it was when resolution started. */
export type HeroResolution = MissTrackEffect & { characterId: string }

/**
 * A combat of the campaign: the heroes of one region and the planning of each (R p.24). Several
 * combats can run at once, one per region; a hero is in one combat at most.
 */
export type Combat = {
    id: string
    /** The number the players see, from 1. Set at the start and kept while the combat runs. */
    number: number
    heroes: HeroPlanning[]
    /**
     * Set when resolution starts: every hero in the combat has stopped or has a full Miss track
     * (R p.25). It keeps the effect of each hero from then on. Absent while a hero still plans.
     */
    resolution?: HeroResolution[]
    /**
     * The enemies of the region: every hero of the combat fights every one of them (R p.24).
     * Absent in a combat with no enemy, and in a combat saved before enemies.
     */
    enemies?: Enemy[]
}

/**
 * An enemy kind that the players type from an Enemy card or a Point of Interest (R p.16): its
 * stats and the short words of its 2 abilities. No card text.
 */
export type EnemyKind = {
    id: string
    name: string
    /** The maximum health of each enemy of this kind (R p.16). */
    health: number
    /** The attack strength of each enemy of this kind. */
    attack: number
    defense: number
    /** A few words for the left ability slot. Empty: no ability there. */
    ability1: string
    /** A few words for the right ability slot. Empty: no ability there. */
    ability2: string
    /** A Boss (R p.17). */
    boss: boolean
    /** An Elite enemy (R p.16). */
    elite: boolean
}

/** An enemy in a combat: its kind and the damage on it (R p.12). */
export type Enemy = {
    id: string
    kindId: string
    /** The Damage tokens on the enemy. */
    damage: number
    /** True when an effect defeated it at once, whatever its damage. */
    defeated: boolean
    /**
     * The attacks the enemy made in this combat (R p.16). Absent when it has made none yet (or in
     * a combat saved before enemy attacks).
     */
    attacks?: number
    /**
     * The enemy attack card drawn in the app for the next attack of this enemy, not resolved yet:
     * it left the deck at the draw and stays until the attack is resolved. Absent: no card drawn.
     */
    pending?: AttackCardKind
    /**
     * True for an enemy that "Start combat" took from the enemies still on the map: "Remove"
     * sends it back there. Absent for a new enemy, and in a combat saved before the mark.
     */
    fromMap?: true
}

/** The 9 kinds of card of the enemy attack deck (R p.17). */
export type AttackCardKind =
    | 'minus2Ability2'
    | 'minus1Ability1'
    | 'minus1Ability2'
    | 'zeroAbility1'
    | 'zero'
    | 'plus1'
    | 'plus2'
    | 'plus3'
    | 'miss'

/** How the app knows the cards: the players tap the card they revealed, or the app draws it. */
export type AttackDeckMode = 'record' | 'draw'

/**
 * The enemy attack deck of a campaign, shared by all enemies (R p.9, p.17). The deck holds the 12
 * cards of the rulebook; the cards left are the full deck minus the cards revealed since the last
 * shuffle.
 */
export type AttackDeck = {
    mode: AttackDeckMode
    /** The cards revealed since the last shuffle, oldest first. */
    revealed: AttackCardKind[]
    /** The +3 or the Miss that shuffled the deck on the last reveal. Null otherwise. */
    reshuffledBy: AttackCardKind | null
}

export type UndoKind =
    | LogKind
    | 'edit'
    | 'reset-runes'
    | 'xp'
    | 'level-up'
    | 'ultimate'
    | 'end-adventure'
    | 'combat-start'
    | 'combat-draw'
    | 'combat-move'
    | 'rune-place'
    | 'combat-stop'
    | 'combat-return'
    | 'combat-end'
    | 'combat-victory'
    | 'combat-resolve'
    | 'exhaust-card'
    | 'forced-exhaust'
    | 'refresh'
    | 'test-draw'
    | 'test-redraw'
    | 'test-end'
    | 'party-test-start'
    | 'party-test-end'
    | 'feat-pick'
    | 'feat-more'
    | 'feat-discard'
    | 'feat-deck-reset'
    | 'health'
    | 'chronicle'
    | 'hum-tokens'
    | 'sheik-stance'
    | 'rot-tokens'
    | 'thornroot-tokens'
    | 'guard-1-health'
    | 'guard-2-health'
    | 'guard-1-state'
    | 'guard-2-state'
    | 'max-health'
    | 'hero-setup'
    | 'back-in-game'
    | 'status-add'
    | 'status-remove'
    | 'attack-card'
    | 'attack-shuffle'
    | 'title-add'
    | 'title-toggle'
    | 'title-remove'
    | 'companion-add'
    | 'companion-rename'
    | 'companion-use'
    | 'companion-ready'
    | 'companion-remove'
    | 'item-add'
    | 'item-move'
    | 'item-use'
    | 'item-remove'
    | 'enemy-kind-add'
    | 'enemy-kind-edit'
    | 'enemy-kind-remove'
    | 'enemy-damage'
    | 'enemy-defeat'
    | 'enemy-remove'
    | 'enemy-attack'
    | 'enemy-card'
    | 'enemy-map-remove'
    | 'hex-cast'
    | 'hex-consume'
    | 'hex-forecast'
    | 'hex-strengthen'
    | 'hex-use'
    | 'hex-round'
    | 'hex-battlecry'

/** The state of one character before an action, so the action can be undone. */
export type UndoEntry = {
    id: string
    characterId: string
    kind: UndoKind
    /** Set when one action changed several characters: an undo restores the whole group at once. */
    group?: string | undefined
    runes: Rune[]
    gained: Rune[]
    /** The Titles before the action. Absent in a step saved before Titles: kept as they are. */
    titles?: Title[]
    /** The Companions before the action. Absent in a step saved before Companions: kept as they are. */
    companions?: Companion[]
    /** The Items deck before the action. Absent in a step saved before items: kept as it is. */
    items?: Item[]
    bag: BagState
    log: LogEntry[]
    luck: LuckStats
    progress: Progress
    exhausted: boolean
    /** The test of the character before the action. Absent in a step saved before tests: no test. */
    test?: HeroTest | null
    featDeck: FeatDeck
    featMode: FeatMode
    /**
     * The health and Chronicle points of the character before the action. Absent in a step saved
     * before health tracking: an undo keeps the values the character has now.
     */
    maxHealth?: number | null
    health?: number | null
    chroniclePoints?: number
    /** The status tokens before the action. Absent in a step saved before them: kept as they are. */
    statuses?: StatusToken[]
    /** The Hum tokens before the action. Absent in a step saved before them: kept as they are. */
    humTokens?: number
    /** The Sheik stance before the action. Absent in a step saved before it: kept as it is. */
    sheikStance?: SheikStance
    /** The Rot tokens before the action. Absent in a step saved before them: kept as they are. */
    rotTokens?: number
    /** The Thornroot tokens before the action. Absent in a step saved before them: kept as they are. */
    thornrootTokens?: number
    /** The guards before the action. Absent in a step saved before them: kept as they are. */
    guards?: Guard[]
    /** The Hexes before the action. Absent in a step saved before them: kept as they are. */
    hexes?: Hexes
    /** The combats of the campaign before the action. Absent: the action changed no combat. */
    combats?: Combat[]
    /** The enemy attack deck of the campaign before the action. Absent: the action left it alone. */
    attackDeck?: AttackDeck
    /** The enemy kinds of the campaign before the action. Absent: the action left them alone. */
    enemyKinds?: EnemyKind[]
    /** The enemies still on the map before the action. Absent: the action left them alone. */
    enemiesOnMap?: Enemy[]
    /** The party tests of the campaign before the action. Absent: the action changed no party test. */
    partyTests?: PartyTest[]
}

export type JournalSession = {
    id: string
    /** The day of the session, YYYY-MM-DD. */
    date: string
    title: string
    notes: string
}

export type Quest = {
    id: string
    title: string
    done: boolean
}

export type Journal = {
    sessions: JournalSession[]
    quests: Quest[]
    keywords: string[]
}

export type Campaign = {
    id: string
    name: string
    createdAt: string
    updatedAt: string
    activeCharacterId: string | null
    notes: string
    characters: CampaignCharacter[]
    journal: Journal
    undo: UndoEntry[]
    /** The combats in progress, one per region with heroes in a fight. Empty when there is none. */
    combats: Combat[]
    /** The enemy attack deck, shared by all enemies. */
    attackDeck: AttackDeck
    /** The enemy kinds the players typed, for the enemies of the combats. */
    enemyKinds: EnemyKind[]
    /**
     * The enemies that survived a combat, with their damage: they stay in their region and fight
     * in a later combat (R p.27). Empty when there is none.
     */
    enemiesOnMap: Enemy[]
    /** The party tests in progress, one per region with heroes in a test. Empty when there is none. */
    partyTests: PartyTest[]
    /**
     * True when the Thorn Beast is in play: the hero boards then show the Thornroot tokens. Off by
     * default; a setting, not an undo step.
     */
    thornBeast: boolean
}

export type AppData = {
    campaigns: Campaign[]
}
