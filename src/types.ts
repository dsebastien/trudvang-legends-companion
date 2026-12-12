import type { CharacterName, RuneType } from './enums'

export type Rune = {
    type: RuneType
    count: number
}

/** A character of the game roster, with its default rune bag. */
export type Character = {
    name: CharacterName
    slug: string
    runes: Rune[]
}

export type RenderRuneProps = {
    runes: RuneType[]
    size: number
}

export type DrawMode = 'draw' | 'test'

/** The live state of a rune bag: what is still inside and what is on the table. */
export type BagState = {
    inBag: RuneType[]
    drawn: RuneType[]
    mode: DrawMode | null
}

export type LogKind = 'draw' | 'test' | 'exhaust' | 'return' | 'reset'

export type LogEntry = {
    id: string
    at: string
    kind: LogKind
    runes: RuneType[]
}

export type CampaignCharacter = {
    id: string
    name: string
    /** The roster character this one starts from, or null for a custom character. */
    template: CharacterName | null
    /** The starting runes: the runes of the hero card, which stay in the bag across adventures. */
    runes: Rune[]
    /** The gained runes: added during the adventure, they leave the bag at its end. */
    gained: Rune[]
    bag: BagState
    notes: string
    log: LogEntry[]
    luck: LuckStats
    progress: Progress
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

export type UndoKind =
    LogKind | 'edit' | 'reset-runes' | 'xp' | 'level-up' | 'ultimate' | 'end-adventure'

/** The state of one character before an action, so the action can be undone. */
export type UndoEntry = {
    id: string
    characterId: string
    kind: UndoKind
    /** Set when one action changed several characters: an undo restores the whole group at once. */
    group?: string | undefined
    runes: Rune[]
    gained: Rune[]
    bag: BagState
    log: LogEntry[]
    luck: LuckStats
    progress: Progress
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
}

export type AppData = {
    campaigns: Campaign[]
}
