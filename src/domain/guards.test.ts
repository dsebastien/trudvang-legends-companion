import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, customCharacter } from './campaign'
import {
    canRestoreGuards,
    changeGuardHealth,
    fallenGuards,
    GUARD_HEALTH,
    hasGuards,
    isFallen,
    newGuards,
    restoreGuards,
    toggleGuard
} from './guards'

const roster = (name: CharacterName) => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster`)
    return characterFromTemplate(template)
}

/** A custom hero of the Warlord class, chosen by the players. */
const customWarlord = () => {
    const hero = customCharacter('Hakon')
    return { ...hero, progress: { ...hero.progress, heroClass: 'Warlord' } }
}

describe('guards of the Warlord', () => {
    it('belong to every hero of the Warlord class, and to no other class (WL p.4)', () => {
        expect(hasGuards(roster(CharacterName.Ulf))).toBe(true)
        expect(hasGuards(customWarlord())).toBe(true)
        expect(hasGuards(roster(CharacterName.Volgr))).toBe(false)
        expect(hasGuards(customCharacter('Ulf'))).toBe(false)
        // Ulf with another class chosen by the players is no longer a Warlord.
        const ulf = roster(CharacterName.Ulf)
        expect(hasGuards({ ...ulf, progress: { ...ulf.progress, heroClass: 'Warrior' } })).toBe(
            false
        )
    })

    it('start as 2 guards with 5 health, refreshed', () => {
        expect(GUARD_HEALTH).toBe(5)
        const fresh = [
            { health: 5, exhausted: false },
            { health: 5, exhausted: false }
        ]
        expect(newGuards()).toEqual(fresh)
        expect(roster(CharacterName.Ulf).guards).toEqual(fresh)
        expect(customCharacter('Astrid').guards).toEqual(fresh)
    })

    it('go from 0 to 5 health: a gain stops at 5 and a loss at 0', () => {
        let ulf = roster(CharacterName.Ulf)
        expect(changeGuardHealth(ulf, 0, 1)).toBe(ulf)
        for (let health = 4; health >= 0; health--) {
            ulf = changeGuardHealth(ulf, 0, -1)
            expect(ulf.guards[0]?.health).toBe(health)
        }
        expect(changeGuardHealth(ulf, 0, -1)).toBe(ulf)
        // The other guard does not move.
        expect(ulf.guards[1]).toEqual({ health: 5, exhausted: false })
    })

    it('fall at 0 health, on the exhausted side (WL p.4)', () => {
        let ulf = roster(CharacterName.Ulf)
        for (let tap = 0; tap < 5; tap++) ulf = changeGuardHealth(ulf, 1, -1)
        expect(ulf.guards[1]).toEqual({ health: 0, exhausted: true })
        expect(isFallen({ health: 0, exhausted: true })).toBe(true)
        expect(isFallen({ health: 1, exhausted: true })).toBe(false)
        expect(fallenGuards(ulf)).toBe(1)
        for (let tap = 0; tap < 5; tap++) ulf = changeGuardHealth(ulf, 0, -1)
        expect(fallenGuards(ulf)).toBe(2)
    })

    it('gain health from 0, for a feat that revives: the guard stays exhausted', () => {
        let ulf = roster(CharacterName.Ulf)
        for (let tap = 0; tap < 5; tap++) ulf = changeGuardHealth(ulf, 0, -1)
        ulf = changeGuardHealth(ulf, 0, 1)
        expect(ulf.guards[0]).toEqual({ health: 1, exhausted: true })
        expect(fallenGuards(ulf)).toBe(0)
    })

    it('flip between refreshed and exhausted, but a fallen guard stays exhausted', () => {
        let ulf = roster(CharacterName.Ulf)
        ulf = toggleGuard(ulf, 1)
        expect(ulf.guards[1]).toEqual({ health: 5, exhausted: true })
        ulf = toggleGuard(ulf, 1)
        expect(ulf.guards[1]).toEqual({ health: 5, exhausted: false })
        for (let tap = 0; tap < 5; tap++) ulf = changeGuardHealth(ulf, 1, -1)
        expect(toggleGuard(ulf, 1)).toBe(ulf)
    })

    it('do not move for a hero of another class', () => {
        const volgr = roster(CharacterName.Volgr)
        expect(changeGuardHealth(volgr, 0, -1)).toBe(volgr)
        expect(toggleGuard(volgr, 0)).toBe(volgr)
    })

    it('come back to 5 health, refreshed, at the end of the adventure', () => {
        let ulf = roster(CharacterName.Ulf)
        expect(restoreGuards(ulf)).toBe(ulf)
        expect(canRestoreGuards(ulf)).toBe(false)
        for (let tap = 0; tap < 5; tap++) ulf = changeGuardHealth(ulf, 0, -1)
        ulf = toggleGuard(ulf, 1)
        expect(canRestoreGuards(ulf)).toBe(true)
        expect(restoreGuards(ulf).guards).toEqual(newGuards())
        // The hidden guards of a hero who is no longer a Warlord come back too, so a hero who is
        // a Warlord again shows no old damage.
        const before = { ...ulf, progress: { ...ulf.progress, heroClass: 'Warrior' } }
        expect(canRestoreGuards(before)).toBe(true)
        expect(restoreGuards(before).guards).toEqual(newGuards())
    })
})
