import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { cardTypes, discardBonusLines, damageLine, describeValues, typeLabel } from './feat-values'

describe('describeValues', () => {
    it('gives no line for a card without values', () => {
        expect(describeValues(undefined)).toEqual([])
        expect(describeValues({})).toEqual([])
    })

    it('puts the numbers first, then the effect lines', () => {
        expect(describeValues({ damage: 4, fast: true })).toEqual(['Fast · 4 damage'])
        expect(describeValues({ block: 2, thorns: 3 })).toEqual([
            'Block 2 · 3 damage to the attacker'
        ])
        expect(describeValues({ damage: 6, effects: ['1 Chronicle point: +2 damage'] })).toEqual([
            '6 damage',
            '1 Chronicle point: +2 damage'
        ])
    })

    it('shows the unit, the cap and the repeat of the damage', () => {
        expect(describeValues({ damage: 2, per: 'health lost', max: 3 })).toEqual([
            '2 damage per health lost, up to 3'
        ])
        expect(describeValues({ damage: 2, times: 3 })).toEqual(['2 damage, 3 times'])
    })

    it('shows only the lines when the numbers belong to a choice', () => {
        expect(
            describeValues({ damage: 6, fast: true, inChoice: true, effects: ['a', 'Or b'] })
        ).toEqual(['a', 'Or b'])
    })
})

describe('damageLine', () => {
    it('gives the damage of a card with its unit, its cap and its repeat', () => {
        expect(damageLine({ damage: 4, fast: true })).toBe('4 damage')
        expect(damageLine({ damage: 3, per: 'health lost', max: 3 })).toBe(
            '3 damage per health lost, up to 3'
        )
        expect(damageLine({ damage: 2, times: 3, inChoice: true })).toBe('2 damage, 3 times')
    })

    it('gives nothing for a card with no damage', () => {
        expect(damageLine(undefined)).toBeNull()
        expect(damageLine({ block: 2 })).toBeNull()
    })
})

describe('card types', () => {
    const slots = [[RuneType.Fire]] as const

    it('gives one type to a card, and two to a card with an also-type', () => {
        const strike = { name: 'Strike', type: 'Attack', slots } as const
        const flare = { name: 'Flare', type: 'Attack', alsoType: 'Block', slots } as const
        expect(cardTypes(strike)).toEqual(['Attack'])
        expect(typeLabel(strike)).toBe('Attack')
        expect(cardTypes(flare)).toEqual(['Attack', 'Block'])
        expect(typeLabel(flare)).toBe('Attack and Block')
    })
})

describe('describeValues for a card of two types', () => {
    it('puts the damage and the block as alternatives', () => {
        expect(describeValues({ damage: 2, block: 2 }, true)).toEqual(['2 damage or Block 2'])
        expect(describeValues({ damage: 2, block: 2, fast: true }, true)).toEqual([
            'Fast · 2 damage or Block 2'
        ])
        expect(describeValues({ damage: 2, block: 2 })).toEqual(['2 damage · Block 2'])
    })
})

describe('discardBonusLines', () => {
    const card = (effects?: string[]) => (effects ? { values: { effects } } : {})

    it('keeps the discard bonus lines only, in order', () => {
        expect(
            discardBonusLines(
                card(['Gain 2 Chronicle points', 'Discard bonus: gain 1 Chronicle point'])
            )
        ).toEqual(['Discard bonus: gain 1 Chronicle point'])
    })

    it('is empty for a card with no discard bonus, no values, or no catalog card', () => {
        expect(discardBonusLines(card(['Spend 1 Chronicle point to discard a feat']))).toEqual([])
        expect(discardBonusLines(card())).toEqual([])
        expect(discardBonusLines(null)).toEqual([])
    })
})
