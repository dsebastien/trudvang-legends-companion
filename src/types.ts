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
    runes: Rune[]
    bag: BagState
    notes: string
    log: LogEntry[]
}

export type Campaign = {
    id: string
    name: string
    createdAt: string
    updatedAt: string
    activeCharacterId: string | null
    notes: string
    characters: CampaignCharacter[]
}

export type AppData = {
    campaigns: Campaign[]
}
