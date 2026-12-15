import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { ATTACK_CARDS, fullAttackDeck, revealAttackCard } from './attack-deck'
import { attackGuessLine, attackGuessOdds, runeGuessLine, runeGuessOdds } from './guess-odds'

const { Dark, Earth, Fire, Water, Wild, Wind } = RuneType

describe('rune guess odds', () => {
    it('gives the share of each rune type left in the bag, none for a type with no rune', () => {
        const odds = runeGuessOdds([Fire, Fire, Fire, Water, Wild])
        expect(odds.map((item) => [item.type, item.count])).toEqual([
            [Wild, 1],
            [Fire, 3],
            [Water, 1]
        ])
        expect(odds.map((item) => item.chance)).toEqual([0.2, 0.6, 0.2])
    })

    it('counts the Wild rune as its own entry', () => {
        expect(runeGuessOdds([Wild, Earth]).map((item) => item.type)).toEqual([Wild, Earth])
    })

    it('shows no line for an empty bag', () => {
        expect(runeGuessOdds([])).toEqual([])
        expect(runeGuessLine([])).toBeNull()
    })

    it('writes one compact line, rounded to whole percents', () => {
        const bag = [Fire, Fire, Fire, Water, Water, Earth, Earth, Earth, Wind, Wild, Dark, Dark]
        expect(runeGuessLine(bag)).toBe(
            'Guess odds: Wild\u00a08% · Earth\u00a025% · Fire\u00a025% · Water\u00a017% · Wind\u00a08% · Dark\u00a017%'
        )
    })
})

describe('attack guess odds', () => {
    it('gives the chance of each modifier of the next card from a full deck', () => {
        const odds = attackGuessOdds(fullAttackDeck('draw'))
        expect(odds.map((item) => [item.label, item.count])).toEqual([
            ['−2', 1],
            ['−1', 2],
            ['+0', 4],
            ['+1', 2],
            ['+2', 1],
            ['+3', 1],
            ['Miss', 1]
        ])
        expect(odds.reduce((sum, item) => sum + item.chance, 0)).toBeCloseTo(1)
    })

    it('follows the cards revealed, the same in both deck modes', () => {
        for (const mode of ['record', 'draw'] as const) {
            const deck = revealAttackCard(
                revealAttackCard(fullAttackDeck(mode), 'minus2Ability2'),
                'zero'
            )
            const odds = attackGuessOdds(deck)
            expect(odds.find((item) => item.label === '−2')).toBeUndefined()
            expect(odds.find((item) => item.label === '+0')?.count).toBe(3)
            expect(attackGuessLine(deck)).toBe(
                'Guess odds: −1\u00a020% · +0\u00a030% · +1\u00a020% · +2\u00a010% · +3\u00a010% · Miss\u00a010%'
            )
        }
    })

    it('shows no line when no card is left', () => {
        const revealed = ATTACK_CARDS.flatMap((card) =>
            Array.from({ length: card.copies }, () => card.kind)
        )
        const deck = { ...fullAttackDeck('record'), revealed }
        expect(attackGuessOdds(deck)).toEqual([])
        expect(attackGuessLine(deck)).toBeNull()
    })
})
