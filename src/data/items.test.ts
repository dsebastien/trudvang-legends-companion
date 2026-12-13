import { describe, expect, it } from 'vitest'
import { describeValues } from '../domain/feat-values'
import { CLASS_FEATS } from './feats'
import { STARTING_ITEMS } from './items'

/** The starting items as the owner's photos record them on #30 (2026-12-13). */
const RECORDED = [
    ['Warrior', "Warrior's Weapons", false, ['3 damage']],
    ['Ranger', "Ranger's Traps", false, ['Defeat 1 enemy with 3 health or less']],
    ['Bard', "Bard's Instruments", false, ['Fast', '1 Attack of any 1 hero deals +3 damage']],
    ['Rogue', "Rogue's Tools", true, ['1 Attack becomes Fast']],
    [
        'Dimwalker',
        "Dimwalker's Texts",
        false,
        ['3 damage', 'If the target is a Draugr: gain 1 Chronicle point']
    ],
    ['Vitner Weaver', "Vitner Weaver's Spells", false, ['1 damage, 2 times']]
] as const

describe('starting item catalog', () => {
    it('holds the starting item of each of the 6 core classes, and of no other class', () => {
        expect(Object.keys(STARTING_ITEMS).sort()).toEqual(Object.keys(CLASS_FEATS).sort())
    })

    it.each(RECORDED)('%s: %s, 2 Chronicle points', (heroClass, name, instant, lines) => {
        const item = STARTING_ITEMS[heroClass]
        expect(item?.name).toBe(name)
        expect(item?.cost).toBe(2)
        expect(item?.instant).toBe(instant)
        expect(describeValues(item?.values)).toEqual(lines)
    })
})
