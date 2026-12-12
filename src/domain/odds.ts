import { RuneType } from '../enums'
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

/** Probability to get at least `hits` runes of one type when you draw `draws` runes, without replacement. */
export const atLeastChance = (
    total: number,
    ofType: number,
    draws: number,
    hits: number
): number => {
    const size = Math.min(draws, total)
    if (size === 0 || hits > size) return 0
    let chance = 0
    for (let got = Math.max(0, hits); got <= size; got++) {
        chance += hypergeometric(total, ofType, size, got)
    }
    return Math.min(1, Math.max(0, chance))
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

/**
 * The chance that a draw of `draws` runes (or every rune of a smaller bag), without replacement,
 * passes a test. Exact: it walks every mix of rune types the draw can give, each weighted by the
 * number of ways to draw it (multivariate hypergeometric). 0 with an empty bag.
 */
export const drawChance = (
    inBag: readonly RuneType[],
    draws: number,
    succeeds: (drawn: RuneType[]) => boolean
): number => {
    const size = Math.min(draws, inBag.length)
    const all = choose(inBag.length, size)
    if (size <= 0 || all === 0) return 0
    const counts = runeOrder.map((type) => inBag.filter((rune) => rune === type).length)
    let success = 0
    const walk = (index: number, drawn: RuneType[], weight: number) => {
        const type = runeOrder[index]
        if (type === undefined) {
            if (drawn.length === size && succeeds(drawn)) success += weight
            return
        }
        const available = counts[index] ?? 0
        const left = size - drawn.length
        for (let take = 0; take <= Math.min(available, left); take++)
            walk(
                index + 1,
                [...drawn, ...Array<RuneType>(take).fill(type)],
                weight * choose(available, take)
            )
    }
    walk(0, [], 1)
    return Math.min(1, Math.max(0, success / all))
}

export type RuneTarget = Partial<Record<RuneType, number>>

/**
 * Probability to get at least the target count of each rune type when you draw `draws` runes
 * without replacement (multivariate hypergeometric, exact).
 * With `wildAsAny`, each Wild rune drawn beyond the Wild target can stand in for one missing rune.
 */
export const targetChance = (
    inBag: RuneType[],
    draws: number,
    target: RuneTarget,
    wildAsAny = false
): number => {
    const total = inBag.length
    const size = Math.min(draws, total)
    const all = choose(total, size)
    if (all === 0) return 0
    const counts = runeOrder.map((type) => inBag.filter((rune) => rune === type).length)
    const picked: number[] = []
    let success = 0

    const succeeds = (): boolean => {
        let missing = 0
        let spareWild = 0
        runeOrder.forEach((type, index) => {
            const got = picked[index] ?? 0
            const need = target[type] ?? 0
            if (type === RuneType.Wild) spareWild = got - need
            else missing += Math.max(0, need - got)
        })
        if (spareWild < 0) return false
        return wildAsAny ? missing <= spareWild : missing === 0
    }

    const walk = (index: number, left: number, weight: number) => {
        if (index === runeOrder.length) {
            if (left === 0 && succeeds()) success += weight
            return
        }
        const available = counts[index] ?? 0
        for (let take = 0; take <= Math.min(available, left); take++) {
            picked[index] = take
            walk(index + 1, left - take, weight * choose(available, take))
        }
        picked[index] = 0
    }

    walk(0, size, 1)
    return Math.min(1, Math.max(0, success / all))
}
