import type { CampaignCharacter, Guard } from '../types'
import { classOf } from './progress'

/** The health of a guard at the start: 5, its top (WL p.4). */
export const GUARD_HEALTH = 5

/** The class whose heroes have 2 guards (WL p.4). */
const GUARD_CLASS = 'Warlord'

/** The 2 guards of a Warlord at the start: 5 health each, refreshed (WL p.4). */
export const newGuards = (): Guard[] => [
    { health: GUARD_HEALTH, exhausted: false },
    { health: GUARD_HEALTH, exhausted: false }
]

/** The number of a guard on the hero board: 0 for the first, 1 for the second. */
export type GuardIndex = 0 | 1

type GuardHero = Pick<CampaignCharacter, 'template' | 'progress' | 'guards'>

/**
 * A hero of the Warlord class has 2 guards (WL p.4): Ulf of the roster, or any hero whose class
 * the players set to Warlord. A hero of another class keeps the guards, hidden.
 */
export const hasGuards = (hero: Pick<CampaignCharacter, 'template' | 'progress'>): boolean =>
    classOf(hero.progress, hero.template) === GUARD_CLASS

/** A guard at 0 health has fallen (WL p.4). */
export const isFallen = (guard: Guard): boolean => guard.health === 0

/** The fallen guards of a Warlord: to travel, he pays 1 Chronicle point for each (WL p.4). */
export const fallenGuards = (hero: GuardHero): number =>
    hasGuards(hero) ? hero.guards.filter(isFallen).length : 0

/** The hero with one guard changed, or the same hero when the guard does not change. */
const withGuard = <T extends GuardHero>(
    hero: T,
    index: GuardIndex,
    change: (guard: Guard) => Guard
): T => {
    const guard = hero.guards[index]
    if (!hasGuards(hero) || !guard) return hero
    const next = change(guard)
    if (next === guard) return hero
    const guards = [...hero.guards]
    guards[index] = next
    return { ...hero, guards }
}

/**
 * A gain (1) or a loss (-1) of 1 health for one guard, from 0 to 5. At 0 the guard falls on its
 * exhausted side (WL p.4). A gain from 0 is for a feat that revives: the guard stays exhausted
 * until an effect refreshes it. The same hero at a limit, or for a hero who is not a Warlord.
 */
export const changeGuardHealth = <T extends GuardHero>(
    hero: T,
    index: GuardIndex,
    delta: 1 | -1
): T =>
    withGuard(hero, index, (guard) => {
        const health = Math.min(Math.max(guard.health + delta, 0), GUARD_HEALTH)
        if (health === guard.health) return guard
        return { health, exhausted: health === 0 || guard.exhausted }
    })

/**
 * Flips a guard between refreshed and exhausted (WL p.4). A fallen guard stays exhausted: only a
 * feat that revives brings it back.
 */
export const toggleGuard = <T extends GuardHero>(hero: T, index: GuardIndex): T =>
    withGuard(hero, index, (guard) =>
        isFallen(guard) ? guard : { ...guard, exhausted: !guard.exhausted }
    )

/**
 * "End adventure" brings the guards back to 5 health, refreshed. The rules do not say: this is the
 * reading of the owner. The hidden guards of a hero of another class come back too, so a hero who
 * is a Warlord again shows no old damage.
 */
export const restoreGuards = <T extends Pick<CampaignCharacter, 'guards'>>(hero: T): T =>
    hero.guards.every((guard) => guard.health === GUARD_HEALTH && !guard.exhausted)
        ? hero
        : { ...hero, guards: newGuards() }

/** True when "End adventure" has work on the guards: a guard hurt or exhausted. */
export const canRestoreGuards = (hero: Pick<CampaignCharacter, 'guards'>): boolean =>
    restoreGuards(hero) !== hero
