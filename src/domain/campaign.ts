import type { RuneType } from '../enums'
import { charMap, runeOrder } from '../k'
import type { Campaign, CampaignCharacter, Character, LogEntry, LogKind, Rune } from '../types'
import { freshBag } from './bag'

export const MAX_LOG_ENTRIES = 30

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

export const characterFromTemplate = (template: Character): CampaignCharacter => {
    const runes = copyRunes(template.runes)
    return {
        id: newId(),
        name: template.name,
        template: template.name,
        runes,
        bag: freshBag(runes),
        notes: '',
        log: []
    }
}

export const customCharacter = (name: string, runes: Rune[] = emptyRunes()): CampaignCharacter => {
    const copied = copyRunes(runes)
    return {
        id: newId(),
        name: name.trim(),
        template: null,
        runes: copied,
        bag: freshBag(copied),
        notes: '',
        log: []
    }
}

export const defaultRunesFor = (character: CampaignCharacter): Rune[] | null => {
    if (!character.template) return null
    const template = charMap.get(character.template)
    return template ? copyRunes(template.runes) : null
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
        characters
    }
}

export const logEntry = (kind: LogKind, runes: RuneType[]): LogEntry => ({
    id: newId(),
    at: nowIso(),
    kind,
    runes
})
