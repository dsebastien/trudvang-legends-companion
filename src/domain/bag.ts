import type { RuneType } from '../enums'
import { runeOrder } from '../k'
import type { BagState, DrawMode, Rune } from '../types'

/** The old free mode: at most 7 runes on the table, Exhaust 3 returns 3. */
export const MAX_DRAWN = 7
export const EXHAUST_SIZE = 3

/** The runes a combat draw takes at a time. */
export const DRAW_SIZE = 3
/** The runes a test draws. */
export const TEST_SIZE = 7

export type Rng = () => number

export const countOf = (runes: Rune[], type: RuneType): number =>
    runes.find((rune) => rune.type === type)?.count ?? 0

export const runesFromBag = (runes: Rune[]): RuneType[] =>
    runeOrder.flatMap((type) => Array<RuneType>(countOf(runes, type)).fill(type))

export const freshBag = (runes: Rune[]): BagState => ({
    inBag: runesFromBag(runes),
    drawn: [],
    mode: null
})

/** How many runes a regular draw takes right now (up to three, within the seven-rune limit). */
export const regularDrawSize = (bag: BagState): number =>
    Math.max(0, Math.min(DRAW_SIZE, MAX_DRAWN - bag.drawn.length))

export const canDraw = (bag: BagState, amount: number): boolean =>
    amount > 0 &&
    bag.mode !== 'test' &&
    bag.drawn.length + amount <= MAX_DRAWN &&
    bag.inBag.length >= amount

export const canTest = (bag: BagState): boolean =>
    bag.drawn.length === 0 && bag.inBag.length >= TEST_SIZE

export const canExhaust = (bag: BagState): boolean =>
    bag.mode !== 'test' && bag.mode !== null && bag.drawn.length >= EXHAUST_SIZE

/** Removes each rune of `runes` from `pool` once. Null when one of them is not in the pool. */
export const takeOut = (pool: RuneType[], runes: RuneType[]): RuneType[] | null => {
    const left = [...pool]
    for (const rune of runes) {
        const index = left.indexOf(rune)
        if (index === -1) return null
        left.splice(index, 1)
    }
    return left
}

/** Takes up to `amount` runes out of the bag at random. Returns the runes taken and the runes left. */
export const pickRunes = (
    inBag: RuneType[],
    amount: number,
    rng: Rng = Math.random
): { picked: RuneType[]; left: RuneType[] } => {
    const count = Math.max(0, Math.min(amount, inBag.length))
    const left = [...inBag]
    const picked: RuneType[] = []
    for (let i = 0; i < count; i++) {
        const index = Math.min(left.length - 1, Math.floor(rng() * left.length))
        const [rune] = left.splice(index, 1)
        if (rune !== undefined) picked.push(rune)
    }
    return { picked, left }
}

/**
 * The number of runes of a free draw for a wanted number: a whole number from 1 to the runes in
 * the bag. With an empty bag it is 1, and canFreeDraw says no.
 */
export const freeDrawSize = (bag: BagState, wanted: number): number =>
    Math.max(1, Math.min(Number.isFinite(wanted) ? Math.floor(wanted) : 1, bag.inBag.length))

/** A free draw takes 1 rune or more, up to every rune of the bag: it has no 7-rune limit. */
export const canFreeDraw = (bag: BagState, amount: number): boolean =>
    Number.isSafeInteger(amount) && amount >= 1 && amount <= bag.inBag.length

/**
 * A free draw, for a card effect: `runes` (drawn at random outside) come out of the bag and join
 * the runes on the table. Null when the draw is empty or holds a rune that is not in the bag.
 */
export const freeDraw = (bag: BagState, runes: RuneType[]): BagState | null => {
    if (runes.length === 0) return null
    const inBag = takeOut(bag.inBag, runes)
    if (!inBag) return null
    return { inBag, drawn: [...bag.drawn, ...runes], mode: 'free' }
}

export const drawRunes = (
    bag: BagState,
    amount: number,
    mode: DrawMode,
    rng: Rng = Math.random
): { bag: BagState; drawn: RuneType[] } => {
    const count = Math.max(0, Math.min(amount, MAX_DRAWN - bag.drawn.length))
    const { picked: drawn, left: pool } = pickRunes(bag.inBag, count, rng)
    return {
        bag: {
            inBag: pool,
            drawn: [...bag.drawn, ...drawn],
            mode: drawn.length > 0 ? mode : bag.mode
        },
        drawn
    }
}

/** Puts the last three drawn runes back in the bag. */
export const exhaust = (bag: BagState): { bag: BagState; returned: RuneType[] } => {
    const returned = bag.drawn.slice(-EXHAUST_SIZE)
    const drawn = bag.drawn.slice(0, -EXHAUST_SIZE)
    return {
        bag: {
            inBag: [...bag.inBag, ...returned],
            drawn,
            mode: drawn.length > 0 ? bag.mode : null
        },
        returned
    }
}

/** Puts one drawn rune back in the bag. */
export const returnRune = (
    bag: BagState,
    index: number
): { bag: BagState; returned: RuneType[] } => {
    const rune = bag.drawn[index]
    if (rune === undefined) return { bag, returned: [] }
    const drawn = bag.drawn.filter((_, i) => i !== index)
    return {
        bag: { inBag: [...bag.inBag, rune], drawn, mode: drawn.length > 0 ? bag.mode : null },
        returned: [rune]
    }
}

/** Puts every drawn rune back in the bag. */
export const returnAll = (bag: BagState): { bag: BagState; returned: RuneType[] } => ({
    bag: { inBag: [...bag.inBag, ...bag.drawn], drawn: [], mode: null },
    returned: [...bag.drawn]
})

/**
 * Keeps the live bag in line with a change of the bag contents.
 * A new rune goes in the bag. A removed rune comes out of the bag first, then out of the drawn runes.
 */
export const applyRuneChange = (bag: BagState, type: RuneType, delta: 1 | -1): BagState => {
    if (delta === 1) return { ...bag, inBag: [...bag.inBag, type] }
    const bagIndex = bag.inBag.lastIndexOf(type)
    if (bagIndex !== -1) return { ...bag, inBag: bag.inBag.filter((_, i) => i !== bagIndex) }
    const drawnIndex = bag.drawn.lastIndexOf(type)
    if (drawnIndex === -1) return bag
    const drawn = bag.drawn.filter((_, i) => i !== drawnIndex)
    return { ...bag, drawn, mode: drawn.length > 0 ? bag.mode : null }
}

/** True when the live bag holds exactly the runes of the bag contents. */
export const isBagConsistent = (bag: BagState, runes: Rune[]): boolean => {
    const all = [...bag.inBag, ...bag.drawn]
    return (
        runeOrder.every(
            (type) => all.filter((rune) => rune === type).length === countOf(runes, type)
        ) && all.length === runes.reduce((sum, rune) => sum + rune.count, 0)
    )
}
