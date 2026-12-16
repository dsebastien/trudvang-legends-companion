import type { AttackDeck } from '../types'
import { RuneType } from '../enums'
import { runeOrder } from '../k'
import { attackOdds } from './attack-deck'
import { formatPercent } from './odds'

/** One guess of a rune type, or of an attack modifier, with its share of the draw. */
export type GuessOdds = {
    label: string
    count: number
    /** The exact chance, from 0 to 1. */
    chance: number
}

export type RuneGuessOdds = GuessOdds & { type: RuneType }

/**
 * The chance that a draw of 1 rune from the bag as it is now (the runes on the table are out of
 * it) matches each guessed rune type. A drawn Wild rune matches any guessed type (the owner's
 * reading, a house rule as for Gust Strike), so each type counts its own runes plus the Wild runes.
 * The Wild entry counts the Wild runes only. A type with no match is left out, and so is
 * everything for an empty bag.
 */
export const runeGuessOdds = (inBag: readonly RuneType[]): RuneGuessOdds[] => {
    if (inBag.length === 0) return []
    const wild = inBag.filter((rune) => rune === RuneType.Wild).length
    return runeOrder
        .map((type) => {
            const own = inBag.filter((rune) => rune === type).length
            return { type, count: type === RuneType.Wild ? own : own + wild }
        })
        .filter((item) => item.count > 0)
        .map(({ type, count }) => ({ type, label: type, count, chance: count / inBag.length }))
}

// A no-break space keeps each entry whole when the line wraps on a narrow card.
const line = (odds: readonly GuessOdds[]): string | null =>
    odds.length === 0
        ? null
        : `Guess odds: ${odds.map((item) => `${item.label}\u00a0${formatPercent(item.chance)}`).join(' · ')}`

/** Said after the rune odds when the bag holds a Wild rune: the entries then add up to more than 100%. */
export const WILD_MATCH_NOTE = '(a Wild rune matches every type)'

/**
 * "Guess odds: Fire 33% · Water 20%": the chances of the rune types, or null with no rune. With a
 * Wild rune in the bag, the line ends with the Wild note.
 */
export const runeGuessLine = (inBag: readonly RuneType[]): string | null => {
    const text = line(runeGuessOdds(inBag))
    return text !== null && inBag.includes(RuneType.Wild) ? `${text} ${WILD_MATCH_NOTE}` : text
}

/** "−2", "+0", "+3": the modifier of an attack card, as the deck table writes it. */
const modifierLabel = (modifier: number): string =>
    modifier < 0 ? `−${String(-modifier)}` : `+${String(modifier)}`

/**
 * The chance of each modifier of the next Enemy Attack card, from the cards left in the deck as
 * the app tracks it (the same count in both deck modes). The +3 and the Miss show too, as they can
 * come. A modifier with no card left is left out; so is everything for an empty deck.
 */
export const attackGuessOdds = (deck: AttackDeck): GuessOdds[] => {
    const odds = attackOdds(deck)
    if (odds.total === 0) return []
    return [
        ...odds.modifiers
            .filter(({ count }) => count > 0)
            .map(({ modifier, count }) => ({
                label: modifierLabel(modifier),
                count,
                chance: count / odds.total
            })),
        ...(odds.miss > 0
            ? [{ label: 'Miss', count: odds.miss, chance: odds.miss / odds.total }]
            : [])
    ]
}

/** "Guess odds: −1 17% · +0 33%": the chances of the next Enemy Attack card, or null. */
export const attackGuessLine = (deck: AttackDeck): string | null => line(attackGuessOdds(deck))
