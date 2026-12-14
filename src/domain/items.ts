import { STARTING_ITEMS } from '../data/items'
import type { Item, TypedItem } from '../types'
import { describeValues } from './feat-values'
import { MAX_CHRONICLE_POINTS } from './health'

/** The most items an Items deck holds in the app. */
export const MAX_ITEMS = 30

/** The longest item name, and the longest effect line, in characters. */
export const MAX_ITEM_NAME = 80
export const MAX_ITEM_LINE = 80

/** The most effect lines a typed item holds. */
export const MAX_ITEM_LINES = 4

/** The Items deck of a hero, top first, and the Chronicle points that pay for a use. */
export type HeroItems = { items: Item[]; chroniclePoints: number }

/** An item as the app shows it: from the catalog for a starting item, as typed otherwise. */
export type ItemView = {
    name: string
    cost: number
    instant: boolean
    lines: string[]
    /** The class of a starting item; null for a typed item. */
    heroClass: string | null
}

/** The starting item of a class (R p.8), or null when the catalog knows none for it. */
export const startingItem = (heroClass: string | null, id: string): Item | null =>
    heroClass !== null && STARTING_ITEMS[heroClass] ? { id, kind: 'starting', heroClass } : null

/** True when the deck holds the starting item of the class. */
export const hasStartingItem = (items: readonly Item[], heroClass: string): boolean =>
    items.some((item) => item.kind === 'starting' && item.heroClass === heroClass)

/** True when the class has a starting item in the catalog and the deck does not hold it yet. */
export const canAddStartingItem = (items: readonly Item[], heroClass: string | null): boolean =>
    heroClass !== null &&
    STARTING_ITEMS[heroClass] !== undefined &&
    !hasStartingItem(items, heroClass)

export const itemView = (item: Item): ItemView => {
    if (item.kind === 'typed')
        return {
            name: item.name,
            cost: item.cost,
            instant: item.instant,
            lines: item.effects,
            heroClass: null
        }
    const card = STARTING_ITEMS[item.heroClass]
    return {
        name: card?.name ?? `${item.heroClass} starting item`,
        cost: card?.cost ?? 0,
        instant: card?.instant ?? false,
        lines: describeValues(card?.values),
        heroClass: item.heroClass
    }
}

/** What the players type for an item. */
export type NewTypedItem = {
    name: string
    cost: number
    instant: boolean
    effects: readonly string[]
}

/**
 * A typed item, cleaned: the name and the lines trimmed and cut to their limits, empty lines
 * dropped, the cost a whole number from 0 to 12. Null with no name.
 */
export const typedItem = (id: string, input: NewTypedItem): TypedItem | null => {
    const name = input.name.trim().slice(0, MAX_ITEM_NAME)
    if (name === '') return null
    const cost = Number.isFinite(input.cost)
        ? Math.min(Math.max(Math.trunc(input.cost), 0), MAX_CHRONICLE_POINTS)
        : 0
    const effects = input.effects
        .map((line) => line.trim().slice(0, MAX_ITEM_LINE))
        .filter((line) => line !== '')
        .slice(0, MAX_ITEM_LINES)
    return { id, kind: 'typed', name, cost, instant: input.instant, effects }
}

/** A new item: the starting item of a class, or an item the players type. */
export type NewItem = { kind: 'starting'; heroClass: string } | ({ kind: 'typed' } & NewTypedItem)

/** The item for the input, or null for a class with no starting item or a typed item with no name. */
export const newItem = (id: string, input: NewItem): Item | null =>
    input.kind === 'starting' ? startingItem(input.heroClass, id) : typedItem(id, input)

/** Where a new item goes: the players choose the top or the bottom of the deck (R p.14). */
export type ItemPlace = 'top' | 'bottom'

/**
 * Adds an item. Unchanged when the deck is full, already holds an item with that id, or already
 * holds the starting item of that class.
 */
export const addItem = (items: Item[], item: Item, at: ItemPlace): Item[] =>
    items.length >= MAX_ITEMS ||
    items.some((other) => other.id === item.id) ||
    (item.kind === 'starting' && hasStartingItem(items, item.heroClass))
        ? items
        : at === 'top'
          ? [item, ...items]
          : [...items, item]

/** Moves an item 1 place up (-1, toward the top) or down (1). Unchanged at either end. */
export const moveItem = (items: Item[], id: string, offset: -1 | 1): Item[] => {
    const from = items.findIndex((item) => item.id === id)
    const to = from + offset
    if (from === -1 || to < 0 || to >= items.length) return items
    const moved = [...items]
    const [item] = moved.splice(from, 1)
    if (item) moved.splice(to, 0, item)
    return moved
}

export const removeItem = (items: Item[], id: string): Item[] =>
    items.some((item) => item.id === id) ? items.filter((item) => item.id !== id) : items

/**
 * Where the combat is: resolution or not, whether the hero has drawn runes in it, and the items
 * the hero has used in it.
 */
export type ItemUseContext = {
    resolution: boolean
    drawn: boolean
    used: readonly string[]
    /** True when the hero is defeated: out of the combat, with no item use (R p.27). */
    out?: boolean
}

/**
 * Why the item cannot be used now: not the active item (the top of the deck, R p.14), a
 * defeated hero out of the combat (R p.27), not an Instant item before resolution (R p.25), an
 * Instant item after the first rune draw of the hero in planning, already used in this combat
 * (R p.14), or not enough Chronicle points (R p.12).
 *
 * R p.25 puts Instant items at step 1 of planning, before the 4 feat cards. In "Draw in the app"
 * mode the feat cards come with the start of the combat, so the app allows them until the first
 * rune draw of the hero.
 */
export type UseBlock = 'inactive' | 'out' | 'instant-only' | 'instant-late' | 'used' | 'points'

/** Why the item cannot be used now, or null when it can. */
export const itemUseBlock = (
    hero: HeroItems,
    id: string,
    context: ItemUseContext
): UseBlock | null => {
    const top = hero.items[0]
    if (top?.id !== id) return 'inactive'
    if (context.out) return 'out'
    const view = itemView(top)
    if (!context.resolution && !view.instant) return 'instant-only'
    if (!context.resolution && context.drawn) return 'instant-late'
    if (context.used.includes(id)) return 'used'
    if (hero.chroniclePoints < view.cost) return 'points'
    return null
}

/**
 * Uses the active item: the hero pays its cost and the item goes to the bottom of the deck
 * (R p.14). `used` is the list of items used in this combat, with this one. Null when refused.
 */
export const applyItemUse = <T extends HeroItems>(
    hero: T,
    id: string,
    context: ItemUseContext
): { hero: T; used: string[] } | null => {
    const [top, ...rest] = hero.items
    if (!top || itemUseBlock(hero, id, context) !== null) return null
    return {
        hero: {
            ...hero,
            items: [...rest, top],
            chroniclePoints: hero.chroniclePoints - itemView(top).cost
        },
        used: [...context.used, id]
    }
}
