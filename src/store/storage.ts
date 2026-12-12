import { CharacterName, RuneType } from '../enums'
import { runeOrder } from '../k'
import type {
    AppData,
    BagState,
    Campaign,
    CampaignCharacter,
    LogEntry,
    LogKind,
    Rune
} from '../types'
import { freshBag, isBagConsistent } from '../domain/bag'
import { MAX_LOG_ENTRIES, newId } from '../domain/campaign'

export const STORAGE_KEY = 'trudvang-legends-companion:data'
export const EXPORT_APP = 'trudvang-legends-companion'
export const EXPORT_VERSION = 1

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

/** An object read from JSON, with the fields this file knows about, each of unknown type. */
type Json = Partial<Record<FieldName, unknown>>

const isRecord = (value: unknown): value is Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const isRuneType = (value: unknown): value is RuneType =>
    typeof value === 'string' && (Object.values(RuneType) as string[]).includes(value)

const isCharacterName = (value: unknown): value is CharacterName =>
    typeof value === 'string' && (Object.values(CharacterName) as string[]).includes(value)

const LOG_KINDS: LogKind[] = ['draw', 'test', 'exhaust', 'return', 'reset']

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

const parseRuneList = (value: unknown): RuneType[] | null =>
    Array.isArray(value) && value.every(isRuneType) ? [...value] : null

const parseBag = (value: unknown, runes: Rune[]): BagState => {
    if (!isRecord(value)) return freshBag(runes)
    const inBag = parseRuneList(value.inBag)
    const drawn = parseRuneList(value.drawn)
    if (!inBag || !drawn) return freshBag(runes)
    const mode = value.mode === 'draw' || value.mode === 'test' ? value.mode : null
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

const parseCharacter = (value: unknown, index: number): CampaignCharacter => {
    if (!isRecord(value)) throw new Error(`Character ${index + 1} is not valid.`)
    const name = requireText(value.name, `The name of character ${index + 1}`)
    const runes = parseRunes(value.runes, name)
    return {
        id: text(value.id) || newId(),
        name,
        template: isCharacterName(value.template) ? value.template : null,
        runes,
        bag: parseBag(value.bag, runes),
        notes: text(value.notes),
        log: parseLog(value.log)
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
    return {
        id: text(value.id) || newId(),
        name,
        createdAt,
        updatedAt: text(value.updatedAt) || createdAt,
        activeCharacterId,
        notes: text(value.notes),
        characters
    }
}

export const parseAppData = (value: unknown): AppData => {
    if (!isRecord(value) || !Array.isArray(value.campaigns))
        throw new Error('The saved data is not valid.')
    return { campaigns: value.campaigns.map(parseCampaign) }
}

export const exportFile = (campaigns: Campaign[], at = new Date()): ExportFile => ({
    app: EXPORT_APP,
    version: EXPORT_VERSION,
    exportedAt: at.toISOString(),
    campaigns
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
        throw new Error('The file is not valid JSON.')
    }
    const list: unknown[] = Array.isArray(value)
        ? value
        : isRecord(value) && Array.isArray(value.campaigns)
          ? value.campaigns
          : [value]
    if (list.length === 0) throw new Error('The file holds no campaign.')
    const used = new Set(existingIds)
    return list.map((item) => {
        const campaign = parseCampaign(item)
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
