import type { CampaignCharacter, Companion } from '../types'

/** A hero holds at most 20 Companions in the app: a cap for the saves, far above any campaign. */
export const MAX_COMPANIONS = 20

/** The longest name of a Companion. */
export const MAX_COMPANION_NAME = 80

type HeroCompanions = Pick<CampaignCharacter, 'companions'>

/** The name typed by the players, trimmed and cut to the cap. */
export const companionName = (value: string): string => value.trim().slice(0, MAX_COMPANION_NAME)

/** True when the hero can take one more Companion. */
export const canAddCompanion = (hero: HeroCompanions): boolean =>
    hero.companions.length < MAX_COMPANIONS

/** Adds a Companion, ready (R p.13). Unchanged when the name is empty or the cap is reached. */
export const addCompanion = <T extends HeroCompanions>(hero: T, id: string, name: string): T => {
    const clean = companionName(name)
    if (clean === '' || !canAddCompanion(hero)) return hero
    return { ...hero, companions: [...hero.companions, { id, name: clean, used: false }] }
}

/** Renames a Companion. Unchanged when the name is empty, the same, or the Companion is unknown. */
export const renameCompanion = <T extends HeroCompanions>(hero: T, id: string, name: string): T => {
    const clean = companionName(name)
    const found = hero.companions.find((item) => item.id === id)
    if (clean === '' || !found || found.name === clean) return hero
    return {
        ...hero,
        companions: hero.companions.map((item) =>
            item.id === id ? { ...item, name: clean } : item
        )
    }
}

/** Removes a Companion. Unchanged when it is unknown. */
export const removeCompanion = <T extends HeroCompanions>(hero: T, id: string): T =>
    hero.companions.some((item) => item.id === id)
        ? { ...hero, companions: hero.companions.filter((item) => item.id !== id) }
        : hero

/**
 * Turns a Companion used (R p.13: its card rotates 90 degrees) or ready again (a restore effect).
 * The app does not check the step of the combat or the Instant keyword. Unchanged when the
 * Companion is unknown or already in that state.
 */
export const setCompanionUsed = <T extends HeroCompanions>(
    hero: T,
    id: string,
    used: boolean
): T => {
    const found = hero.companions.find((item) => item.id === id)
    if (!found || found.used === used) return hero
    return {
        ...hero,
        companions: hero.companions.map((item) => (item.id === id ? { ...item, used } : item))
    }
}

/** The Companions of the hero that are used. */
export const usedCompanions = (companions: Companion[]): Companion[] =>
    companions.filter((item) => item.used)

/** True when a Companion of the hero is used: the end of an adventure has work to do. */
export const hasUsedCompanion = (hero: HeroCompanions): boolean =>
    hero.companions.some((item) => item.used)

/** Every Companion is ready again at the end of an adventure (R p.13: once per Adventure). */
export const readyCompanions = <T extends HeroCompanions>(hero: T): T =>
    hasUsedCompanion(hero)
        ? { ...hero, companions: hero.companions.map((item) => ({ ...item, used: false })) }
        : hero
