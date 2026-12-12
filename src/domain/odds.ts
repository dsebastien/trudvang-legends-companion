import type { RuneType } from '../enums'
import { runeOrder } from '../k'

export const choose = (n: number, k: number): number => {
    if (k < 0 || k > n) return 0
    const small = Math.min(k, n - k)
    let result = 1
    for (let i = 1; i <= small; i++) {
        result = (result * (n - small + i)) / i
    }
    return result
}

/** Probability to get exactly `hits` runes of one type when you draw `draws` runes, without replacement. */
export const hypergeometric = (
    total: number,
    ofType: number,
    draws: number,
    hits: number
): number => {
    const all = choose(total, draws)
    if (all === 0) return 0
    return (choose(ofType, hits) * choose(total - ofType, draws - hits)) / all
}

export type RuneOdds = {
    type: RuneType
    inBag: number
    /** Probability that the next single rune is of this type. */
    next: number
    atLeastOne: number
    atLeastTwo: number
    expected: number
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))

export const runeOdds = (inBag: RuneType[], draws: number): RuneOdds[] => {
    const total = inBag.length
    const size = Math.min(draws, total)
    return runeOrder.map((type) => {
        const ofType = inBag.filter((rune) => rune === type).length
        if (total === 0 || size === 0) {
            return { type, inBag: ofType, next: 0, atLeastOne: 0, atLeastTwo: 0, expected: 0 }
        }
        const none = hypergeometric(total, ofType, size, 0)
        const one = hypergeometric(total, ofType, size, 1)
        return {
            type,
            inBag: ofType,
            next: ofType / total,
            atLeastOne: clamp(1 - none),
            atLeastTwo: clamp(1 - none - one),
            expected: (size * ofType) / total
        }
    })
}

export const formatPercent = (value: number): string => {
    if (value <= 0) return '0%'
    if (value >= 1) return '100%'
    const percent = value * 100
    if (percent < 1) return '<1%'
    if (percent > 99) return '>99%'
    return `${Math.round(percent)}%`
}
