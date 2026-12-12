import type { RuneType } from '../enums'
import type { BagState } from '../types'
import { takeOut } from './bag'

/** The hero card of a hero: ready, or flipped to its exhausted side. */
export type HeroCard = { exhausted: boolean }

/**
 * A forced exhaust: an effect flips the hero card, and no rune returns to the bag (R p.19).
 * A card already exhausted stays as it is.
 */
export const exhaustHeroCard = <T extends HeroCard>(hero: T): T =>
    hero.exhausted ? hero : { ...hero, exhausted: true }

/** A refresh effect flips an exhausted hero card back (R p.19). */
export const refreshHeroCard = <T extends HeroCard>(hero: T): T =>
    hero.exhausted ? { ...hero, exhausted: false } : hero

/**
 * A voluntary exhaust, in a combat or a test: the player flips the hero card and the last runes
 * drawn (`runes`) return from the table to the bag (R p.19). Null when the card is already
 * exhausted, or when there is no rune to return.
 */
export const voluntaryExhaust = <T extends HeroCard & { bag: BagState }>(
    hero: T,
    runes: RuneType[]
): { hero: T; returned: RuneType[] } | null => {
    if (hero.exhausted || runes.length === 0) return null
    const drawn = takeOut(hero.bag.drawn, runes)
    if (!drawn) return null
    const bag: BagState = {
        inBag: [...hero.bag.inBag, ...runes],
        drawn,
        mode: drawn.length > 0 ? hero.bag.mode : null
    }
    return { hero: { ...hero, bag, exhausted: true }, returned: [...runes] }
}
