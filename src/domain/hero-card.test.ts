import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import type { BagState } from '../types'
import { freshBag, pickRunes } from './bag'
import { exhaustHeroCard, refreshHeroCard, voluntaryExhaust } from './hero-card'
import { drawForTest } from './hero-test'

const { Dark, Fire, Water, Wild } = RuneType

const hero = (bag: BagState, exhausted = false) => ({ bag, exhausted })

describe('hero card', () => {
    it('flips the hero card on a forced exhaust and returns no rune', () => {
        const bag: BagState = { inBag: [Fire], drawn: [Dark, Water], mode: 'draw' }
        const exhausted = exhaustHeroCard(hero(bag))
        expect(exhausted.exhausted).toBe(true)
        expect(exhausted.bag).toBe(bag)
    })

    it('refreshes an exhausted hero card and leaves a ready card as it is', () => {
        const ready = hero({ inBag: [Fire], drawn: [], mode: null })
        const exhausted = exhaustHeroCard(ready)
        expect(refreshHeroCard(exhausted).exhausted).toBe(false)
        expect(refreshHeroCard(ready)).toBe(ready)
        expect(exhaustHeroCard(exhausted)).toBe(exhausted)
    })

    it('returns the last runes drawn to the bag on a voluntary exhaust', () => {
        // Only the runes given return: here 3 of the 4 runes on the table.
        const bag: BagState = { inBag: [Fire], drawn: [Water, Dark, Wild, Dark], mode: 'draw' }
        const result = voluntaryExhaust(hero(bag), [Dark, Wild, Dark])
        expect(result?.hero.exhausted).toBe(true)
        expect(result?.returned).toEqual([Dark, Wild, Dark])
        expect(result?.hero.bag.drawn).toEqual([Water])
        expect([...(result?.hero.bag.inBag ?? [])].sort()).toEqual([Dark, Dark, Fire, Wild].sort())
        expect(result?.hero.bag.mode).toBe('draw')
    })

    it('returns the 7 runes of a test, so the hero can draw 7 again', () => {
        // Ticket #15: "Exhaust and draw again" in a test.
        const runes = freshBag([
            { type: Fire, count: 4 },
            { type: Water, count: 3 },
            { type: Wild, count: 1 },
            { type: Dark, count: 2 }
        ])
        const tested = drawForTest(runes, pickRunes(runes.inBag, 7, () => 0).picked)
        if (!tested) throw new Error('No test draw')
        expect(tested.bag.drawn).toHaveLength(7)
        const result = voluntaryExhaust(hero(tested.bag), tested.bag.drawn)
        if (!result) throw new Error('No exhaust')
        expect(result.hero.exhausted).toBe(true)
        expect(result.hero.bag.drawn).toEqual([])
        expect(result.hero.bag.mode).toBeNull()
        expect(result.hero.bag.inBag).toHaveLength(10)
        expect([...result.hero.bag.inBag].sort()).toEqual([...runes.inBag].sort())
        const again = drawForTest(
            result.hero.bag,
            pickRunes(result.hero.bag.inBag, 7, () => 0.99).picked
        )
        expect(again?.bag.drawn).toHaveLength(7)
        expect(again?.bag.inBag).toHaveLength(3)
    })

    it('empties the table when every drawn rune returns', () => {
        const bag: BagState = { inBag: [], drawn: [Water, Fire], mode: 'test' }
        const result = voluntaryExhaust(hero(bag), [Water, Fire])
        expect(result?.hero.bag).toEqual({ inBag: [Water, Fire], drawn: [], mode: null })
    })

    it('does not exhaust an exhausted hero card, nor with no rune on the table to return', () => {
        const bag: BagState = { inBag: [], drawn: [Water, Fire], mode: 'draw' }
        expect(voluntaryExhaust(hero(bag, true), [Fire])).toBeNull()
        expect(voluntaryExhaust(hero(bag), [])).toBeNull()
        expect(voluntaryExhaust(hero(bag), [Dark])).toBeNull()
    })
})
