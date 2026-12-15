import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, customCharacter, defaultRunesFor, emptyRunes } from './campaign'
import { classOf } from './progress'

const fromRoster = (name: CharacterName) => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster`)
    return characterFromTemplate(template)
}

const startingClasses = (name: CharacterName) =>
    fromRoster(name).items.map((item) => (item.kind === 'starting' ? item.heroClass : item.name))

describe('a new hero of the roster', () => {
    it('gets the starting item of its class when the class is a core class', () => {
        expect(startingClasses(CharacterName.Mordhan)).toEqual(['Bard'])
        expect(startingClasses(CharacterName.Hjalmar)).toEqual(['Warrior'])
        expect(startingClasses(CharacterName.Tolgjar)).toEqual(['Vitner Weaver'])
        expect(startingClasses(CharacterName.Lagertha)).toEqual(['Ranger'])
    })

    it('gives an expansion class a starting item only when the class has one', () => {
        const sigge = fromRoster(CharacterName.Sigge)
        expect(classOf(sigge.progress, sigge.template)).toBe('Warlock')
        expect(sigge.items).toEqual([])
        const johrus = fromRoster(CharacterName.Johrus)
        expect(classOf(johrus.progress, johrus.template)).toBe('Demon Hunter')
        expect(startingClasses(CharacterName.Johrus)).toEqual(['Demon Hunter'])
        expect(johrus.items).toHaveLength(1)
        const luriele = fromRoster(CharacterName.Luriele)
        expect(classOf(luriele.progress, luriele.template)).toBe('Sentinel')
        expect(luriele.items).toHaveLength(1)
        expect(fromRoster(CharacterName.Ulf).items).toHaveLength(1)
    })

    it('gives Morkka no class and no starting item', () => {
        const morkka = fromRoster(CharacterName.Morkka)
        expect(classOf(morkka.progress, morkka.template)).toBeNull()
        expect(morkka.items).toEqual([])
    })

    it('starts a custom hero with an empty bag, no max health and no default runes', () => {
        const astrid = customCharacter('Astrid')
        expect(astrid.template).toBeNull()
        expect(astrid.runes).toEqual(emptyRunes())
        expect(astrid.bag.inBag).toEqual([])
        expect(astrid.maxHealth).toBeNull()
        expect(astrid.health).toBeNull()
        expect(defaultRunesFor(astrid)).toBeNull()
    })

    it('starts Sigge with the bag of his hero card and 9 max health', () => {
        const sigge = fromRoster(CharacterName.Sigge)
        expect(sigge.bag.inBag).toHaveLength(15)
        expect(defaultRunesFor(sigge)).toEqual(sigge.runes)
    })

    it('keeps the bag of a Lost Stories hero', () => {
        const ivor = fromRoster(CharacterName.Ivor)
        expect(ivor.bag.inBag.length).toBe(15)
        expect(defaultRunesFor(ivor)).toEqual(ivor.runes)
    })
})
