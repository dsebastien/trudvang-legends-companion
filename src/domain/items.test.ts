import { describe, expect, it } from 'vitest'
import { CLASSES } from '../data/feats'
import type { Item } from '../types'
import {
    addItem,
    canAddStartingItem,
    hasStartingItem,
    itemView,
    MAX_ITEMS,
    moveItem,
    newItem,
    removeItem,
    startingItem,
    typedItem,
    itemUseBlock,
    applyItemUse,
    type HeroItems
} from './items'

const weapons: Item = { id: 'w', kind: 'starting', heroClass: 'Warrior' }
const tools: Item = { id: 't', kind: 'starting', heroClass: 'Rogue' }
const rope: Item = {
    id: 'r',
    kind: 'typed',
    name: 'Rope',
    cost: 0,
    instant: false,
    effects: ['Climb 1 cliff']
}
const ids = (items: Item[]) => items.map((item) => item.id)
const hero = (items: Item[], chroniclePoints = 5): HeroItems => ({ items, chroniclePoints })
const planning = { resolution: false, drawn: false, used: [] }
const resolution = { resolution: true, drawn: true, used: [] }

describe('starting items', () => {
    it('gives the starting item of a core class, and none for another class or no class', () => {
        expect(startingItem('Warrior', 'x')).toEqual({
            id: 'x',
            kind: 'starting',
            heroClass: 'Warrior'
        })
        expect(startingItem('Gladiator', 'x')).toBeNull()
        for (const heroClass of CLASSES) expect(startingItem(heroClass, 'x')).not.toBeNull()
        expect(startingItem(null, 'x')).toBeNull()
    })

    it('offers the starting item of a class with one, when the deck lacks it', () => {
        expect(canAddStartingItem([rope], 'Warrior')).toBe(true)
        expect(canAddStartingItem([rope, weapons], 'Warrior')).toBe(false)
        expect(canAddStartingItem([rope], 'Gladiator')).toBe(false)
        expect(canAddStartingItem([rope], null)).toBe(false)
    })

    it('knows whether the deck holds the starting item of a class', () => {
        expect(hasStartingItem([rope, weapons], 'Warrior')).toBe(true)
        expect(hasStartingItem([rope], 'Warrior')).toBe(false)
    })
})

describe('itemView', () => {
    it('reads a starting item from the catalog', () => {
        expect(itemView(tools)).toEqual({
            name: "Rogue's Tools",
            cost: 2,
            instant: true,
            lines: ['1 Attack becomes Fast'],
            heroClass: 'Rogue'
        })
    })

    it('shows a typed item as the players typed it', () => {
        expect(itemView(rope)).toEqual({
            name: 'Rope',
            cost: 0,
            instant: false,
            lines: ['Climb 1 cliff'],
            heroClass: null
        })
    })
})

describe('newItem', () => {
    it('makes a starting item of a class of the catalog, or a typed item', () => {
        expect(newItem('i', { kind: 'starting', heroClass: 'Bard' })).toEqual({
            id: 'i',
            kind: 'starting',
            heroClass: 'Bard'
        })
        expect(newItem('i', { kind: 'starting', heroClass: 'Gladiator' })).toBeNull()
        expect(
            newItem('i', { kind: 'typed', name: 'Map', cost: 1, instant: false, effects: [] })
        ).toEqual({ id: 'i', kind: 'typed', name: 'Map', cost: 1, instant: false, effects: [] })
    })
})

describe('typedItem', () => {
    it('trims the name and the lines, drops empty lines and keeps the cost from 0 to 12', () => {
        expect(
            typedItem('i', {
                name: '  Old map ',
                cost: 3,
                instant: true,
                effects: [' Gain 1 Chronicle point ', '  ']
            })
        ).toEqual({
            id: 'i',
            kind: 'typed',
            name: 'Old map',
            cost: 3,
            instant: true,
            effects: ['Gain 1 Chronicle point']
        })
        expect(typedItem('i', { name: 'Map', cost: 40, instant: false, effects: [] })?.cost).toBe(
            12
        )
        expect(typedItem('i', { name: 'Map', cost: -1, instant: false, effects: [] })?.cost).toBe(0)
    })

    it('refuses an item with no name', () => {
        expect(typedItem('i', { name: ' ', cost: 0, instant: false, effects: [] })).toBeNull()
    })
})

describe('the order of the Items deck', () => {
    it('adds an item at the top or at the bottom (R p.14)', () => {
        expect(ids(addItem([weapons], rope, 'top'))).toEqual(['r', 'w'])
        expect(ids(addItem([weapons], rope, 'bottom'))).toEqual(['w', 'r'])
    })

    it('adds no item with an id already in the deck, nor past the limit', () => {
        const deck = [weapons]
        expect(addItem(deck, { ...rope, id: 'w' }, 'top')).toBe(deck)
        // A class has one starting item: the deck holds it once at most.
        expect(addItem(deck, { ...weapons, id: 'w2' }, 'top')).toBe(deck)
        const full = Array.from({ length: MAX_ITEMS }, (_, i): Item => ({ ...rope, id: `${i}` }))
        expect(addItem(full, rope, 'top')).toBe(full)
    })

    it('moves an item up or down, and not past either end', () => {
        const deck = [weapons, tools, rope]
        expect(ids(moveItem(deck, 't', -1))).toEqual(['t', 'w', 'r'])
        expect(ids(moveItem(deck, 't', 1))).toEqual(['w', 'r', 't'])
        expect(moveItem(deck, 'w', -1)).toBe(deck)
        expect(moveItem(deck, 'r', 1)).toBe(deck)
        expect(moveItem(deck, 'nope', 1)).toBe(deck)
    })

    it('removes an item', () => {
        expect(ids(removeItem([weapons, rope], 'w'))).toEqual(['r'])
        const deck = [weapons]
        expect(removeItem(deck, 'nope')).toBe(deck)
    })
})

describe('using the active item', () => {
    it('uses only the top item, the active one (R p.14)', () => {
        expect(itemUseBlock(hero([weapons, rope]), 'r', resolution)).toBe('inactive')
        expect(itemUseBlock(hero([weapons, rope]), 'w', resolution)).toBeNull()
    })

    it('uses only an Instant item in planning (R p.25), any item in resolution (R p.27)', () => {
        expect(itemUseBlock(hero([weapons]), 'w', planning)).toBe('instant-only')
        expect(itemUseBlock(hero([tools]), 't', planning)).toBeNull()
        expect(itemUseBlock(hero([weapons]), 'w', resolution)).toBeNull()
    })

    it('uses an Instant item in planning only until the first rune draw', () => {
        expect(itemUseBlock(hero([tools]), 't', { ...planning, drawn: true })).toBe('instant-late')
        expect(itemUseBlock(hero([weapons]), 'w', { ...planning, drawn: true })).toBe(
            'instant-only'
        )
    })

    it('needs enough Chronicle points (R p.12)', () => {
        expect(itemUseBlock(hero([weapons], 1), 'w', resolution)).toBe('points')
        expect(itemUseBlock(hero([rope], 0), 'r', resolution)).toBeNull()
    })

    it('uses no item for a defeated hero, out of the combat (R p.27)', () => {
        expect(itemUseBlock(hero([weapons]), 'w', { ...resolution, out: true })).toBe('out')
        expect(itemUseBlock(hero([tools]), 't', { ...planning, out: true })).toBe('out')
    })

    it('uses an item once per combat (R p.14)', () => {
        expect(itemUseBlock(hero([weapons]), 'w', { ...resolution, used: ['w'] })).toBe('used')
    })

    it('pays the cost and moves the item to the bottom of the deck', () => {
        const result = applyItemUse(hero([weapons, tools, rope], 5), 'w', resolution)
        expect(result?.hero.chroniclePoints).toBe(3)
        expect(ids(result?.hero.items ?? [])).toEqual(['t', 'r', 'w'])
        expect(result?.used).toEqual(['w'])
    })

    it('refuses a use that is blocked', () => {
        expect(applyItemUse(hero([weapons], 1), 'w', resolution)).toBeNull()
        expect(applyItemUse(hero([weapons]), 'w', planning)).toBeNull()
    })

    it('a used item back at the top waits for the next combat', () => {
        const first = applyItemUse(hero([tools], 5), 't', planning)
        if (!first) throw new Error('The use was refused')
        expect(ids(first.hero.items)).toEqual(['t'])
        expect(itemUseBlock(first.hero, 't', { ...resolution, used: first.used })).toBe('used')
    })
})
