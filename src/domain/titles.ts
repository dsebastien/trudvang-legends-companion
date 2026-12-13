import type { RuneType } from '../enums'
import { runeOrder } from '../k'
import type { Rune, Title } from '../types'
import { applyRuneChange, countOf } from './bag'
import type { HeroRunes } from './bag-contents'

/** A hero has at most 4 active Titles (R p.15). */
export const MAX_ACTIVE_TITLES = 4

const MAX_RUNES_OF_A_TYPE = 99

type HeroTitles = HeroRunes

export const activeTitles = (titles: Title[]): Title[] => titles.filter((title) => title.active)

/** The Title runes: the runes of the active Titles, per rune type. */
export const titleRunes = (titles: Title[]): Rune[] => {
    const runes = activeTitles(titles).flatMap((title) => title.runes)
    return runeOrder.map((type) => ({ type, count: runes.filter((rune) => rune === type).length }))
}

const withCount = (runes: Rune[], type: RuneType, count: number): Rune[] =>
    runeOrder.map((item) => ({ type: item, count: item === type ? count : countOf(runes, item) }))

/** True when a hero can turn an active Title off or remove it: no rune on the table. */
const bagIsWhole = (hero: HeroTitles): boolean => hero.bag.drawn.length === 0

/** The runes of a Title go in the bag, or false when a type would pass the cap. */
const fitsInBag = (hero: HeroTitles, runes: RuneType[]): boolean =>
    runes.every(
        (type) =>
            countOf(hero.runes, type) +
                countOf(hero.gained, type) +
                countOf(titleRunes(hero.titles), type) +
                runes.filter((rune) => rune === type).length <=
            MAX_RUNES_OF_A_TYPE
    )

const putInBag = <T extends HeroTitles>(hero: T, runes: RuneType[]): T => ({
    ...hero,
    bag: runes.reduce((bag, type) => applyRuneChange(bag, type, 1), hero.bag)
})

const takeFromBag = <T extends HeroTitles>(hero: T, runes: RuneType[]): T => ({
    ...hero,
    bag: runes.reduce((bag, type) => applyRuneChange(bag, type, -1), hero.bag)
})

/** True when the hero has room for one more active Title. */
export const canActivateMore = (hero: HeroTitles): boolean =>
    activeTitles(hero.titles).length < MAX_ACTIVE_TITLES

/**
 * Whether the players can turn a Title on or off now. The caller adds the checks that need the
 * campaign: no combat and no test. Off: not a mandatory Title, no rune on the table.
 * On: fewer than 4 active Titles, no rune on the table.
 */
export const canToggleTitle = (hero: HeroTitles, id: string): boolean => {
    const title = hero.titles.find((item) => item.id === id)
    if (!title || !bagIsWhole(hero)) return false
    if (title.active) return !title.mandatory
    return canActivateMore(hero) && fitsInBag(hero, title.runes)
}

/** Turns a Title on (its runes go in the bag) or off (they leave it). */
export const toggleTitle = <T extends HeroTitles>(hero: T, id: string): T => {
    if (!canToggleTitle(hero, id)) return hero
    const title = hero.titles.find((item) => item.id === id)
    if (!title) return hero
    const toggled = {
        ...hero,
        titles: hero.titles.map((item) =>
            item.id === id ? { ...item, active: !item.active } : item
        )
    }
    return title.active ? takeFromBag(toggled, title.runes) : putInBag(toggled, title.runes)
}

export type NewTitle = {
    id: string
    name: string
    runes: RuneType[]
    mandatory: boolean
    /** A gained rune of each Title rune type becomes the Title rune (the bag size stays). */
    fromGained: boolean
}

/**
 * Adds a Title. It is active when the hero has fewer than 4 active Titles (R p.15), and then its
 * runes go in the bag. With `fromGained`, a gained rune of each type becomes the Title rune
 * instead, when there is one. An inactive Title changes no rune. Unchanged when the name is
 * empty or a type would pass the cap.
 */
export const addTitle = <T extends HeroTitles>(hero: T, input: NewTitle): T => {
    const name = input.name.trim()
    if (name === '') return hero
    const active = canActivateMore(hero)
    let gained = hero.gained
    let toBag: RuneType[] = []
    if (active) {
        for (const type of input.runes) {
            const count = countOf(gained, type)
            if (input.fromGained && count > 0) gained = withCount(gained, type, count - 1)
            else toBag = [...toBag, type]
        }
        if (!fitsInBag(hero, toBag)) return hero
    }
    const title: Title = {
        id: input.id,
        name,
        runes: input.runes,
        active,
        mandatory: input.mandatory
    }
    return putInBag({ ...hero, gained, titles: [...hero.titles, title] }, toBag)
}

/** True when the Title can go now: an inactive Title always, an active one with no rune on the table. */
export const canRemoveTitle = (hero: HeroTitles, id: string): boolean => {
    const title = hero.titles.find((item) => item.id === id)
    return title !== undefined && (!title.active || bagIsWhole(hero))
}

/** Removes a Title. When it is active, its runes leave the bag. */
export const removeTitle = <T extends HeroTitles>(hero: T, id: string): T => {
    if (!canRemoveTitle(hero, id)) return hero
    const title = hero.titles.find((item) => item.id === id)
    if (!title) return hero
    const removed = { ...hero, titles: hero.titles.filter((item) => item.id !== id) }
    return title.active ? takeFromBag(removed, title.runes) : removed
}

/**
 * Removes one Title rune of a type, for an effect that takes a rune from the bag: the Title
 * that gave it loses that rune. It is the last active Title that has one. Unchanged when none.
 * The live bag loses a rune of the type, from the bag first, then from the table.
 */
export const removeTitleRune = <T extends HeroTitles>(hero: T, type: RuneType): T => {
    const index = hero.titles.findLastIndex((title) => title.active && title.runes.includes(type))
    const title = hero.titles[index]
    if (!title) return hero
    const at = title.runes.lastIndexOf(type)
    const titles = hero.titles.map((item, i) =>
        i === index ? { ...item, runes: item.runes.filter((_, j) => j !== at) } : item
    )
    return { ...hero, titles, bag: applyRuneChange(hero.bag, type, -1) }
}
