import { describe, expect, it } from 'vitest'
import type { StatusToken } from '../types'
import type { HeroTracks } from './health'
import { healthOf } from './health'
import {
    addStatus,
    applyStatusTotals,
    clearStatuses,
    discardedBy,
    isStatusToken,
    removeStatus,
    STATUS_SLOTS,
    statusMoves,
    statusTotals,
    triggeredStatuses
} from './statuses'

const token = (aspect: StatusToken['aspect'], side: StatusToken['side']): StatusToken => ({
    aspect,
    side
})

type Hero = HeroTracks & { statuses: StatusToken[] }

const hero = (changes: Partial<Hero> = {}): Hero => ({
    template: null,
    maxHealth: 9,
    health: null,
    chroniclePoints: 0,
    statuses: [],
    ...changes
})

describe('the status track', () => {
    it('has 3 slots (R p.20)', () => {
        expect(STATUS_SLOTS).toBe(3)
    })

    it('puts a new token in the leftmost slot and pushes the others right (R p.20)', () => {
        const defense = token('defense', 'negative')
        const shield = token('defense', 'positive')
        const attack = token('attack', 'negative')
        expect(addStatus([shield, defense], attack)).toEqual([attack, shield, defense])
    })

    it('discards the token pushed out of the third slot (R p.20 example)', () => {
        const track = [
            token('attack', 'negative'),
            token('defense', 'negative'),
            token('defense', 'positive')
        ]
        const health = token('health', 'positive')
        expect(discardedBy(track)).toEqual(token('defense', 'positive'))
        expect(addStatus(track, health)).toEqual([
            health,
            token('attack', 'negative'),
            token('defense', 'negative')
        ])
        expect(discardedBy(track.slice(0, 2))).toBeNull()
    })

    it('knows the 8 sides of the tokens: 4 aspects, each positive or negative', () => {
        expect(isStatusToken(token('chronicle', 'negative'))).toBe(true)
        expect(isStatusToken({ aspect: 'luck', side: 'positive' })).toBe(false)
        expect(isStatusToken({ aspect: 'health', side: 'blue' })).toBe(false)
        expect(isStatusToken('health')).toBe(false)
        expect(isStatusToken(null)).toBe(false)
    })

    it('removes one token and keeps the order of the others', () => {
        const track = [
            token('health', 'positive'),
            token('attack', 'negative'),
            token('defense', 'positive')
        ]
        expect(removeStatus(track, 1)).toEqual([
            token('health', 'positive'),
            token('defense', 'positive')
        ])
        expect(removeStatus(track, 3)).toBe(track)
    })

    it('clears every token at the end of an adventure (R p.33)', () => {
        const full = hero({ statuses: [token('health', 'negative')] })
        expect(clearStatuses(full).statuses).toEqual([])
        const empty = hero()
        expect(clearStatuses(empty)).toBe(empty)
    })
})

describe('the statuses the Miss track triggers', () => {
    const track = [
        token('health', 'positive'),
        token('attack', 'negative'),
        token('chronicle', 'positive')
    ]

    it('triggers the positive ones with 3 runes or fewer, the permanent Gain 1 Chronicle point included', () => {
        expect(triggeredStatuses(track, 'positive')).toEqual([
            { aspect: 'chronicle', amount: 1, permanent: true },
            { aspect: 'health', amount: 1, permanent: false },
            { aspect: 'chronicle', amount: 1, permanent: false }
        ])
        expect(statusTotals(track, 'positive')).toEqual({
            health: 1,
            chronicle: 2,
            attack: 0,
            defense: 0
        })
    })

    it('triggers nothing with 4 runes', () => {
        expect(triggeredStatuses(track, 'neutral')).toEqual([])
        expect(statusTotals(track, 'neutral')).toEqual({
            health: 0,
            chronicle: 0,
            attack: 0,
            defense: 0
        })
    })

    it('triggers the negative ones with 5 runes, the permanent Lose 2 health included', () => {
        expect(triggeredStatuses(track, 'negative')).toEqual([
            { aspect: 'health', amount: -2, permanent: true },
            { aspect: 'attack', amount: -1, permanent: false }
        ])
        expect(statusTotals(track, 'negative')).toEqual({
            health: -2,
            chronicle: 0,
            attack: -1,
            defense: 0
        })
    })

    it('adds up the attack and defense tokens of the triggered side', () => {
        const fighter = [
            token('attack', 'positive'),
            token('attack', 'positive'),
            token('defense', 'negative')
        ]
        expect(statusTotals(fighter, 'positive')).toMatchObject({ attack: 2, defense: 0 })
        expect(statusTotals(fighter, 'negative')).toMatchObject({ attack: 0, defense: -1 })
        const guarded = [
            token('defense', 'positive'),
            token('health', 'negative'),
            token('health', 'negative')
        ]
        expect(statusTotals(guarded, 'negative')).toEqual({
            health: -4,
            chronicle: 0,
            attack: 0,
            defense: 0
        })
        expect(statusTotals(guarded, 'positive')).toMatchObject({ defense: 1, chronicle: 1 })
    })
})

describe('the health and Chronicle point effects', () => {
    it('moves the markers at once (FAQ p.1)', () => {
        const hurt = hero({ health: 5, chroniclePoints: 3 })
        const after = applyStatusTotals(hurt, { health: -3, chronicle: 2, attack: 1, defense: -1 })
        expect(healthOf(after)).toBe(2)
        expect(after.chroniclePoints).toBe(5)
    })

    it('stops health at the max health and at 0, and Chronicle points at 0 and 12 (R p.12)', () => {
        const full = hero({ health: 8, chroniclePoints: 11 })
        const gained = applyStatusTotals(full, { health: 3, chronicle: 4, attack: 0, defense: 0 })
        expect(healthOf(gained)).toBe(9)
        expect(gained.chroniclePoints).toBe(12)
        const low = hero({ health: 1, chroniclePoints: 0 })
        const lost = applyStatusTotals(low, { health: -5, chronicle: -3, attack: 0, defense: 0 })
        expect(healthOf(lost)).toBe(0)
        expect(lost.chroniclePoints).toBe(0)
    })

    it('gives no health to a defeated hero (R p.33)', () => {
        const defeated = hero({ health: 0 })
        expect(
            healthOf(
                applyStatusTotals(defeated, { health: 1, chronicle: 0, attack: 0, defense: 0 })
            )
        ).toBe(0)
    })

    it('moves no health while the max health is unknown, but still moves Chronicle points', () => {
        const unknown = hero({ maxHealth: null, chroniclePoints: 2 })
        const after = applyStatusTotals(unknown, {
            health: -2,
            chronicle: 1,
            attack: 0,
            defense: 0
        })
        expect(healthOf(after)).toBeNull()
        expect(after.health).toBeNull()
        expect(after.chroniclePoints).toBe(3)
    })

    it('returns the same hero when nothing moves', () => {
        const same = hero({ chroniclePoints: 12 })
        expect(applyStatusTotals(same, { health: 1, chronicle: 1, attack: 2, defense: 0 })).toBe(
            same
        )
    })
})

describe('what the statuses really moved', () => {
    it('is the change of each track, after the limits', () => {
        const hurt = hero({ health: 1, chroniclePoints: 12 })
        const after = applyStatusTotals(hurt, { health: -3, chronicle: 1, attack: 0, defense: 0 })
        expect(statusMoves(hurt, after)).toEqual({ health: -1, chronicle: 0 })
        const full = hero({ chroniclePoints: 3 })
        const gained = applyStatusTotals(full, { health: 1, chronicle: 2, attack: 0, defense: 0 })
        expect(statusMoves(full, gained)).toEqual({ health: 0, chronicle: 2 })
    })

    it('gives no health move while the max health is unknown', () => {
        const unknown = hero({ maxHealth: null })
        const after = applyStatusTotals(unknown, {
            health: -2,
            chronicle: 1,
            attack: 0,
            defense: 0
        })
        expect(statusMoves(unknown, after)).toEqual({ health: null, chronicle: 1 })
    })
})
