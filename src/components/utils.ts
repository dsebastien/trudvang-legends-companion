import { RuneType } from '../enums'

export const groupRunes = (runes: RuneType[]): Record<RuneType, number> => {
    const counts: Record<RuneType, number> = {
        [RuneType.Wild]: 0,
        [RuneType.Earth]: 0,
        [RuneType.Fire]: 0,
        [RuneType.Water]: 0,
        [RuneType.Wind]: 0,
        [RuneType.Dark]: 0
    }
    for (const rune of runes) {
        counts[rune] += 1
    }
    return counts
}

export const formatDate = (iso: string): string => {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export const formatTime = (iso: string): string => {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ''
    return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

/** "1 success", "4 successes". */
export const successesText = (count: number) => `${count} ${count === 1 ? 'success' : 'successes'}`
