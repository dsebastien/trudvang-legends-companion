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
        ['3 damage', '1 Chronicle point if the target is a Draugr']
    ],
    ['Vitner Weaver', "Vitner Weaver's Spells", false, ['1 damage, 2 times']]
] as const

describe('starting item catalog', () => {
    it('holds the starting item of each class with class feats, and of no other class', () => {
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

describe('starting item of the Demon Hunter (#90, 2026-12-15)', () => {
    it('is free and holds the health loss and the Chronicle points', () => {
        const item = STARTING_ITEMS['Demon Hunter']
        expect(item?.name).toBe("Demon Hunter's Axe")
        expect(item?.cost).toBe(0)
        expect(item?.instant).toBe(false)
        expect(describeValues(item?.values)).toEqual(['Lose 2 health', 'Gain 2 Chronicle points'])
    })
})

describe('starting item of the Sentinel (#90, 2026-12-15)', () => {
    it('costs 2 Chronicle points and discards 1 feat card', () => {
        const item = STARTING_ITEMS['Sentinel']
        expect(item?.name).toBe("Sentinel's Spear")
        expect(item?.cost).toBe(2)
        expect(item?.instant).toBe(false)
        expect(describeValues(item?.values)).toEqual(['Discard a feat'])
    })
})

describe('starting item of the Warlock (#90, 2026-12-15)', () => {
    it('costs 2 Chronicle points for 2 health after a defeat', () => {
        const item = STARTING_ITEMS['Warlock']
        expect(item?.name).toBe("Warlock's Staff")
        expect(item?.cost).toBe(2)
        expect(item?.instant).toBe(false)
        expect(describeValues(item?.values)).toEqual([
            'Defeated an enemy this combat: gain 2 health'
        ])
    })
})

describe('starting item of the Warlord (#90, 2026-12-15)', () => {
    it('costs 2 Chronicle points for 2 damage, plus a guard bonus', () => {
        const item = STARTING_ITEMS['Warlord']
        expect(item?.name).toBe("Warlord's Gear")
        expect(item?.cost).toBe(2)
        expect(item?.instant).toBe(false)
        expect(describeValues(item?.values)).toEqual([
            '2 damage',
            'Refresh or exhaust 1 guard: +2 damage'
        ])
    })
})
