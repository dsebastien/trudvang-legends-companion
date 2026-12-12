import { describe, expect, it } from 'vitest'
import type { RuneSlot } from '../data/feats'
import { RuneType } from '../enums'
import { choose } from './odds'
import { fillChance, fitsSlot, largestMatching, missChance } from './rune-slots'

const { Dark, Earth, Fire, Water, Wild, Wind } = RuneType

const SHIELD_BASH: RuneSlot[] = [
    [Fire, Water],
    [Fire, Water]
]
const PARRY: RuneSlot[] = [[Wind], [Earth]]
const SACRIFICE: RuneSlot[] = [[Water], [Earth, Water]]

/** Every draw of `size` runes out of the bag, each rune a distinct token, for brute force checks. */
const everyDraw = (bag: RuneType[], size: number): RuneType[][] => {
    const draws: RuneType[][] = []
    const walk = (start: number, picked: RuneType[]) => {
        if (picked.length === size) {
            draws.push(picked)
            return
        }
        for (let index = start; index < bag.length; index++)
            walk(index + 1, [...picked, ...bag.slice(index, index + 1)])
    }
    walk(0, [])
    return draws
}

/** The chance of a test over every draw of 3 tokens, counted one by one. */
const bruteForce = (bag: RuneType[], test: (drawn: RuneType[]) => boolean): number => {
    const size = Math.min(3, bag.length)
    const draws = everyDraw(bag, size)
    expect(draws).toHaveLength(choose(bag.length, size))
    return draws.filter(test).length / draws.length
}

describe('rune slots', () => {
    it('fits a rune to a slot: a Wild rune any slot, a Dark rune none', () => {
        expect(fitsSlot(Fire, [Fire])).toBe(true)
        expect(fitsSlot(Water, [Fire, Water])).toBe(true)
        expect(fitsSlot(Earth, [Fire, Water])).toBe(false)
        expect(fitsSlot(Wild, [Wind])).toBe(true)
        expect(fitsSlot(Dark, [Earth, Fire])).toBe(false)
    })

    it('finds the largest matching, so a dual slot takes the rune that the other slot cannot', () => {
        // Fire on the dual slot would leave Water nowhere: the best placement puts Water there.
        expect(largestMatching([Fire, Water], [[Fire, Water], [Fire]])).toBe(2)
        expect(largestMatching([Water, Water], [[Fire, Water], [Fire]])).toBe(1)
        expect(largestMatching([Dark, Wild, Earth], PARRY)).toBe(2)
        expect(largestMatching([Dark, Dark, Fire], PARRY)).toBe(0)
        expect(largestMatching([], PARRY)).toBe(0)
    })
})

describe('the chance to fill a feat with the next draw', () => {
    it('matches hand-computed cases', () => {
        // 3 Fire or Water runes and 3 Dark runes: 2 of the 3 drawn must fit, (9 + 1) / 20.
        expect(fillChance([Fire, Fire, Water, Dark, Dark, Dark], SHIELD_BASH, 3)).toBeCloseTo(0.5)
        // The Earth rune and 1 of the 2 Wind runes: 5 of the 10 draws.
        expect(fillChance([Wind, Wind, Dark, Dark, Earth], PARRY, 3)).toBeCloseTo(0.5)
        // 1 Water rune only: the dual slot needs an Earth rune, 5 of the 10 draws.
        expect(fillChance([Water, Earth, Earth, Dark, Dark], SACRIFICE, 3)).toBeCloseTo(0.5)
        // A Wild rune stands in for either rune of Parry: any 3 of these 4 fill it.
        expect(fillChance([Wind, Earth, Wild, Dark], PARRY, 3)).toBe(1)
    })

    it('fills only the empty slots, and is 0 when the bag holds too few runes', () => {
        expect(fillChance([Earth, Dark, Dark], [[Earth]], 3)).toBe(1)
        expect(fillChance([Wind], PARRY, 3)).toBe(0)
        expect(fillChance([], PARRY, 3)).toBe(0)
    })

    it('is null when the feat has more empty slots than the runes of one draw', () => {
        expect(fillChance([Wild, Wild, Wild, Wild], [[Fire], [Fire], [Fire], [Fire]], 3)).toBe(null)
    })

    it('agrees with a brute force count over every draw', () => {
        const bags: RuneType[][] = [
            [Fire, Water, Earth, Wind, Dark, Wild, Fire, Water],
            [Earth, Earth, Fire, Wind, Wind, Dark, Dark, Dark, Wild],
            [Water, Water, Dark, Earth]
        ]
        const feats: RuneSlot[][] = [SHIELD_BASH, PARRY, SACRIFICE, [[Fire], [Fire, Wind]]]
        for (const bag of bags)
            for (const slots of feats)
                expect(fillChance(bag, slots, 3)).toBeCloseTo(
                    bruteForce(bag, (drawn) => largestMatching(drawn, slots) === slots.length),
                    10
                )
    })
})

describe('the chance that the next draw fills the Miss track', () => {
    it('counts the runes that the best placement cannot place', () => {
        // 2 free slots on the feats, 3 runes drawn: at least 1 miss on every draw.
        expect(missChance([Fire, Fire, Wind, Earth], PARRY, 3, 1)).toBe(1)
        // 2 misses: Fire, Fire, Earth (no Wind) or Fire, Fire, Wind (no Earth), 2 of the 4 draws.
        expect(missChance([Fire, Fire, Wind, Earth], PARRY, 3, 2)).toBeCloseTo(0.5)
        // A full Miss track takes no more: no chance to fill it.
        expect(missChance([Dark, Dark, Dark], PARRY, 3, 0)).toBe(0)
    })

    it('agrees with a brute force count over every draw', () => {
        const bag = [Fire, Water, Earth, Wind, Dark, Dark, Wild, Fire, Earth]
        const slots: RuneSlot[] = [...SHIELD_BASH, ...PARRY, [Water]]
        for (const free of [1, 2, 3])
            expect(missChance(bag, slots, 3, free)).toBeCloseTo(
                bruteForce(bag, (drawn) => drawn.length - largestMatching(drawn, slots) >= free),
                10
            )
    })
})
