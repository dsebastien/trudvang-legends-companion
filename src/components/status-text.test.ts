import { describe, expect, it } from 'vitest'
import { statusEffectLines, statusText } from './status-text'

const totals = (health: number, chronicle: number, attack = 0, defense = 0) => ({
    health,
    chronicle,
    attack,
    defense
})

describe('the words of the status effects at resolution', () => {
    it('words each token side as the rulebook does', () => {
        expect(statusText({ aspect: 'health', side: 'negative' })).toBe('Lose 1 health')
        expect(statusText({ aspect: 'chronicle', amount: 2 })).toBe('Gain 2 Chronicle points')
        expect(statusText({ aspect: 'attack', side: 'negative' })).toBe('Deal −1 attack')
        expect(statusText({ aspect: 'defense', side: 'positive' })).toBe('Gain 1 defense')
    })

    it('says what moved when it is all that triggered', () => {
        expect(statusEffectLines(totals(-3, 0), { health: -3, chronicle: 0 })).toEqual([
            'Lose 3 health'
        ])
    })

    it('says what moved when a limit stopped part of it: 1 health left, 3 to lose', () => {
        expect(statusEffectLines(totals(-3, 0), { health: -1, chronicle: 0 })).toEqual([
            'Lose 1 health (lose 3 health triggered, stopped at the limit)'
        ])
    })

    it('says that nothing moved: a defeated hero gains no health, Chronicle points stop at 12', () => {
        expect(statusEffectLines(totals(1, 2), { health: 0, chronicle: 0 })).toEqual([
            'Gain 1 health triggered: no change on the track',
            'Gain 2 Chronicle points triggered: no change on the track'
        ])
    })

    it('says when the hero has no health track', () => {
        expect(statusEffectLines(totals(-2, 1), { health: null, chronicle: 1 })).toEqual([
            'Lose 2 health triggered: no health track, the max health is not set',
            'Gain 1 Chronicle point'
        ])
    })

    it('gives the sums only for a combat saved before the moves', () => {
        expect(statusEffectLines(totals(-2, 0, 1, -1), undefined)).toEqual([
            'Lose 2 health',
            'Each Attack deals +1, for the rest of the combat',
            'Each Block gets −1 defense, for the rest of the combat'
        ])
    })
})
