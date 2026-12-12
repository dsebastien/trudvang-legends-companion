import { RuneType } from '../enums'
import { runeOrder } from '../k'
import type { LuckStats, RuneTally } from '../types'

export const emptyTally = (): RuneTally => ({
    [RuneType.Wild]: 0,
    [RuneType.Earth]: 0,
    [RuneType.Fire]: 0,
    [RuneType.Water]: 0,
    [RuneType.Wind]: 0,
    [RuneType.Dark]: 0
})

export const emptyLuck = (): LuckStats => ({ drawn: emptyTally(), expected: emptyTally() })

/**
 * Adds one draw to the stats. The expected count of a type is the number of runes drawn
 * times the share of that type in the bag just before the draw.
 */
export const addDraw = (luck: LuckStats, before: RuneType[], drawn: RuneType[]): LuckStats => {
    if (drawn.length === 0 || before.length === 0) return luck
    const next: LuckStats = { drawn: { ...luck.drawn }, expected: { ...luck.expected } }
    for (const type of runeOrder) {
        const inBag = before.filter((rune) => rune === type).length
        next.expected[type] += (drawn.length * inBag) / before.length
        next.drawn[type] += drawn.filter((rune) => rune === type).length
    }
    return next
}

export const sumLuck = (all: LuckStats[]): LuckStats =>
    all.reduce<LuckStats>((sum, luck) => {
        const next = { drawn: { ...sum.drawn }, expected: { ...sum.expected } }
        for (const type of runeOrder) {
            next.drawn[type] += luck.drawn[type]
            next.expected[type] += luck.expected[type]
        }
        return next
    }, emptyLuck())

export const totalDrawn = (luck: LuckStats): number =>
    runeOrder.reduce((sum, type) => sum + luck.drawn[type], 0)

export type LuckRow = { type: RuneType; drawn: number; expected: number; difference: number }

export const luckRows = (luck: LuckStats): LuckRow[] =>
    runeOrder.map((type) => ({
        type,
        drawn: luck.drawn[type],
        expected: luck.expected[type],
        difference: luck.drawn[type] - luck.expected[type]
    }))

export const formatDifference = (value: number): string => {
    const rounded = Math.round(value * 10) / 10
    if (rounded === 0) return '0'
    return rounded > 0 ? `+${rounded.toFixed(1)}` : `−${Math.abs(rounded).toFixed(1)}`
}
