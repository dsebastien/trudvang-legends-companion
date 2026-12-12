import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import type { BagState, Rune } from '../types'
import {
    applyRuneChange,
    canDraw,
    canExhaust,
    canTest,
    drawRunes,
    exhaust,
    freshBag,
    isBagConsistent,
    regularDrawSize,
    returnAll,
    returnRune
} from './bag'

const runes: Rune[] = [
    { type: RuneType.Dark, count: 5 },
    { type: RuneType.Fire, count: 3 },
    { type: RuneType.Water, count: 2 }
]
const first = () => 0

describe('bag', () => {
    it('fills a fresh bag from the bag contents', () => {
        const bag = freshBag(runes)
        expect(bag.inBag).toHaveLength(10)
        expect(bag.drawn).toEqual([])
        expect(isBagConsistent(bag, runes)).toBe(true)
    })

    it('draws runes out of the bag', () => {
        const { bag, drawn } = drawRunes(freshBag(runes), 3, 'draw', first)
        expect(drawn).toHaveLength(3)
        expect(bag.drawn).toEqual(drawn)
        expect(bag.inBag).toHaveLength(7)
        expect(bag.mode).toBe('draw')
        expect(isBagConsistent(bag, runes)).toBe(true)
    })

    it('never draws more than seven runes', () => {
        let bag = freshBag(runes)
        for (let i = 0; i < 3; i++) bag = drawRunes(bag, 3, 'draw', first).bag
        expect(bag.drawn).toHaveLength(7)
        expect(regularDrawSize(bag)).toBe(0)
        expect(canDraw(bag, 1)).toBe(false)
    })

    it('draws only what remains when six runes are out', () => {
        const bag: BagState = {
            ...freshBag(runes),
            drawn: Array<RuneType>(6).fill(RuneType.Dark),
            mode: 'draw'
        }
        expect(regularDrawSize(bag)).toBe(1)
    })

    it('allows a test of seven only on a full table', () => {
        const bag = freshBag(runes)
        expect(canTest(bag)).toBe(true)
        const tested = drawRunes(bag, 7, 'test', first).bag
        expect(tested.mode).toBe('test')
        expect(canTest(tested)).toBe(false)
        expect(canDraw(tested, 1)).toBe(false)
        expect(canExhaust(tested)).toBe(false)
        expect(canTest(freshBag([{ type: RuneType.Dark, count: 6 }]))).toBe(false)
    })

    it('exhausts the last three drawn runes', () => {
        const drawn = [RuneType.Fire, RuneType.Dark, RuneType.Water, RuneType.Fire]
        const bag: BagState = { inBag: [], drawn, mode: 'draw' }
        expect(canExhaust(bag)).toBe(true)
        const result = exhaust(bag)
        expect(result.returned).toEqual([RuneType.Dark, RuneType.Water, RuneType.Fire])
        expect(result.bag.drawn).toEqual([RuneType.Fire])
        expect(result.bag.inBag).toHaveLength(3)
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
