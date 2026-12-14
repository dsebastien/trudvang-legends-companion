import { describe, expect, it } from 'vitest'
import {
    ATTACK_CARDS,
    attackOdds,
    cardsLeft,
    drawAttackCard,
    fullAttackDeck,
    isFullAttackDeck,
    nextCardOdds,
    revealAttackCard,
    shuffleAttackDeck
} from './attack-deck'

const reveal = (kinds: Parameters<typeof revealAttackCard>[1][]) =>
    kinds.reduce(revealAttackCard, fullAttackDeck())

describe('the enemy attack deck', () => {
    it('holds the 12 cards of the rulebook', () => {
        const left = cardsLeft(fullAttackDeck())
        expect(Object.values(left).reduce((sum, count) => sum + count, 0)).toBe(12)
        expect(ATTACK_CARDS).toHaveLength(9)
        expect(left.zeroAbility1).toBe(2)
        expect(left.plus3).toBe(1)
    })

    it('starts full, in record mode', () => {
        const deck = fullAttackDeck()
        expect(deck.mode).toBe('record')
        expect(isFullAttackDeck(deck)).toBe(true)
    })

    it('records a card: 11 cards left and 1 card revealed', () => {
        const deck = reveal(['zeroAbility1'])
        expect(cardsLeft(deck).zeroAbility1).toBe(1)
        expect(deck.revealed).toEqual(['zeroAbility1'])
        expect(deck.reshuffledBy).toBeNull()
        expect(isFullAttackDeck(deck)).toBe(false)
    })

    it('refuses a kind with no card left', () => {
        const once = reveal(['plus2'])
        expect(revealAttackCard(once, 'plus2')).toBe(once)
    })

    it.each(['plus3', 'miss'] as const)('reshuffles after %s and remembers the card', (kind) => {
        const deck = revealAttackCard(reveal(['plus1', 'minus1Ability1']), kind)
        expect(isFullAttackDeck(deck)).toBe(true)
        expect(deck.revealed).toEqual([])
        expect(deck.reshuffledBy).toBe(kind)
    })

    it('clears the reshuffle note on the next card', () => {
        const deck = revealAttackCard(reveal(['miss']), 'plus1')
        expect(deck.reshuffledBy).toBeNull()
    })

    it('shuffles back to a full deck and keeps the mode', () => {
        const deck = shuffleAttackDeck({ ...reveal(['plus1']), mode: 'draw' })
        expect(isFullAttackDeck(deck)).toBe(true)
        expect(deck.mode).toBe('draw')
        expect(deck.reshuffledBy).toBeNull()
    })

    it('never runs dry: the 2 reshuffle cards stay until one is revealed', () => {
        const deck = reveal([
            'minus2Ability2',
            'minus1Ability1',
            'minus1Ability2',
            'zeroAbility1',
            'zeroAbility1',
            'zero',
            'zero',
            'plus1',
            'plus1',
            'plus2'
        ])
        expect(deck.revealed).toHaveLength(10)
        expect(attackOdds(deck).total).toBe(2)
    })

    describe('draws', () => {
        it('picks the card at the random position among the cards left', () => {
            const deck = fullAttackDeck()
            expect(drawAttackCard(deck, () => 0)).toBe('minus2Ability2')
            expect(drawAttackCard(deck, () => 0.9999)).toBe('miss')
        })

        it('never picks a kind with no card left', () => {
            const deck = reveal(['minus2Ability2'])
            expect(drawAttackCard(deck, () => 0)).toBe('minus1Ability1')
        })
    })

    describe('odds', () => {
        it('are exact on a full deck', () => {
            const odds = attackOdds(fullAttackDeck())
            expect(odds.total).toBe(12)
            expect(odds.ability1).toBe(3)
            expect(odds.ability2).toBe(2)
            expect(odds.reshuffle).toBe(2)
            expect(odds.miss).toBe(1)
            expect(odds.modifiers).toEqual([
                { modifier: -2, count: 1 },
                { modifier: -1, count: 2 },
                { modifier: 0, count: 4 },
                { modifier: 1, count: 2 },
                { modifier: 2, count: 1 },
                { modifier: 3, count: 1 }
            ])
            // (-2 -2 +0 +2 +2 +3) / 11 = 3 / 11
            expect(odds.expected).toBeCloseTo(3 / 11, 10)
        })

        it('follow the cards left, without replacement', () => {
            const odds = attackOdds(reveal(['zeroAbility1', 'zeroAbility1']))
            expect(odds.total).toBe(10)
            expect(odds.ability1).toBe(1)
            expect(odds.modifiers.find((item) => item.modifier === 0)?.count).toBe(2)
        })

        it('leave the Miss out of the expected modifier', () => {
            const odds = attackOdds(
                reveal([
                    'minus2Ability2',
                    'minus1Ability1',
                    'minus1Ability2',
                    'zeroAbility1',
                    'zeroAbility1',
                    'zero',
                    'zero',
                    'plus1',
                    'plus1',
                    'plus2'
                ])
            )
            // plus3 and miss left: the average of the modifiers is +3
            expect(odds.expected).toBe(3)
        })
    })

    describe('odds of the next card for the attack form', () => {
        const both = { ability1: 'Poison', ability2: 'Howl' }
        const line = (...args: Parameters<typeof nextCardOdds>) =>
            `Next card: ${nextCardOdds(...args).join(' · ')}`

        it('gives the expected modifier, the Miss and both abilities on a full deck', () => {
            // 3/11 = +0.27, Miss 1/12, Ability 1 3/12, Ability 2 2/12
            expect(line(fullAttackDeck(), both)).toBe(
                'Next card: Miss 8% · on a hit, expected +0.3 · Ability 1 25% · Ability 2 17%'
            )
        })

        it('follows the cards left', () => {
            const deck = reveal(['minus2Ability2', 'minus1Ability1', 'minus1Ability2', 'zero'])
            // 8 left: 0 0 +1 +1 +2 +3 = 7/7 = +1, Miss 1/8, Ability 1 2/8, Ability 2 0/8
            expect(line(deck, both)).toBe(
                'Next card: Miss 13% · on a hit, expected +1.0 · Ability 1 25% · Ability 2 0%'
            )
        })

        it('writes a negative expected modifier with a minus sign', () => {
            const deck = reveal(['zero', 'zero', 'zeroAbility1', 'zeroAbility1', 'plus1', 'plus1'])
            // 6 left: -2 -1 -1 +2 +3 = 1/5 = +0.2
            expect(line(deck, both)).toMatch(/^Next card: Miss 17% · on a hit, expected \+0\.2 /)
            const low = reveal(['plus1', 'plus1', 'plus2', 'zero', 'zero'])
            // 7 left: -2 -1 -1 0 0 +3 = -1/6 = -0.2
            expect(line(low, both)).toMatch(/^Next card: Miss 14% · on a hit, expected −0\.2 /)
        })

        it('shows only the abilities the enemy kind has', () => {
            const deck = fullAttackDeck()
            expect(line(deck, { ability1: 'Poison', ability2: '' })).toBe(
                'Next card: Miss 8% · on a hit, expected +0.3 · Ability 1 25%'
            )
            expect(line(deck, { ability1: '', ability2: 'Howl' })).toBe(
                'Next card: Miss 8% · on a hit, expected +0.3 · Ability 2 17%'
            )
            expect(line(deck, { ability1: '', ability2: '' })).toBe(
                'Next card: Miss 8% · on a hit, expected +0.3'
            )
        })

        it('is the same in both deck modes', () => {
            expect(line(fullAttackDeck('draw'), both)).toBe(line(fullAttackDeck('record'), both))
        })
    })
})
