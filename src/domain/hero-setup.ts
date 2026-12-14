import { RuneType } from '../enums'
import { runeOrder } from '../k'
import type { CampaignCharacter, Rune } from '../types'
import { countOf } from './bag'
import { type HeroRunes, MAX_RUNES_OF_A_TYPE, resetStartingRunes } from './bag-contents'
import { emptyRunes } from './campaign'
import { type HeroTracks, isValidMaxHealth, maxHealthOf, setMaxHealth } from './health'

/** The Dark runes the setup of a hero starts with: most hero cards print 5. */
export const SETUP_DARK_RUNES = 5

/** The max health the setup starts with when none is known: the middle of the core heroes (8 to 11). */
export const SETUP_MAX_HEALTH = 10

/** What the setup of a hero reads: its starting runes, and the roster hero and the max health. */
export type SetupHero = Pick<CampaignCharacter, 'runes'> & HeroTracks

/** The values of the setup form: the starting runes and the max health of the hero card. */
export type SetupDraft = { runes: Rune[]; maxHealth: number }

/** The number of runes of a list. */
export const runeTotal = (runes: Rune[]): number => runes.reduce((sum, rune) => sum + rune.count, 0)

/** A short text of the starting runes, such as "5,0,3,2,2,1": it changes when they change. */
export const setupKey = (runes: Rune[]): string =>
    runeOrder.map((type) => countOf(runes, type)).join(',')

/** True for a hero with no starting runes or no max health known: the hero card is not copied yet. */
export const needsSetup = (hero: SetupHero): boolean =>
    runeTotal(hero.runes) === 0 || maxHealthOf(hero) === null

/** The first values of the setup form: what the hero has, else 5 Dark runes and 10 health. */
export const setupDraft = (hero: SetupHero): SetupDraft => ({
    runes:
        runeTotal(hero.runes) > 0
            ? runeOrder.map((type) => ({ type, count: countOf(hero.runes, type) }))
            : emptyRunes().map((rune) => ({
                  ...rune,
                  count: rune.type === RuneType.Dark ? SETUP_DARK_RUNES : 0
              })),
    maxHealth: maxHealthOf(hero) ?? SETUP_MAX_HEALTH
})

const isValidCount = (count: number): boolean =>
    Number.isSafeInteger(count) && count >= 0 && count <= MAX_RUNES_OF_A_TYPE

const sameRunes = (left: Rune[], right: Rune[]): boolean =>
    runeOrder.every((type) => countOf(left, type) === countOf(right, type))

/**
 * Copies the hero card: the starting runes (not gained runes) and the max health. A change of
 * the starting runes puts every rune back in the bag, as "Reset to the default bag" does. The same
 * hero for no rune at all, a count out of range, or a max health that is not from 1 to 12.
 */
export const setUpHero = <T extends HeroRunes & HeroTracks>(
    hero: T,
    runes: Rune[],
    maxHealth: number
): T => {
    if (
        !isValidMaxHealth(maxHealth) ||
        !runes.every((rune) => isValidCount(rune.count)) ||
        runeTotal(runes) === 0
    )
        return hero
    const withRunes = sameRunes(hero.runes, runes) ? hero : resetStartingRunes(hero, runes)
    return setMaxHealth(withRunes, maxHealth)
}
