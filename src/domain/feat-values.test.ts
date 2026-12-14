import { describe, expect, it } from 'vitest'
import { damageLine, describeValues } from './feat-values'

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
