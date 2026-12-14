import { RuneType } from '../enums'
import type { BagState, HeroTest, TestType } from '../types'
import { returnAll, takeOut, TEST_SIZE } from './bag'
import { voluntaryExhaust, type HeroCard } from './hero-card'
import { atLeastChance } from './odds'

/** The rune of each test type (R p.21). */
export const TEST_RUNE: Record<TestType, RuneType> = {
    Charisma: RuneType.Wind,
    Agility: RuneType.Earth,
    Intelligence: RuneType.Water,
    Strength: RuneType.Fire
}

export const TEST_TYPES = Object.keys(TEST_RUNE) as TestType[]

export const MIN_DIFFICULTY = 1
/** A test draws 7 runes: a higher difficulty can never succeed. */
export const MAX_DIFFICULTY = TEST_SIZE

export const isTestType = (value: unknown): value is TestType =>
    typeof value === 'string' && (TEST_TYPES as string[]).includes(value)

/** True for a test the app can run: a known test type and a whole difficulty from 1 to 7. */
export const isValidTest = (value: unknown): value is HeroTest => {
    if (typeof value !== 'object' || value === null) return false
    const { type, difficulty } = value as Partial<Record<keyof HeroTest, unknown>>
    return (
        isTestType(type) &&
        typeof difficulty === 'number' &&
        Number.isSafeInteger(difficulty) &&
        difficulty >= MIN_DIFFICULTY &&
        difficulty <= MAX_DIFFICULTY
    )
}

/** A success: a rune of the test type, or a Wild rune. A Dark rune never counts (R p.21). */
export const isSuccess = (type: TestType, rune: RuneType): boolean =>
    rune === TEST_RUNE[type] || rune === RuneType.Wild

export const countSuccesses = (type: TestType, runes: RuneType[]): number =>
    runes.filter((rune) => isSuccess(type, rune)).length

/** The test succeeds when the successes reach the difficulty (R p.21). */
export const testResult = (
    test: HeroTest,
    runes: RuneType[]
): { successes: number; success: boolean } => {
    const successes = countSuccesses(test.type, runes)
    return { successes, success: successes >= test.difficulty }
}

/** A test draws 7 runes, or every rune when the bag holds fewer. */
export const testDrawSize = (runesInBag: number): number =>
    Math.max(0, Math.min(TEST_SIZE, runesInBag))

/**
 * The exact chance that a test succeeds when the hero draws from `runes`: hypergeometric over
 * the draw, without replacement. Successes are the runes of the type and the Wild runes.
 */
export const successChance = (runes: RuneType[], type: TestType, difficulty: number): number =>
    atLeastChance(runes.length, countSuccesses(type, runes), testDrawSize(runes.length), difficulty)

/**
 * The draw of a test: the runes on the table go back in the bag first, then `runes` (drawn at
 * random outside, from every rune of the bag) come out. The hero draws every rune left when the
 * bag holds fewer than 7 (R p.21): from an empty bag, the draw is a draw of 0 runes, and the
 * hero has drawn with 0 successes. Null when the draw is not the size of a test draw, or holds a
 * rune that is not in the bag.
 */
export const drawForTest = (
    bag: BagState,
    runes: RuneType[]
): { bag: BagState; returned: RuneType[] } | null => {
    const back = returnAll(bag)
    if (runes.length !== testDrawSize(back.bag.inBag.length)) return null
    const inBag = takeOut(back.bag.inBag, runes)
    if (!inBag) return null
    // No rune on the table, no mode: the bag keeps one rule everywhere, and a hero who drew 0
    // runes is known by the test he holds (hero.test), not by the mode of the bag.
    const mode = runes.length > 0 ? 'test' : null
    return { bag: { inBag, drawn: [...runes], mode }, returned: back.returned }
}

/**
 * "Exhaust and draw again": the hero card flips, the runes drawn return to the bag (R p.19),
 * and `runes` come out as the new draw. Null when the card is already exhausted, when no rune is
 * on the table, or when `runes` is not a test draw from the bag after the return.
 */
export const redrawForTest = <T extends HeroCard & { bag: BagState }>(
    hero: T,
    runes: RuneType[]
): { hero: T; returned: RuneType[] } | null => {
    const exhausted = voluntaryExhaust(hero, hero.bag.drawn)
    if (!exhausted) return null
    const drawn = drawForTest(exhausted.hero.bag, runes)
    if (!drawn) return null
    return { hero: { ...exhausted.hero, bag: drawn.bag }, returned: exhausted.returned }
}

/** The end of a test: every rune goes back in the bag. */
export const endTest = (bag: BagState): { bag: BagState; returned: RuneType[] } => returnAll(bag)
