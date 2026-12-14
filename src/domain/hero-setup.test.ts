import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import type { Rune } from '../types'
import { countOf, isBagConsistent } from './bag'
import { characterFromTemplate, customCharacter, emptyRunes } from './campaign'
import { MAX_RUNES_OF_A_TYPE } from './bag-contents'
import { needsSetup, runeTotal, SETUP_DARK_RUNES, setupDraft, setUpHero } from './hero-setup'

const runesOf = (values: Partial<Record<RuneType, number>>): Rune[] =>
    emptyRunes().map((rune) => ({ ...rune, count: values[rune.type] ?? 0 }))

const rosterHero = (name: CharacterName) => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster`)
    return characterFromTemplate(template)
}

describe('hero setup', () => {
    it('is needed for a hero with no starting runes or no max health', () => {
        expect(needsSetup(rosterHero(CharacterName.Sigge))).toBe(true)
        expect(needsSetup(customCharacter('Ulf'))).toBe(true)
        // Starting runes but no max health: still needed.
        expect(needsSetup(customCharacter('Ulf', runesOf({ Dark: 5, Fire: 2 })))).toBe(true)
        // A max health but no starting runes: still needed.
        expect(needsSetup({ ...customCharacter('Ulf'), maxHealth: 9 })).toBe(true)
    })

    it('is not needed for a hero with starting runes and a max health', () => {
        // Lydana: a default bag and a max health in the catalog.
        expect(needsSetup(rosterHero(CharacterName.Lydana))).toBe(false)
        expect(
            needsSetup({ ...customCharacter('Ulf', runesOf({ Dark: 5, Fire: 2 })), maxHealth: 9 })
        ).toBe(false)
    })

    it('presets the Dark runes to 5, or keeps the starting runes the hero has', () => {
        const draft = setupDraft(customCharacter('Ulf'))
        expect(SETUP_DARK_RUNES).toBe(5)
        expect(countOf(draft.runes, RuneType.Dark)).toBe(5)
        expect(runeTotal(draft.runes)).toBe(5)

        const withRunes = setupDraft({
            ...customCharacter('Ulf', runesOf({ Dark: 4, Wind: 3 })),
            maxHealth: 7
        })
        expect(withRunes.runes).toEqual(runesOf({ Dark: 4, Wind: 3 }))
        expect(withRunes.maxHealth).toBe(7)
    })

    it('sets the starting runes, not gained runes, and the max health', () => {
        const hero = setUpHero(
            customCharacter('Ulf'),
            runesOf({ Dark: 5, Fire: 3, Water: 2, Earth: 2, Wind: 1 }),
            9
        )
        expect(runeTotal(hero.runes)).toBe(13)
        expect(runeTotal(hero.gained)).toBe(0)
        expect(hero.bag.inBag).toHaveLength(13)
        expect(isBagConsistent(hero.bag, hero.runes)).toBe(true)
        expect(hero.maxHealth).toBe(9)
        expect(needsSetup(hero)).toBe(false)
    })

    it('keeps the gained runes and the bag when the starting runes do not change', () => {
        const start = customCharacter('Ulf', runesOf({ Dark: 5, Fire: 2 }))
        const hero = setUpHero(start, runesOf({ Dark: 5, Fire: 2 }), 9)
        expect(hero.bag).toBe(start.bag)
        expect(hero.maxHealth).toBe(9)
    })

    it('refuses no rune at all, a count over the limit, and a max health out of range', () => {
        const ulf = customCharacter('Ulf')
        expect(setUpHero(ulf, emptyRunes(), 9)).toBe(ulf)
        expect(setUpHero(ulf, runesOf({ Dark: MAX_RUNES_OF_A_TYPE + 1 }), 9)).toBe(ulf)
        expect(setUpHero(ulf, runesOf({ Dark: 5 }), 0)).toBe(ulf)
        expect(setUpHero(ulf, runesOf({ Dark: 5 }), 13)).toBe(ulf)
        expect(setUpHero(ulf, runesOf({ Dark: -1, Fire: 3 }), 9)).toBe(ulf)
    })
})
