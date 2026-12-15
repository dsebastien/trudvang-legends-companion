import type { RuneType } from '../enums'
import { charMap, runeOrder } from '../k'
import type {
    Campaign,
    CampaignCharacter,
    Character,
    Item,
    Journal,
    LogEntry,
    LogKind,
    Rune,
    UndoEntry
} from '../types'
import { freshBag } from './bag'
import { fullAttackDeck } from './attack-deck'
import { fullFeatDeck } from './feat-deck'
import { newGuards } from './guards'
import { newHexes } from './hexes'
import { emptyLuck } from './luck'
import { startingItem } from './items'
import { DEFAULT_SHEIK_STANCE } from './sheik-stance'
import { catalogClass, emptyProgress } from './progress'

export const MAX_LOG_ENTRIES = 30
export const MAX_UNDO_ENTRIES = 20

/**
 * Keeps the newest undo steps within the limit. The cut never splits a group: a group that
 * would lose its oldest steps goes as a whole, so an undo never restores only part of an action.
 */
export const trimUndo = (undo: UndoEntry[]): UndoEntry[] => {
    let start = Math.max(0, undo.length - MAX_UNDO_ENTRIES)
    // The newest step that falls out: the kept steps of its group fall out with it.
    const cut = undo[start - 1]?.group
    if (cut !== undefined) while (undo[start]?.group === cut) start++
    return start === 0 ? undo : undo.slice(start)
}

export const newId = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID()
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const nowIso = (): string => new Date().toISOString()

export const emptyRunes = (): Rune[] => runeOrder.map((type) => ({ type, count: 0 }))

const copyRunes = (runes: Rune[]): Rune[] =>
    runeOrder.map((type) => ({ type, count: runes.find((rune) => rune.type === type)?.count ?? 0 }))

/**
 * The tracks of a new hero: no max health of its own (the catalog gives it, or the players set
 * it), at max health once it is known, 0 Chronicle points (R p.9), no status token, no Hum token,
 * no Rot token, Sheik on Vulnerable, 2 guards at 5 health, refreshed (WL p.4), shown only for a
 * Warlord, and the 12 Hexes in the pool (WM p.5), shown only for a Warlock.
 */
const newTracks = (): Pick<
    CampaignCharacter,
    | 'maxHealth'
    | 'health'
    | 'chroniclePoints'
    | 'statuses'
    | 'humTokens'
    | 'rotTokens'
    | 'thornrootTokens'
    | 'sheikStance'
    | 'guards'
    | 'hexes'
> => ({
    maxHealth: null,
    health: null,
    chroniclePoints: 0,
    statuses: [],
    humTokens: 0,
    sheikStance: DEFAULT_SHEIK_STANCE,
    rotTokens: 0,
    thornrootTokens: 0,
    guards: newGuards(),
    hexes: newHexes()
})

/** The Items deck of a new hero: the starting item of the class (R p.8), when the catalog has one. */
export const startingDeck = (heroClass: string | null): Item[] => {
    const item = startingItem(heroClass, newId())
    return item ? [item] : []
}

/**
 * A new hero of the roster. A hero whose starting runes the app does not know yet starts with an
 * empty bag that the players fill, as a custom hero does.
 */
export const characterFromTemplate = (template: Character): CampaignCharacter => {
    const runes = template.runes ? copyRunes(template.runes) : emptyRunes()
    return {
        id: newId(),
        name: template.name,
        template: template.name,
        runes,
        gained: emptyRunes(),
        titles: [],
        companions: [],
        items: startingDeck(catalogClass(template.name)),
        bag: freshBag(runes),
        notes: '',
        log: [],
        luck: emptyLuck(),
        progress: emptyProgress(),
        exhausted: false,
        test: null,
        featDeck: fullFeatDeck(emptyProgress()),
        featMode: 'pick',
        ...newTracks()
    }
}

export const customCharacter = (name: string, runes: Rune[] = emptyRunes()): CampaignCharacter => {
    const copied = copyRunes(runes)
    return {
        id: newId(),
        name: name.trim(),
        template: null,
        runes: copied,
        gained: emptyRunes(),
        titles: [],
        companions: [],
        // A custom hero has no class yet, so no starting item: the players add it once they choose one.
        items: [],
        bag: freshBag(copied),
        notes: '',
        log: [],
        luck: emptyLuck(),
        progress: emptyProgress(),
        exhausted: false,
        test: null,
        featDeck: fullFeatDeck(emptyProgress()),
        featMode: 'pick',
        ...newTracks()
    }
}

/** The starting runes of the roster hero, or null for a custom hero or a hero with no known bag. */
export const defaultRunesFor = (character: CampaignCharacter): Rune[] | null => {
    if (!character.template) return null
    const runes = charMap.get(character.template)?.runes
    return runes ? copyRunes(runes) : null
}

export const emptyJournal = (): Journal => ({ sessions: [], quests: [], keywords: [] })

/** Today as YYYY-MM-DD in the local time zone. */
export const today = (at = new Date()): string => {
    const month = String(at.getMonth() + 1).padStart(2, '0')
    const day = String(at.getDate()).padStart(2, '0')
    return `${at.getFullYear()}-${month}-${day}`
}

export const createCampaign = (name: string, characters: CampaignCharacter[]): Campaign => {
    const at = nowIso()
    return {
        id: newId(),
        name: name.trim(),
        createdAt: at,
        updatedAt: at,
        activeCharacterId: characters[0]?.id ?? null,
        notes: '',
        characters,
        journal: emptyJournal(),
        undo: [],
        combats: [],
        attackDeck: fullAttackDeck(),
        enemyKinds: [],
        enemiesOnMap: [],
        partyTests: [],
        thornBeast: false
    }
}

export const logEntry = (kind: LogKind, runes: RuneType[]): LogEntry => ({
    id: newId(),
    at: nowIso(),
    kind,
    runes
})
