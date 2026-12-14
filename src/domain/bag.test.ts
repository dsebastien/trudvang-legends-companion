import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import type { BagState, Rune } from '../types'
import {
    applyRuneChange,
    canFreeDraw,
    freeDraw,
    freeDrawSize,
    freshBag,
    isBagConsistent,
    pickRunes,
    returnAll,
    returnRune,
    runeCounts
} from './bag'

const runes: Rune[] = [
    { type: RuneType.Dark, count: 5 },
    { type: RuneType.Fire, count: 3 },
    { type: RuneType.Water, count: 2 }
]
const first = () => 0

describe('bag', () => {
    it('counts drawn runes by type in the rune order of the app, with no empty type', () => {
        const { Dark, Fire, Wild } = RuneType
        expect(runeCounts([Dark, Fire, Wild, Fire])).toEqual([
            { type: RuneType.Wild, count: 1 },
            { type: RuneType.Fire, count: 2 },
            { type: RuneType.Dark, count: 1 }
        ])
        expect(runeCounts([])).toEqual([])
    })

    it('fills a fresh bag from the bag contents', () => {
        const bag = freshBag(runes)
        expect(bag.inBag).toHaveLength(10)
        expect(bag.drawn).toEqual([])
        expect(isBagConsistent(bag, runes)).toBe(true)
    })

    it('draws any number of runes in a free draw, with no 7-rune limit', () => {
        const bag = freshBag(runes)
        const picked = pickRunes(bag.inBag, 9, first).picked
        const next = freeDraw(bag, picked)
        if (!next) throw new Error('No free draw')
        expect(next.drawn).toEqual(picked)
        expect(next.drawn).toHaveLength(9)
        expect(next.inBag).toHaveLength(1)
        expect(next.mode).toBe('free')
        expect(isBagConsistent(next, runes)).toBe(true)
    })

    it('adds a second free draw to the runes already on the table', () => {
        const once = freeDraw(freshBag(runes), [RuneType.Dark, RuneType.Fire])
        const twice = once && freeDraw(once, [RuneType.Water])
        expect(twice?.drawn).toEqual([RuneType.Dark, RuneType.Fire, RuneType.Water])
        expect(twice?.inBag).toHaveLength(7)
    })

    it('refuses an empty free draw and a rune that is not in the bag', () => {
        const bag = freshBag(runes)
        expect(freeDraw(bag, [])).toBeNull()
        expect(freeDraw(bag, [RuneType.Wild])).toBeNull()
        expect(freeDraw(bag, Array<RuneType>(3).fill(RuneType.Water))).toBeNull()
    })

    it('keeps the number of runes of a free draw within 1 and the runes in the bag', () => {
        const bag = freshBag(runes)
        expect(freeDrawSize(bag, 4)).toBe(4)
        expect(freeDrawSize(bag, 0)).toBe(1)
        expect(freeDrawSize(bag, -3)).toBe(1)
        expect(freeDrawSize(bag, 12)).toBe(10)
        expect(freeDrawSize(bag, 2.6)).toBe(2)
        expect(freeDrawSize(bag, Number.NaN)).toBe(1)
        // An empty bag: 1, and the draw is not possible.
        expect(freeDrawSize({ inBag: [], drawn: [], mode: null }, 3)).toBe(1)
    })

    it('allows a free draw of 1 rune up to every rune of the bag', () => {
        const bag = freshBag(runes)
        expect(canFreeDraw(bag, 0)).toBe(false)
        expect(canFreeDraw(bag, 1)).toBe(true)
        expect(canFreeDraw(bag, 10)).toBe(true)
        expect(canFreeDraw(bag, 11)).toBe(false)
    })

    it('puts one rune or all runes back', () => {
        const bag: BagState = { inBag: [], drawn: [RuneType.Fire, RuneType.Dark], mode: 'draw' }
        const one = returnRune(bag, 0)
        expect(one.returned).toEqual([RuneType.Fire])
        expect(one.bag.drawn).toEqual([RuneType.Dark])
        const all = returnAll(one.bag)
        expect(all.bag.drawn).toEqual([])
        expect(all.bag.mode).toBeNull()
        expect(all.bag.inBag).toEqual([RuneType.Fire, RuneType.Dark])
        expect(returnRune(bag, 5).returned).toEqual([])
    })

    it('keeps the live bag in line with a change of contents', () => {
        const bag: BagState = { inBag: [RuneType.Dark], drawn: [RuneType.Fire], mode: 'draw' }
        expect(applyRuneChange(bag, RuneType.Water, 1).inBag).toEqual([
            RuneType.Dark,
            RuneType.Water
        ])
        expect(applyRuneChange(bag, RuneType.Dark, -1).inBag).toEqual([])
        const fromTable = applyRuneChange(bag, RuneType.Fire, -1)
        expect(fromTable.drawn).toEqual([])
        expect(fromTable.mode).toBeNull()
        expect(applyRuneChange(bag, RuneType.Wild, -1)).toBe(bag)
    })
})
