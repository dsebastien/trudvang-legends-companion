import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import { CLASS_FEATS, HERO_FEATS, type FeatLevels } from './feats'

const heroFeats = (hero: CharacterName): FeatLevels[] =>
    (HERO_FEATS[hero]?.feats ?? []).filter((item): item is FeatLevels => item !== null)

/** Every distinct feat of the catalog (a class feat has 2 copies: it counts once). */
const allFeats = (): FeatLevels[] => [
    ...new Set(
        [
            ...Object.values(HERO_FEATS).flatMap((hero) => hero.feats),
            ...Object.values(CLASS_FEATS).flatMap((cls) => cls?.feats ?? [])
        ].filter((item): item is FeatLevels => item !== null)
    )
]

describe('feat catalog data', () => {
    it('holds 4 feats at 3 levels for Volgr, Maelling and Felerion, and for 3 classes', () => {
        for (const hero of [CharacterName.Volgr, CharacterName.Maelling, CharacterName.Felerion])
            expect(heroFeats(hero)).toHaveLength(4)
        expect(Object.keys(CLASS_FEATS).sort()).toEqual(['Bard', 'Ranger', 'Warrior'])
        for (const cls of Object.values(CLASS_FEATS)) {
            expect(cls?.feats.filter((item) => item !== null)).toHaveLength(4)
            expect(cls?.ultimates.filter((item) => item !== null)).toHaveLength(2)
        }
    })

    it('names the cards "<feat>", "<feat> II" and "Legendary <feat>", and the Ultimate cards', () => {
        for (const feat of allFeats()) {
            expect(feat.II.name).toBe(`${feat.I.name} II`)
            expect(feat.Legendary.name).toBe(`Legendary ${feat.I.name}`)
        }
        for (const cls of Object.values(CLASS_FEATS))
            for (const card of cls?.ultimates ?? []) expect(card?.name).toMatch(/^Ultimate /)
    })

    it('gives 3 slots to 9 Legendary cards, and keeps the slots of Level I at Level II', () => {
        const feats = allFeats()
        expect(feats.filter((feat) => feat.Legendary.slots.length === 3)).toHaveLength(9)
        for (const feat of feats) {
            expect(feat.II.slots).toEqual(feat.I.slots)
            expect(feat.I.slots.length).toBeGreaterThanOrEqual(2)
        }
    })

    it('gives every Ultimate card 3 dual slots', () => {
        for (const cls of Object.values(CLASS_FEATS))
            for (const card of cls?.ultimates ?? [])
                expect(card?.slots.map((slot) => slot.length)).toEqual([2, 2, 2])
    })
})
