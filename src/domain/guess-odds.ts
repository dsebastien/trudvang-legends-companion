import type { AttackDeck } from '../types'
import type { RuneType } from '../enums'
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
 * The chance of each rune type for a draw of 1 rune from the bag as it is now (the runes on the
 * table are out of it). Exact: the share of the bag. A type with no rune in the bag is left out,
 * and so is everything for an empty bag. A Wild rune is its own entry.
 */
export const runeGuessOdds = (inBag: readonly RuneType[]): RuneGuessOdds[] =>
    inBag.length === 0
        ? []
        : runeOrder
              .map((type) => ({ type, count: inBag.filter((rune) => rune === type).length }))
              .filter((item) => item.count > 0)
              .map(({ type, count }) => ({
                  type,
                  label: type,
                  count,
                  chance: count / inBag.length
              }))

// A no-break space keeps each entry whole when the line wraps on a narrow card.
const line = (odds: readonly GuessOdds[]): string | null =>
    odds.length === 0
        ? null
        : `Guess odds: ${odds.map((item) => `${item.label}\u00a0${formatPercent(item.chance)}`).join(' · ')}`

/** "Guess odds: Fire 33% · Water 20%": the chances of the rune types, or null with no rune. */
export const runeGuessLine = (inBag: readonly RuneType[]): string | null =>
    line(runeGuessOdds(inBag))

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
