import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import { choose, formatPercent, hypergeometric, runeOdds, targetChance } from './odds'

const { Dark, Fire } = RuneType
const bag = [Fire, Fire, Dark, Dark, Dark]

const oddsOf = (type: RuneType, draws: number) => {
    const row = runeOdds(bag, draws).find((item) => item.type === type)
    if (!row) throw new Error(`No odds for ${type}`)
    return row
}

describe('odds', () => {
    it('computes binomial coefficients', () => {
        expect(choose(5, 2)).toBe(10)
        expect(choose(5, 0)).toBe(1)
        expect(choose(3, 4)).toBe(0)
    })

    it('sums the hypergeometric distribution to one', () => {
        const total =
            [0, 1, 2].reduce((sum, hits) => sum + hypergeometric(10, 4, 3, hits), 0) +
            hypergeometric(10, 4, 3, 3)
        expect(total).toBeCloseTo(1)
    })

    it('gives the odds of the next rune', () => {
        expect(oddsOf(Fire, 1).next).toBeCloseTo(0.4)
        expect(oddsOf(Dark, 1).next).toBeCloseTo(0.6)
    })

    it('gives the odds over several draws without replacement', () => {
        // Three draws from five: no fire only when all three dark runes come out, 1 in 10.
        expect(oddsOf(Fire, 3).atLeastOne).toBeCloseTo(0.9)
        // Both fire runes in three draws: C(2,2) * C(3,1) / C(5,3) = 3 / 10.
        expect(oddsOf(Fire, 3).atLeastTwo).toBeCloseTo(0.3)
        expect(oddsOf(Fire, 3).expected).toBeCloseTo(1.2)
        expect(oddsOf(Dark, 3).atLeastOne).toBe(1)
    })

    it('caps the draws at the size of the bag and handles an empty bag', () => {
        expect(oddsOf(Fire, 7).atLeastOne).toBe(1)
        expect(runeOdds([], 3).every((row) => row.next === 0 && row.atLeastOne === 0)).toBe(true)
    })

    it('formats percentages', () => {
        expect(formatPercent(0)).toBe('0%')
        expect(formatPercent(0.004)).toBe('<1%')
        expect(formatPercent(0.425)).toBe('43%')
        expect(formatPercent(0.996)).toBe('>99%')
        expect(formatPercent(1)).toBe('100%')
    })
})

describe('odds with the Wild runes of Morkka', () => {
    it('counts his 2 starting Wild runes in the bag like any other rune', () => {
        const runes = charMap.get(CharacterName.Morkka)?.runes ?? []
        const inBag = runes.flatMap((rune) => Array<RuneType>(rune.count).fill(rune.type))
        expect(inBag).toHaveLength(15)
        const wild = runeOdds(inBag, 3).find((row) => row.type === RuneType.Wild)
        expect(wild?.inBag).toBe(2)
        expect(wild?.next).toBeCloseTo(2 / 15)
        expect(wild?.expected).toBeCloseTo(6 / 15)
        expect(targetChance(inBag, 1, { [RuneType.Wild]: 1 })).toBeCloseTo(2 / 15)
    })
})

describe('target odds', () => {
    const { Earth, Water, Wild } = RuneType

    it('matches the single-type odds for a one-type target', () => {
        expect(targetChance(bag, 3, { [Fire]: 1 })).toBeCloseTo(0.9)
        expect(targetChance(bag, 3, { [Fire]: 2 })).toBeCloseTo(0.3)
    })

    it('needs every type of the target at once', () => {
        // One fire and one dark in two draws from F F D D D: 2 * 3 / C(5,2) = 6 / 10.
        expect(targetChance(bag, 2, { [Fire]: 1, [Dark]: 1 })).toBeCloseTo(0.6)
    })

    it('is certain for an empty target and impossible beyond the bag', () => {
        expect(targetChance(bag, 3, {})).toBe(1)
        expect(targetChance(bag, 3, { [Fire]: 3 })).toBe(0)
        expect(targetChance([], 3, { [Fire]: 1 })).toBe(0)
    })

    it('lets a Wild rune stand in for a missing rune when asked', () => {
        const withWild = [Earth, Wild, Water, Water]
        // One draw: Earth or Wild gives an Earth when Wild counts as any type.
        expect(targetChance(withWild, 1, { [Earth]: 1 })).toBeCloseTo(0.25)
        expect(targetChance(withWild, 1, { [Earth]: 1 }, true)).toBeCloseTo(0.5)
        // A Wild rune that the target asks for cannot also stand in for another type.
        expect(targetChance(withWild, 1, { [Earth]: 1, [Wild]: 1 }, true)).toBe(0)
    })
})
