import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import type { BagState, Rune } from '../types'
import { isBagConsistent } from './bag'
import {
    addStartingRune,
    allRunes,
    canEndAdventure,
    endAdventure,
    gainRune,
    type HeroRunes,
    removeRune,
    removeStartingRune,
    resetStartingRunes
} from './bag-contents'
import { emptyRunes } from './campaign'

const counts = (runes: Rune[]) =>
    Object.fromEntries(
        runes.filter((rune) => rune.count > 0).map((rune) => [rune.type, rune.count])
    )

const runesOf = (values: Partial<Record<RuneType, number>>): Rune[] =>
    emptyRunes().map((rune) => ({ ...rune, count: values[rune.type] ?? 0 }))

const hero = (
    starting: Partial<Record<RuneType, number>>,
    gained: Partial<Record<RuneType, number>> = {},
    bag?: BagState
): HeroRunes => {
    const runes = runesOf(starting)
    const gainedRunes = runesOf(gained)
    const all = allRunes(runes, gainedRunes)
    return {
        runes,
        gained: gainedRunes,
        titles: [],
        bag: bag ?? {
            inBag: all.flatMap((rune) => Array<RuneType>(rune.count).fill(rune.type)),
            drawn: [],
            mode: null
        }
    }
}

describe('bag contents', () => {
    it('adds the gained runes to the starting runes', () => {
        const all = allRunes(runesOf({ Fire: 2, Dark: 1 }), runesOf({ Fire: 1, Wild: 1 }))
        expect(counts(all)).toEqual({ Fire: 3, Dark: 1, Wild: 1 })
    })

    it('gains a rune: a gained rune in the bag contents and in the live bag', () => {
        const next = gainRune(hero({ Fire: 2 }), RuneType.Water)
        expect(counts(next.runes)).toEqual({ Fire: 2 })
        expect(counts(next.gained)).toEqual({ Water: 1 })
        expect(next.bag.inBag).toContain(RuneType.Water)
        expect(isBagConsistent(next.bag, allRunes(next.runes, next.gained))).toBe(true)
    })

    it('removes a gained rune of the type first, then a starting rune', () => {
        let next = removeRune(hero({ Fire: 2 }, { Fire: 1 }), RuneType.Fire)
        expect(counts(next.runes)).toEqual({ Fire: 2 })
        expect(counts(next.gained)).toEqual({})
        expect(next.bag.inBag).toHaveLength(2)
        next = removeRune(next, RuneType.Fire)
        expect(counts(next.runes)).toEqual({ Fire: 1 })
        expect(next.bag.inBag).toEqual([RuneType.Fire])
    })

    it('removes a rune from the table when none of the type is left in the bag', () => {
        const start = hero(
            { Fire: 1, Dark: 1 },
            {},
            {
                inBag: [RuneType.Dark],
                drawn: [RuneType.Fire],
                mode: 'draw'
            }
        )
        const next = removeRune(start, RuneType.Fire)
        expect(counts(next.runes)).toEqual({ Dark: 1 })
        expect(next.bag).toEqual({ inBag: [RuneType.Dark], drawn: [], mode: null })
    })

    it('changes nothing when the hero has no rune of the type', () => {
        const start = hero({ Fire: 1 })
        expect(removeRune(start, RuneType.Wild)).toBe(start)
    })

    it('adds a starting rune for the hero card', () => {
        const next = addStartingRune(hero({}), RuneType.Earth)
        expect(counts(next.runes)).toEqual({ Earth: 1 })
        expect(counts(next.gained)).toEqual({})
        expect(next.bag.inBag).toEqual([RuneType.Earth])
    })

    it('removes a starting rune and keeps the gained runes of the type', () => {
        const next = removeStartingRune(hero({ Earth: 1 }, { Earth: 1 }), RuneType.Earth)
        expect(counts(next.runes)).toEqual({})
        expect(counts(next.gained)).toEqual({ Earth: 1 })
        expect(next.bag.inBag).toEqual([RuneType.Earth])
        const none = hero({}, { Earth: 1 })
        expect(removeStartingRune(none, RuneType.Earth)).toBe(none)
    })

    it('ends the adventure: the gained runes leave and every rune goes back in the bag', () => {
        const start = hero(
            { Fire: 2, Dark: 1 },
            { Wild: 1, Fire: 1 },
            {
                inBag: [RuneType.Fire, RuneType.Wild],
                drawn: [RuneType.Fire, RuneType.Dark, RuneType.Fire],
                mode: 'draw'
            }
        )
        const next = endAdventure(start)
        expect(counts(next.runes)).toEqual({ Fire: 2, Dark: 1 })
        expect(counts(next.gained)).toEqual({})
        expect(next.bag.drawn).toEqual([])
        expect(next.bag.mode).toBeNull()
        expect(next.bag.inBag).toHaveLength(3)
        expect(isBagConsistent(next.bag, next.runes)).toBe(true)
    })

    it('keeps the starting Wild runes of Morkka at the end of an adventure', () => {
        const wild = hero({ Dark: 5, Water: 2, Wild: 2 }, { Wild: 1 })
        const next = endAdventure<HeroRunes>({
            ...wild,
            bag: { inBag: [RuneType.Dark], drawn: [RuneType.Wild, RuneType.Wild], mode: 'draw' }
        })
        expect(counts(next.runes)).toEqual({ Dark: 5, Water: 2, Wild: 2 })
        expect(counts(next.gained)).toEqual({})
        expect(next.bag.inBag.filter((rune) => rune === RuneType.Wild)).toHaveLength(2)
        expect(next.bag.inBag).toHaveLength(9)
        expect(isBagConsistent(next.bag, next.runes)).toBe(true)
    })

    it('leaves a hero with no gained rune and nothing on the table as it is', () => {
        const start = hero({ Fire: 2 })
        expect(canEndAdventure(start)).toBe(false)
        expect(endAdventure(start)).toBe(start)
        expect(canEndAdventure(hero({ Fire: 2 }, { Wild: 1 }))).toBe(true)
        expect(
            canEndAdventure(
                hero({ Fire: 1 }, {}, { inBag: [], drawn: [RuneType.Fire], mode: 'draw' })
            )
        ).toBe(true)
    })

    it('resets the starting runes to the hero card and keeps the gained runes', () => {
        const start = hero(
            { Fire: 5 },
            { Wild: 1 },
            {
                inBag: [RuneType.Fire, RuneType.Fire, RuneType.Fire, RuneType.Fire, RuneType.Wild],
                drawn: [RuneType.Fire],
                mode: 'draw'
            }
        )
        const next = resetStartingRunes(start, runesOf({ Fire: 2, Water: 1 }))
        expect(counts(next.runes)).toEqual({ Fire: 2, Water: 1 })
        expect(counts(next.gained)).toEqual({ Wild: 1 })
        expect(next.bag.drawn).toEqual([])
        expect(isBagConsistent(next.bag, allRunes(next.runes, next.gained))).toBe(true)
    })
})
