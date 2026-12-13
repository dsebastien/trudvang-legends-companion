import { describe, expect, it } from 'vitest'
import { describeValues, VARIES_TEXT } from './feat-values'

describe('describeValues', () => {
    it('says nothing for a card with no numbers', () => {
        expect(describeValues(undefined)).toBeNull()
        expect(describeValues({})).toBeNull()
    })

    it('lists the damage, the block, the damage to the attacker and Fast', () => {
        expect(describeValues({ damage: 4, fast: true })).toBe('Fast · 4 damage')
        expect(describeValues({ block: 3 })).toBe('Block 3')
        expect(describeValues({ block: 2, thorns: 3 })).toBe('Block 2 · 3 damage to the attacker')
    })

    it('shows the unit of a damage that is not flat', () => {
        expect(describeValues({ damage: 2, per: 'health lost', varies: true })).toBe(
            `2 damage per health lost · ${VARIES_TEXT}`
        )
        expect(describeValues({ damage: 2, times: 3, varies: true })).toBe(
            `2 damage, 3 times · ${VARIES_TEXT}`
        )
        expect(describeValues({ damage: 3, per: 'Attack' })).toBe('3 damage per Attack')
    })

    it('shows "Varies, see the card" for the rest of a card with a choice or a condition', () => {
        expect(describeValues({ varies: true })).toBe(VARIES_TEXT)
        expect(VARIES_TEXT).toBe('Varies, see the card')
        expect(describeValues({ damage: 4, varies: true })).toBe(`4 damage · ${VARIES_TEXT}`)
    })
})
