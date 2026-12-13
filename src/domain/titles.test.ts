import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { characterFromTemplate, customCharacter } from '../domain/campaign'
import { DEFAULT_CHARACTERS } from '../k'
import { isBagConsistent } from './bag'
import { endAdventure, gainRune, heroRunes, removeRune, resetStartingRunes } from './bag-contents'
import {
    addTitle,
    canToggleTitle,
    MAX_ACTIVE_TITLES,
    removeTitle,
    toggleTitle,
    type NewTitle
} from './titles'
import type { CampaignCharacter } from '../types'

const first = DEFAULT_CHARACTERS[0]
const hero = (): CampaignCharacter => {
    if (!first) throw new Error('The roster is empty')
    return characterFromTemplate(first)
}
const size = (h: CampaignCharacter) => h.bag.inBag.length + h.bag.drawn.length
const fireOf = (h: CampaignCharacter) => h.bag.inBag.filter((r) => r === RuneType.Fire).length

let n = 0
const title = (runes: RuneType[] = [RuneType.Fire], more: Partial<NewTitle> = {}): NewTitle => ({
    id: `t${++n}`,
    name: 'Oathsworn',
    runes,
    mandatory: false,
    fromGained: false,
    ...more
})

const must = <T>(value: T | undefined): T => {
    if (value === undefined) throw new Error('Missing value')
    return value
}

describe('titles', () => {
    it('adds an active Title: its rune goes in the bag and the bag stays consistent', () => {
        const before = hero()
        const next = addTitle(before, title())
        expect(next.titles[0]?.active).toBe(true)
        expect(size(next)).toBe(size(before) + 1)
        expect(fireOf(next)).toBe(fireOf(before) + 1)
        expect(isBagConsistent(next.bag, heroRunes(next))).toBe(true)
    })

    it('adds a Title with no rune and ignores an empty name', () => {
        const before = hero()
        const next = addTitle(before, title([]))
        expect(size(next)).toBe(size(before))
        expect(next.titles).toHaveLength(1)
        expect(addTitle(before, title([], { name: '  ' }))).toBe(before)
    })

    it('turns a gained rune into the Title rune when asked', () => {
        const gained = gainRune(hero(), RuneType.Fire)
        const next = addTitle(gained, title([RuneType.Fire], { fromGained: true }))
        expect(size(next)).toBe(size(gained))
        expect(next.gained.every((r) => r.count === 0)).toBe(true)
        expect(isBagConsistent(next.bag, heroRunes(next))).toBe(true)
        // No gained rune of the type: the Title rune is a new rune.
        const plain = addTitle(hero(), title([RuneType.Fire], { fromGained: true }))
        expect(size(plain)).toBe(size(hero()) + 1)
    })

    it('adds the fifth Title inactive, with no rune in the bag', () => {
        let h = hero()
        for (let i = 0; i < MAX_ACTIVE_TITLES; i++) h = addTitle(h, title())
        const size4 = size(h)
        h = addTitle(h, title([RuneType.Fire], { fromGained: true }))
        expect(h.titles.at(-1)?.active).toBe(false)
        expect(size(h)).toBe(size4)
    })

    it('turns a Title off and on, with the bag following', () => {
        const h = addTitle(hero(), title([RuneType.Fire, RuneType.Water]))
        const id = h.titles[0]?.id ?? ''
        const off = toggleTitle(h, id)
        expect(off.titles[0]?.active).toBe(false)
        expect(size(off)).toBe(size(h) - 2)
        expect(isBagConsistent(off.bag, heroRunes(off))).toBe(true)
        const on = toggleTitle(off, id)
        expect(size(on)).toBe(size(h))
        expect(isBagConsistent(on.bag, heroRunes(on))).toBe(true)
    })

    it('never turns a mandatory Title off, nor a fifth Title on, nor with a rune on the table', () => {
        const mandatory = addTitle(hero(), title([RuneType.Fire], { mandatory: true }))
        const id = mandatory.titles[0]?.id ?? ''
        expect(canToggleTitle(mandatory, id)).toBe(false)
        expect(toggleTitle(mandatory, id)).toBe(mandatory)

        let full = hero()
        for (let i = 0; i < MAX_ACTIVE_TITLES + 1; i++) full = addTitle(full, title())
        expect(canToggleTitle(full, full.titles[4]?.id ?? '')).toBe(false)

        const drawn = { ...mandatory, titles: [{ ...must(mandatory.titles[0]), mandatory: false }] }
        const onTable = {
            ...drawn,
            bag: {
                ...drawn.bag,
                inBag: drawn.bag.inBag.slice(1),
                drawn: drawn.bag.inBag.slice(0, 1)
            }
        }
        expect(canToggleTitle(onTable, id)).toBe(false)
        expect(removeTitle(onTable, id)).toBe(onTable)
    })

    it('removes a Title and takes its runes out of the bag when it is active', () => {
        const h = addTitle(hero(), title([RuneType.Fire]))
        const next = removeTitle(h, h.titles[0]?.id ?? '')
        expect(next.titles).toEqual([])
        expect(size(next)).toBe(size(h) - 1)
        const off = toggleTitle(h, h.titles[0]?.id ?? '')
        expect(size(removeTitle(off, off.titles[0]?.id ?? ''))).toBe(size(off))
    })

    it('keeps the Title runes at the end of an adventure and removes the gained runes', () => {
        const h = gainRune(addTitle(hero(), title([RuneType.Wild])), RuneType.Water)
        const next = endAdventure(h)
        expect(next.gained.every((r) => r.count === 0)).toBe(true)
        expect(size(next)).toBe(size(h) - 1)
        expect(next.bag.inBag).toContain(RuneType.Wild)
        expect(isBagConsistent(next.bag, heroRunes(next))).toBe(true)
    })

    it('removes a gained rune, then a starting rune, then a Title rune', () => {
        let h = customCharacter('Ulf')
        h = addTitle(h, title([RuneType.Fire]))
        h = gainRune(h, RuneType.Fire)
        h = removeRune(h, RuneType.Fire)
        expect(h.gained.every((r) => r.count === 0)).toBe(true)
        expect(h.titles[0]?.runes).toEqual([RuneType.Fire])
        h = removeRune(h, RuneType.Fire)
        expect(h.titles[0]?.runes).toEqual([])
        expect(h.bag.inBag).toEqual([])
        expect(isBagConsistent(h.bag, heroRunes(h))).toBe(true)
    })

    it('keeps the Title runes when the bag goes back to the default', () => {
        const h = addTitle(gainRune(hero(), RuneType.Water), title([RuneType.Fire]))
        const next = resetStartingRunes(h, h.runes)
        expect(size(next)).toBe(size(h))
        expect(isBagConsistent(next.bag, heroRunes(next))).toBe(true)
    })
})
