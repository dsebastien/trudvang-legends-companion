import { HERO_MAX_HEALTH } from '../data/health'
import type { CharacterName } from '../enums'
import type { CampaignCharacter } from '../types'

/** The health and Chronicle points of a hero, and the roster character for the max health. */
export type HeroTracks = Pick<
    CampaignCharacter,
    'template' | 'maxHealth' | 'health' | 'chroniclePoints'
>

/** A catalog of max health values by roster character. */
export type MaxHealthCatalog = Partial<Record<CharacterName, number>>

/** The top space of the Health and Chronicles track of the hero dashboard (R p.7). */
export const HEALTH_TRACK_TOP = 12

/** The most Chronicle points a hero can have (R p.12). */
export const MAX_CHRONICLE_POINTS = 12

/** The health of a defeated hero who returns to the game, whatever the max health (R p.33). */
export const BACK_IN_THE_GAME_HEALTH = 6

/** True for a max health the app takes: a whole number from 1 to the top of the track. */
export const isValidMaxHealth = (value: number): boolean =>
    Number.isSafeInteger(value) && value >= 1 && value <= HEALTH_TRACK_TOP

/**
 * The max health of a hero (R p.8): the value the players set, or else the value of the catalog.
 * Null when neither is known.
 */
export const maxHealthOf = (
    hero: HeroTracks,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): number | null => hero.maxHealth ?? (hero.template ? (catalog[hero.template] ?? null) : null)

/**
 * The health of a hero. Null while the max health is unknown. A hero with no health of its own
 * (none lost since the max health became known, or since the last adventure) is at max health.
 */
export const healthOf = (
    hero: HeroTracks,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): number | null => {
    const max = maxHealthOf(hero, catalog)
    return max === null ? null : (hero.health ?? max)
}

/**
 * A gain (1) or a loss (-1) of health. A gain stops at the max health, a loss at 0 (R p.12). A
 * defeated hero gains no health: the hero comes back only with Back in the game (R p.33). A hero
 * back at max health has no health of its own again, so a later max health takes it along. The
 * same hero when the max health is unknown or the change stops at a limit.
 */
export const changeHealth = <T extends HeroTracks>(
    hero: T,
    delta: 1 | -1,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): T => {
    const max = maxHealthOf(hero, catalog)
    const health = healthOf(hero, catalog)
    if (max === null || health === null || (delta > 0 && health === 0)) return hero
    const next = delta > 0 ? Math.min(health + 1, max) : Math.max(health - 1, 0)
    // Above the max health (back in the game with 6), a gain must not take the health down.
    if (delta > 0 ? next <= health : next === health) return hero
    return { ...hero, health: next === max ? null : next }
}

/**
 * A loss of several health at once, for an enemy attack (R p.27): each health is lost as a tap of
 * the track loses it, so the loss stops at 0 (R p.12). The same hero for a loss of 0 or less, a
 * defeated hero, or an unknown max health.
 */
export const loseHealth = <T extends HeroTracks>(
    hero: T,
    amount: number,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): T => {
    let next = hero
    for (let lost = 0; lost < amount; lost++) {
        const after = changeHealth(next, -1, catalog)
        if (after === next) break
        next = after
    }
    return next
}

/** A gain (1) or a loss (-1) of Chronicle points, from 0 to 12 (R p.12). */
export const changeChroniclePoints = <T extends HeroTracks>(hero: T, delta: 1 | -1): T => {
    const next = Math.min(Math.max(hero.chroniclePoints + delta, 0), MAX_CHRONICLE_POINTS)
    return next === hero.chroniclePoints ? hero : { ...hero, chroniclePoints: next }
}

/**
 * Sets the max health the players read on the hero card. A lower max health brings the health
 * down to it; a hero who has lost none stays at max health. The same hero for a value that is not
 * a whole number from 1 to 12, or for the max health the players already set.
 */
export const setMaxHealth = <T extends HeroTracks>(hero: T, value: number): T =>
    !isValidMaxHealth(value) || hero.maxHealth === value
        ? hero
        : {
              ...hero,
              maxHealth: value,
              health: hero.health === null ? null : Math.min(hero.health, value)
          }

/** A hero with no health left is defeated (R p.12, p.33). */
export const isDefeated = (hero: HeroTracks, catalog: MaxHealthCatalog = HERO_MAX_HEALTH) =>
    healthOf(hero, catalog) === 0

/** A defeated hero returns to the game with 6 health, whatever the max health (R p.33). */
export const backInTheGame = <T extends HeroTracks>(
    hero: T,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): T => (isDefeated(hero, catalog) ? { ...hero, health: BACK_IN_THE_GAME_HEALTH } : hero)

/** True when a new adventure changes the tracks: health under or over the max, or Chronicle points. */
export const canResetTracks = (
    hero: HeroTracks,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): boolean => hero.chroniclePoints > 0 || healthOf(hero, catalog) !== maxHealthOf(hero, catalog)

/** Health back to the max and Chronicle points to 0, as at the setup of an adventure (R p.9, p.33). */
export const resetTracks = <T extends HeroTracks>(
    hero: T,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): T => (canResetTracks(hero, catalog) ? { ...hero, health: null, chroniclePoints: 0 } : hero)
