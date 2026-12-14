import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import type { BagState } from '../types'
import { freshBag } from './bag'
import {
    countSuccesses,
    drawForTest,
    endTest,
    isSuccess,
    isValidTest,
    redrawForTest,
    successChance,
    TEST_RUNE,
    testDrawSize,
    testResult
} from './hero-test'

const { Dark, Earth, Fire, Water, Wild, Wind } = RuneType

/** Volgr's starting runes: 5 Dark, 1 Water, 3 Earth, 2 Wind, 4 Fire, no Wild. 15 runes. */
const volgr = freshBag([
    { type: Dark, count: 5 },
    { type: Water, count: 1 },
    { type: Earth, count: 3 },
    { type: Wind, count: 2 },
    { type: Fire, count: 4 }
]).inBag

describe('test types', () => {
    it('gives each test type its rune', () => {
        expect(TEST_RUNE).toEqual({
            Charisma: Wind,
            Agility: Earth,
            Intelligence: Water,
            Strength: Fire
        })
    })
})

describe('valid tests', () => {
    it('accepts a known test type with a whole difficulty from 1 to 7', () => {
        expect(isValidTest({ type: 'Strength', difficulty: 1 })).toBe(true)
        expect(isValidTest({ type: 'Charisma', difficulty: 7 })).toBe(true)
        for (const value of [
            { type: 'Luck', difficulty: 2 },
            { type: 'Strength', difficulty: 0 },
            { type: 'Strength', difficulty: 8 },
            { type: 'Strength', difficulty: 1.5 },
            { type: 'Strength' },
            'Strength',
            null
        ])
            expect(isValidTest(value)).toBe(false)
    })
})

describe('successes', () => {
    it('counts the runes of the test type and the Wild runes, never the Dark runes', () => {
        const drawn = [Fire, Wild, Dark, Fire, Water, Earth, Wild]
        expect(countSuccesses('Strength', drawn)).toBe(4)
        expect(countSuccesses('Agility', drawn)).toBe(3)
        expect(countSuccesses('Charisma', drawn)).toBe(2)
        expect(countSuccesses('Charisma', [Dark, Dark, Dark])).toBe(0)
        expect(isSuccess('Intelligence', Wild)).toBe(true)
        expect(isSuccess('Intelligence', Dark)).toBe(false)
    })

    it('succeeds when the successes reach the difficulty', () => {
        // Volgr's Strength 3 test of the rulebook example: 3 runes that are Fire or Wild.
        expect(testResult({ type: 'Strength', difficulty: 3 }, [Fire, Wild, Fire, Dark])).toEqual({
            successes: 3,
            success: true
        })
        expect(testResult({ type: 'Strength', difficulty: 3 }, [Fire, Wild, Dark, Dark])).toEqual({
            successes: 2,
            success: false
        })
    })
})

describe('chance of success', () => {
    it('draws 7 runes, or every rune when the bag holds fewer', () => {
        expect(testDrawSize(15)).toBe(7)
        expect(testDrawSize(7)).toBe(7)
        expect(testDrawSize(5)).toBe(5)
        expect(testDrawSize(0)).toBe(0)
    })

    it('gives the exact chance of Volgr in a Strength 3 test', () => {
        // 4 Fire runes of 15, 7 drawn. C(15,7) = 6435 draws.
        // 3 Fire: C(4,3) x C(11,4) = 4 x 330 = 1320. 4 Fire: C(4,4) x C(11,3) = 165.
        // (1320 + 165) / 6435 = 1485 / 6435 = 3 / 13.
        expect(successChance(volgr, 'Strength', 3)).toBeCloseTo(3 / 13, 12)
        // At least 1 Fire: 1 - C(11,7) / C(15,7) = 1 - 330 / 6435 = 6105 / 6435.
        expect(successChance(volgr, 'Strength', 1)).toBeCloseTo(6105 / 6435, 12)
        // Volgr has only 1 Water rune: Intelligence 2 cannot succeed.
        expect(successChance(volgr, 'Intelligence', 2)).toBe(0)
    })

    it('counts the Wild runes as successes', () => {
        // 2 Fire, 1 Wild, 4 Dark, 3 Water: 3 successes in 10, 7 drawn. C(10,7) = 120 draws.
        // 0 successes: C(7,7) = 1. 1 success: C(3,1) x C(7,6) = 21. At least 2: 98 / 120.
        const bag = [Fire, Fire, Wild, Dark, Dark, Dark, Dark, Water, Water, Water]
        expect(successChance(bag, 'Strength', 2)).toBeCloseTo(98 / 120, 12)
        // Charisma: only the Wild rune counts. At least 1: 1 - C(9,7) / C(10,7) = 1 - 36 / 120.
        expect(successChance(bag, 'Charisma', 1)).toBeCloseTo(84 / 120, 12)
    })

    it('never counts a Dark rune, and draws every rune of a small bag', () => {
        // 5 Dark and 1 Wild: the hero draws all 6, so exactly 1 success.
        const bag = [Dark, Dark, Dark, Dark, Dark, Wild]
        expect(successChance(bag, 'Charisma', 1)).toBe(1)
        expect(successChance(bag, 'Charisma', 2)).toBe(0)
        expect(successChance([], 'Charisma', 1)).toBe(0)
    })
})

describe('test draws', () => {
    const fresh = (): BagState => ({ inBag: [...volgr], drawn: [], mode: null })

    it('draws the runes it receives and puts the runes of a free draw back in the bag first', () => {
        const bag: BagState = { inBag: volgr.slice(3), drawn: volgr.slice(0, 3), mode: 'draw' }
        const runes = [Fire, Fire, Wind, Dark, Dark, Water, Earth]
        const result = drawForTest(bag, runes)
        if (!result) throw new Error('No draw')
        expect(result.returned).toEqual(volgr.slice(0, 3))
        expect(result.bag.drawn).toEqual(runes)
        expect(result.bag.mode).toBe('test')
        expect(result.bag.inBag).toHaveLength(8)
    })

    it('refuses a draw of the wrong size or of runes that are not in the bag', () => {
        expect(drawForTest(fresh(), [Fire, Fire, Fire])).toBeNull()
        expect(drawForTest(fresh(), [Wild, Fire, Fire, Fire, Fire, Dark, Dark])).toBeNull()
        // A bag with runes: a draw of 0 runes is not a test draw.
        expect(drawForTest(fresh(), [])).toBeNull()
        // A bag of 2 runes: the hero draws both.
        const small = drawForTest({ inBag: [Fire, Dark], drawn: [], mode: null }, [Dark, Fire])
        expect(small?.bag.drawn).toEqual([Dark, Fire])
    })

    it('draws 0 runes from an empty bag: the hero has drawn, with 0 successes (R p.21)', () => {
        const result = drawForTest({ inBag: [], drawn: [], mode: null }, [])
        expect(result).toEqual({ bag: { inBag: [], drawn: [], mode: 'test' }, returned: [] })
        expect(testResult({ type: 'Strength', difficulty: 1 }, []).success).toBe(false)
        // Runes from an empty bag: refused.
        expect(drawForTest({ inBag: [], drawn: [], mode: null }, [Fire])).toBeNull()
    })

    it('exhausts the hero card, returns the 7 runes and draws 7 again', () => {
        const first = drawForTest(fresh(), [Fire, Fire, Wind, Dark, Dark, Water, Earth])
        if (!first) throw new Error('No draw')
        const again = [Dark, Dark, Dark, Dark, Dark, Fire, Earth]
        const result = redrawForTest({ bag: first.bag, exhausted: false }, again)
        if (!result) throw new Error('No redraw')
        expect(result.hero.exhausted).toBe(true)
        expect(result.returned).toEqual([Fire, Fire, Wind, Dark, Dark, Water, Earth])
        expect(result.hero.bag.drawn).toEqual(again)
        expect(result.hero.bag.inBag).toHaveLength(8)
        expect(result.hero.bag.mode).toBe('test')
        // Once only: the card is exhausted now.
        expect(redrawForTest(result.hero, again)).toBeNull()
    })

    it('refuses a redraw with runes that are not in the bag after the return', () => {
        const first = drawForTest(fresh(), [Fire, Fire, Wind, Dark, Dark, Water, Earth])
        if (!first) throw new Error('No draw')
        expect(
            redrawForTest({ bag: first.bag, exhausted: false }, [Wild, Fire, Fire, Fire, Dark])
        ).toBeNull()
        expect(redrawForTest({ bag: fresh(), exhausted: false }, [Fire])).toBeNull()
    })

    it('puts every rune back in the bag at the end of the test', () => {
        const first = drawForTest(fresh(), [Fire, Fire, Wind, Dark, Dark, Water, Earth])
        if (!first) throw new Error('No draw')
        const result = endTest(first.bag)
        expect(result.bag.drawn).toEqual([])
        expect(result.bag.mode).toBeNull()
        expect([...result.bag.inBag].sort()).toEqual([...volgr].sort())
        expect(result.returned).toHaveLength(7)
    })
})
