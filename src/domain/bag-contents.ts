import type { RuneType } from '../enums'
import { runeOrder } from '../k'
import type { CampaignCharacter, Rune } from '../types'
import { applyRuneChange, countOf, freshBag } from './bag'
import { emptyRunes } from './campaign'
import { removeTitleRune, titleRunes } from './titles'

/** The bag contents of a hero (starting, gained and Title runes) and the live bag. */
export type HeroRunes = Pick<CampaignCharacter, 'runes' | 'gained' | 'titles' | 'bag'>

export const MAX_RUNES_OF_A_TYPE = 99

const withCount = (runes: Rune[], type: RuneType, count: number): Rune[] =>
    runeOrder.map((item) => ({
        type: item,
        count: item === type ? count : countOf(runes, item)
    }))

/** Every rune of the bag contents: the starting, gained and Title runes. */
export const allRunes = (starting: Rune[], gained: Rune[], title: Rune[] = []): Rune[] =>
    runeOrder.map((type) => ({
        type,
        count: countOf(starting, type) + countOf(gained, type) + countOf(title, type)
    }))

/** The bag contents of a hero, as the rune counts the live bag must match. */
export const heroRunes = (hero: HeroRunes): Rune[] =>
    allRunes(hero.runes, hero.gained, titleRunes(hero.titles))

const countInBag = (hero: HeroRunes, type: RuneType): number => countOf(heroRunes(hero), type)

/** Adds a gained rune: it goes in the bag contents and in the live bag. */
export const gainRune = <T extends HeroRunes>(hero: T, type: RuneType): T => {
    const count = countOf(hero.gained, type) + 1
    if (countInBag(hero, type) + 1 > MAX_RUNES_OF_A_TYPE) return hero
    return {
        ...hero,
        gained: withCount(hero.gained, type, count),
        bag: applyRuneChange(hero.bag, type, 1)
    }
}

/** Adds a starting rune, to match the hero card. */
export const addStartingRune = <T extends HeroRunes>(hero: T, type: RuneType): T => {
    const count = countOf(hero.runes, type) + 1
    if (countInBag(hero, type) + 1 > MAX_RUNES_OF_A_TYPE) return hero
    return {
        ...hero,
        runes: withCount(hero.runes, type, count),
        bag: applyRuneChange(hero.bag, type, 1)
    }
}

/** Removes a starting rune, to match the hero card. The gained runes stay. */
export const removeStartingRune = <T extends HeroRunes>(hero: T, type: RuneType): T => {
    const count = countOf(hero.runes, type)
    if (count === 0) return hero
    return {
        ...hero,
        runes: withCount(hero.runes, type, count - 1),
        bag: applyRuneChange(hero.bag, type, -1)
    }
}

/**
 * Removes a rune of a type: a gained rune first, then a starting rune, then a Title rune.
 * The live bag loses a rune of the type from the bag first, then from the table.
 */
export const removeRune = <T extends HeroRunes>(hero: T, type: RuneType): T => {
    const gained = countOf(hero.gained, type)
    const starting = countOf(hero.runes, type)
    if (gained === 0 && starting === 0) return removeTitleRune(hero, type)
    return {
        ...hero,
        ...(gained > 0
            ? { gained: withCount(hero.gained, type, gained - 1) }
            : { runes: withCount(hero.runes, type, starting - 1) }),
        bag: applyRuneChange(hero.bag, type, -1)
    }
}

/** True when the end of an adventure changes the hero: a gained rune, or a rune on the table. */
export const canEndAdventure = (hero: HeroRunes): boolean =>
    hero.bag.drawn.length > 0 || hero.gained.some((rune) => rune.count > 0)

/** The end of an adventure: the gained runes leave the bag, the Title runes stay, every rune goes back in it. */
export const endAdventure = <T extends HeroRunes>(hero: T): T =>
    canEndAdventure(hero)
        ? {
              ...hero,
              gained: emptyRunes(),
              bag: freshBag(allRunes(hero.runes, emptyRunes(), titleRunes(hero.titles)))
          }
        : hero

/** Sets the starting runes back to the hero card. The gained and Title runes stay; every rune goes back in the bag. */
export const resetStartingRunes = <T extends HeroRunes>(hero: T, defaults: Rune[]): T => {
    const runes = allRunes(defaults, emptyRunes())
    return { ...hero, runes, bag: freshBag(allRunes(runes, hero.gained, titleRunes(hero.titles))) }
}
