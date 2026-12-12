import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { addDraw, emptyLuck, formatDifference, luckRows, sumLuck, totalDrawn } from './luck'

const { Dark, Fire } = RuneType

describe('luck', () => {
    it('adds a draw with the expected counts of the bag before the draw', () => {
        const luck = addDraw(emptyLuck(), [Fire, Dark, Dark, Dark], [Fire, Fire])
        expect(luck.drawn[Fire]).toBe(2)
        expect(luck.expected[Fire]).toBeCloseTo(0.5)
        expect(luck.expected[Dark]).toBeCloseTo(1.5)
        expect(totalDrawn(luck)).toBe(2)
    })

    it('ignores an empty draw', () => {
        const luck = emptyLuck()
        expect(addDraw(luck, [Fire], [])).toBe(luck)
    })

    it('sums the luck of several characters and gives the difference per type', () => {
        const one = addDraw(emptyLuck(), [Fire, Dark], [Fire])
        const two = addDraw(emptyLuck(), [Fire, Dark], [Dark])
        const rows = luckRows(sumLuck([one, two]))
        const fire = rows.find((row) => row.type === Fire)
        expect(fire?.drawn).toBe(1)
        expect(fire?.expected).toBeCloseTo(1)
        expect(fire?.difference).toBeCloseTo(0)
    })

    it('formats a difference with its sign', () => {
        expect(formatDifference(1.26)).toBe('+1.3')
        expect(formatDifference(-0.84)).toBe('−0.8')
        expect(formatDifference(0.01)).toBe('0')
    })
})
