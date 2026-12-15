import { describe, expect, it } from 'vitest'
import { Box, CharacterName } from './enums'
import { charMap, DEFAULT_CHARACTERS } from './k'

/** The box and class of each hero of the roster (heroes-and-classes.md, sources on #88). */
const ROSTER: [string, Box, string | null][] = [
    ['Lydana', Box.Core, 'Dimwalker'],
    ['Maelling', Box.Core, 'Ranger'],
    ['Kattly', Box.Core, 'Vitner Weaver'],
    ['Briya', Box.Core, 'Rogue'],
    ['Volgr', Box.Core, 'Warrior'],
    ['Felerion', Box.Core, 'Bard'],
    ['Ketil', Box.LostStories, 'Dimwalker'],
    ['Valvoja', Box.LostStories, 'Dimwalker'],
    ['Mordhan', Box.LostStories, 'Bard'],
    ['Dora', Box.LostStories, 'Bard'],
    ['Snorri', Box.LostStories, 'Rogue'],
    ['Agnarbork', Box.LostStories, 'Rogue'],
    ['Mell', Box.LostStories, 'Warrior'],
    ['Hjalmar', Box.LostStories, 'Warrior'],
    ['Waldkarl', Box.LostStories, 'Warrior'],
    ['Ivor', Box.LostStories, 'Ranger'],
    ['Yrvvi', Box.LostStories, 'Ranger'],
    ['Iona', Box.LostStories, 'Vitner Weaver'],
    ['Tolgjar', Box.LostStories, 'Vitner Weaver'],
    ['Sigge', Box.Westmark, 'Warlock'],
    ['Luriele', Box.Westmark, 'Sentinel'],
    ['Lagertha', Box.Westmark, 'Ranger'],
    ['Didre', Box.Westmark, 'Warrior'],
    ['Njord', Box.Westmark, 'Dimwalker'],
    ['Omenspeaker', Box.Westmark, 'Bard'],
    ['Ulf', Box.Wildland, 'Warlord'],
    ['Einar', Box.Wildland, 'Rogue'],
    ['Nanna', Box.Wildland, 'Rogue'],
    ['Hjordis', Box.Wildland, 'Ranger'],
    ['Johrus', Box.Darkwoods, 'Demon Hunter'],
    ['Vorkal', Box.Darkwoods, 'Dimwalker'],
    ['Ymir', Box.Darkwoods, 'Vitner Weaver'],
    ['Jharuk', Box.Muspelheim, 'Warrior'],
    ['Dorvid', Box.Muspelheim, 'Bard'],
    ['Yollannii', Box.Muspelheim, 'Vitner Weaver'],
    ['Alteric', Box.Muspelheim, 'Bard'],
    ['Morkka', Box.Muspelheim, null]
]

/** The boxes whose heroes have no starting runes in the app yet: they wait for the cards (#88). */
const NO_BAG_YET = [Box.Westmark, Box.Wildland, Box.Darkwoods, Box.Muspelheim]

/** The heroes of those boxes whose hero card gave their bag. */
const BAG_FROM_CARD = [
    CharacterName.Alteric,
    CharacterName.Didre,
    CharacterName.Dorvid,
    CharacterName.Einar,
    CharacterName.Hjordis,
    CharacterName.Jharuk,
    CharacterName.Johrus,
    CharacterName.Nanna,
    CharacterName.Lagertha,
    CharacterName.Morkka,
    CharacterName.Luriele,
    CharacterName.Omenspeaker,
    CharacterName.Vorkal,
    CharacterName.Yollannii,
    CharacterName.Ymir,
    CharacterName.Njord,
    CharacterName.Ulf
]

describe('character lookup', () => {
    it('indexes every default character from the canonical list', () => {
        expect(charMap.size).toBe(DEFAULT_CHARACTERS.length)
        for (const character of DEFAULT_CHARACTERS) {
            expect(charMap.get(character.name)).toBe(character)
        }
    })
})

describe('roster', () => {
    it('holds every hero of the core box and the expansions, with its box and class', () => {
        expect(DEFAULT_CHARACTERS.map((hero) => [hero.name, hero.box, hero.heroClass])).toEqual(
            ROSTER
        )
        expect(DEFAULT_CHARACTERS.map((hero) => hero.name).sort()).toEqual(
            Object.values(CharacterName).sort()
        )
    })

    it('gives Ivor the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Ivor)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 1, Wind: 3, Earth: 4, Fire: 2, Dark: 5, Wild: 0 })
    })

    it('gives Snorri the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Snorri)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 2, Earth: 3, Fire: 3, Dark: 5, Wild: 0 })
    })

    it('gives Ketil the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Ketil)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 3, Wind: 3, Earth: 2, Fire: 2, Dark: 5, Wild: 0 })
    })

    it('gives Iona the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Iona)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 4, Wind: 1, Earth: 3, Fire: 2, Dark: 5, Wild: 0 })
    })

    it('gives Dora the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Dora)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 1, Wind: 3, Earth: 3, Fire: 3, Dark: 5, Wild: 0 })
    })

    it('gives Tolgjar the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Tolgjar)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 4, Wind: 1, Earth: 3, Fire: 2, Dark: 5, Wild: 0 })
    })

    it('gives Mell the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Mell)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 1, Wind: 2, Earth: 3, Fire: 4, Dark: 5, Wild: 0 })
    })

    it('gives Mordhan the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Mordhan)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 4, Earth: 3, Fire: 1, Dark: 5, Wild: 0 })
    })

    it('gives Agnarbork the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Agnarbork)?.runes ?? []).map((rune) => [
                rune.type,
                rune.count
            ])
        )
        expect(counts).toEqual({ Water: 2, Wind: 1, Earth: 4, Fire: 3, Dark: 5, Wild: 0 })
    })

    it('gives Hjalmar the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Hjalmar)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 1, Wind: 2, Earth: 3, Fire: 4, Dark: 5, Wild: 0 })
    })

    it('gives Waldkarl the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Waldkarl)?.runes ?? []).map((rune) => [
                rune.type,
                rune.count
            ])
        )
        expect(counts).toEqual({ Water: 1, Wind: 2, Earth: 3, Fire: 4, Dark: 5, Wild: 0 })
    })

    it('keeps the starting runes of Yrvvi, as her hero card confirms them (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Yrvvi)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 1, Wind: 2, Earth: 4, Fire: 3, Dark: 5, Wild: 0 })
    })

    it('gives Valvoja the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Valvoja)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 3, Wind: 2, Earth: 4, Fire: 1, Dark: 5, Wild: 0 })
    })

    it('gives Alteric the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Alteric)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 3, Earth: 3, Fire: 2, Dark: 5, Wild: 0 })
    })

    it('gives Johrus the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Johrus)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 1, Wind: 3, Earth: 3, Fire: 3, Dark: 5, Wild: 0 })
    })

    it('gives Dorvid the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Dorvid)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 3, Wind: 3, Earth: 2, Fire: 2, Dark: 5, Wild: 0 })
    })

    it('gives Jharuk the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Jharuk)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 1, Earth: 3, Fire: 4, Dark: 5, Wild: 0 })
    })

    it('gives Morkka the starting runes of his hero card, with 2 Wild runes (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Morkka)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 2, Earth: 2, Fire: 2, Dark: 5, Wild: 2 })
        expect(charMap.get(CharacterName.Morkka)?.heroClass).toBeNull()
    })

    it('gives Yollannii the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Yollannii)?.runes ?? []).map((rune) => [
                rune.type,
                rune.count
            ])
        )
        expect(counts).toEqual({ Water: 4, Wind: 2, Earth: 2, Fire: 2, Dark: 5, Wild: 0 })
    })

    it('gives Vorkal the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Vorkal)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 3, Wind: 3, Earth: 2, Fire: 2, Dark: 5, Wild: 0 })
    })

    it('gives Didre the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Didre)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 1, Wind: 2, Earth: 4, Fire: 3, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Didre)?.heroClass).toBe('Warrior')
    })

    it('gives Ymir the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Ymir)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 4, Wind: 2, Earth: 2, Fire: 2, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Ymir)?.heroClass).toBe('Vitner Weaver')
    })

    it('gives Einar the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Einar)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 1, Earth: 4, Fire: 3, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Einar)?.heroClass).toBe('Rogue')
    })

    it('gives Hjordis the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Hjordis)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 2, Earth: 3, Fire: 3, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Hjordis)?.heroClass).toBe('Ranger')
    })

    it('gives Nanna the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Nanna)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 2, Earth: 3, Fire: 3, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Nanna)?.heroClass).toBe('Rogue')
    })

    it('gives Ulf the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Ulf)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 1, Wind: 3, Earth: 3, Fire: 3, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Ulf)?.heroClass).toBe('Warlord')
    })

    it('gives Lagertha the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Lagertha)?.runes ?? []).map((rune) => [
                rune.type,
                rune.count
            ])
        )
        expect(counts).toEqual({ Water: 1, Wind: 3, Earth: 4, Fire: 2, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Lagertha)?.heroClass).toBe('Ranger')
    })

    it('gives Njord the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Njord)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 3, Wind: 3, Earth: 2, Fire: 2, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Njord)?.heroClass).toBe('Dimwalker')
    })

    it('gives Luriele the starting runes of her hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Luriele)?.runes ?? []).map((rune) => [rune.type, rune.count])
        )
        expect(counts).toEqual({ Water: 2, Wind: 3, Earth: 3, Fire: 2, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Luriele)?.heroClass).toBe('Sentinel')
    })

    it('gives Omenspeaker the starting runes of his hero card (#88)', () => {
        const counts = Object.fromEntries(
            (charMap.get(CharacterName.Omenspeaker)?.runes ?? []).map((rune) => [
                rune.type,
                rune.count
            ])
        )
        expect(counts).toEqual({ Water: 3, Wind: 2, Earth: 2, Fire: 3, Dark: 5, Wild: 0 })
        expect(charMap.get(CharacterName.Omenspeaker)?.heroClass).toBe('Bard')
    })

    it('spells Hjalmar right', () => {
        expect(charMap.get(CharacterName.Hjalmar)?.slug).toBe('hjalmar')
        expect(Object.values(CharacterName)).not.toContain('Hjalamr')
    })

    it('keeps the bags of the core and Lost Stories heroes, and has none yet for the others', () => {
        for (const hero of DEFAULT_CHARACTERS) {
            if (NO_BAG_YET.includes(hero.box) && !BAG_FROM_CARD.includes(hero.name))
                expect(hero.runes, hero.name).toBeNull()
            else expect(hero.runes?.length, hero.name).toBe(6)
        }
    })
})
