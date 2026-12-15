import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import {
    BACK_IN_THE_GAME_HEALTH,
    backInTheGame,
    canResetTracks,
    changeChroniclePoints,
    changeHealth,
    healthOf,
    isDefeated,
    loseHealth,
    MAX_CHRONICLE_POINTS,
    maxHealthOf,
    resetTracks,
    setMaxHealth,
    type HeroTracks
} from './health'

const hero = (changes: Partial<HeroTracks> = {}): HeroTracks => ({
    template: null,
    maxHealth: null,
    health: null,
    chroniclePoints: 0,
    ...changes
})

describe('health and Chronicle points', () => {
    it('tracks no health while the max health is unknown', () => {
        const unknown = hero()
        expect(maxHealthOf(unknown)).toBeNull()
        expect(healthOf(unknown)).toBeNull()
        expect(changeHealth(unknown, -1)).toBe(unknown)
        expect(changeHealth(unknown, 1)).toBe(unknown)
        expect(isDefeated(unknown)).toBe(false)
    })

    it('starts at the max health once it is set (R p.9)', () => {
        const set = setMaxHealth(hero(), 9)
        expect(maxHealthOf(set)).toBe(9)
        expect(healthOf(set)).toBe(9)
    })

    it('takes the max health from the catalog, and a value the players set wins', () => {
        const catalog = { [CharacterName.Kattly]: 9 }
        const kattly = hero({ template: CharacterName.Kattly })
        expect(maxHealthOf(kattly, catalog)).toBe(9)
        expect(healthOf(kattly, catalog)).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Volgr }), catalog)).toBeNull()
        const typed = setMaxHealth(kattly, 7)
        expect(maxHealthOf(typed, catalog)).toBe(7)
        expect(healthOf(typed, catalog)).toBe(7)
    })

    it('takes only a whole max health from 1 to 12, the top of the track (R p.7)', () => {
        const start = hero()
        expect(setMaxHealth(start, 0)).toBe(start)
        expect(setMaxHealth(start, 13)).toBe(start)
        expect(setMaxHealth(start, 7.5)).toBe(start)
        expect(maxHealthOf(setMaxHealth(start, 1))).toBe(1)
        expect(maxHealthOf(setMaxHealth(start, 12))).toBe(12)
    })

    it('loses and gains health within 0 and the max health (R p.12)', () => {
        let tracked = setMaxHealth(hero(), 3)
        tracked = changeHealth(tracked, -1)
        expect(healthOf(tracked)).toBe(2)
        tracked = changeHealth(changeHealth(tracked, 1), 1)
        expect(healthOf(tracked)).toBe(3)
        // At the max, a gain stops at the limit: no change.
        expect(changeHealth(tracked, 1)).toBe(tracked)
        tracked = changeHealth(changeHealth(changeHealth(tracked, -1), -1), -1)
        expect(healthOf(tracked)).toBe(0)
        expect(changeHealth(tracked, -1)).toBe(tracked)
    })

    it('brings the health down to a lower max health, and keeps it under a higher one', () => {
        const hurt = changeHealth(changeHealth(setMaxHealth(hero(), 9), -1), -1)
        expect(healthOf(setMaxHealth(hurt, 5))).toBe(5)
        expect(healthOf(setMaxHealth(hurt, 11))).toBe(7)
        // A hero at full health that never lost any follows the max health.
        expect(healthOf(setMaxHealth(setMaxHealth(hero(), 9), 11))).toBe(11)
    })

    it('keeps a hero healed back to the max at max health, so a later max health follows', () => {
        const healed = changeHealth(changeHealth(setMaxHealth(hero(), 9), -1), 1)
        expect(healed.health).toBeNull()
        expect(healthOf(setMaxHealth(healed, 11))).toBe(11)
    })

    it('gives no health to a defeated hero: only Back in the game brings the hero back (R p.33)', () => {
        let down = setMaxHealth(hero(), 2)
        down = changeHealth(changeHealth(down, -1), -1)
        expect(isDefeated(down)).toBe(true)
        expect(changeHealth(down, 1)).toBe(down)
    })

    it('gains and loses Chronicle points within 0 and 12 (R p.12)', () => {
        const start = hero()
        expect(changeChroniclePoints(start, -1)).toBe(start)
        let points = start
        for (let i = 0; i < 14; i++) points = changeChroniclePoints(points, 1)
        expect(points.chroniclePoints).toBe(MAX_CHRONICLE_POINTS)
        expect(MAX_CHRONICLE_POINTS).toBe(12)
        expect(changeChroniclePoints(points, 1)).toBe(points)
        expect(changeChroniclePoints(points, -1).chroniclePoints).toBe(11)
    })

    it('tracks Chronicle points while the max health is unknown', () => {
        expect(changeChroniclePoints(hero(), 1).chroniclePoints).toBe(1)
    })

    it('defeats a hero at 0 health, and brings the hero back with 6 health (R p.33)', () => {
        const alive = setMaxHealth(hero(), 9)
        expect(isDefeated(alive)).toBe(false)
        expect(backInTheGame(alive)).toBe(alive)
        let down = alive
        for (let i = 0; i < 9; i++) down = changeHealth(down, -1)
        expect(isDefeated(down)).toBe(true)
        const back = backInTheGame(down)
        expect(BACK_IN_THE_GAME_HEALTH).toBe(6)
        expect(healthOf(back)).toBe(6)
        expect(isDefeated(back)).toBe(false)
    })

    it('brings a defeated hero back with 6 health whatever the max health (R p.33)', () => {
        let small = setMaxHealth(hero(), 4)
        for (let i = 0; i < 4; i++) small = changeHealth(small, -1)
        const back = backInTheGame(small)
        expect(healthOf(back)).toBe(6)
        // Above the max health, a gain changes nothing and a loss takes 1.
        expect(changeHealth(back, 1)).toBe(back)
        expect(healthOf(changeHealth(back, -1))).toBe(5)
    })

    it('puts health back to the max and Chronicle points to 0 for a new adventure (R p.9, p.33)', () => {
        const played = changeChroniclePoints(changeHealth(setMaxHealth(hero(), 9), -1), 1)
        expect(canResetTracks(played)).toBe(true)
        const reset = resetTracks(played)
        expect(healthOf(reset)).toBe(9)
        expect(reset.chroniclePoints).toBe(0)
        expect(canResetTracks(reset)).toBe(false)
        expect(resetTracks(reset)).toBe(reset)
    })

    it('has nothing to reset for a hero at full health with no Chronicle point', () => {
        const fresh = setMaxHealth(hero(), 9)
        expect(canResetTracks(fresh)).toBe(false)
        expect(resetTracks(fresh)).toBe(fresh)
        // Lost, then gained back: still full.
        const healed = changeHealth(changeHealth(fresh, -1), 1)
        expect(canResetTracks(healed)).toBe(false)
        expect(canResetTracks(hero({ chroniclePoints: 2 }))).toBe(true)
        expect(resetTracks(hero({ chroniclePoints: 2 })).chroniclePoints).toBe(0)
    })
})

describe('a loss of several health at once', () => {
    it('loses each health, and stops at 0: the hero is defeated (R p.12, p.27)', () => {
        const nine = hero({ maxHealth: 9 })
        expect(healthOf(loseHealth(nine, 3))).toBe(6)
        const low = hero({ maxHealth: 9, health: 2 })
        const lost = loseHealth(low, 5)
        expect(healthOf(lost)).toBe(0)
        expect(isDefeated(lost)).toBe(true)
    })

    it('changes nothing for a loss of 0, a defeated hero or an unknown max health', () => {
        const nine = hero({ maxHealth: 9 })
        expect(loseHealth(nine, 0)).toBe(nine)
        const defeated = hero({ maxHealth: 9, health: 0 })
        expect(loseHealth(defeated, 2)).toBe(defeated)
        const unknown = hero()
        expect(loseHealth(unknown, 2)).toBe(unknown)
    })

    it('loses from 6 for a hero back in the game above a max health of 5 (R p.33)', () => {
        const back = hero({ maxHealth: 5, health: 6 })
        expect(healthOf(loseHealth(back, 1))).toBe(5)
    })
})

describe('max health catalog', () => {
    it('knows the max health of the core heroes from their hero cards', () => {
        const of = (name: CharacterName) => maxHealthOf(hero({ template: name }))
        expect(of(CharacterName.Lydana)).toBe(8)
        expect(of(CharacterName.Kattly)).toBe(9)
        expect(of(CharacterName.Felerion)).toBe(10)
        expect(of(CharacterName.Briya)).toBe(10)
        expect(of(CharacterName.Maelling)).toBe(10)
        expect(of(CharacterName.Volgr)).toBe(11)
        expect(of(CharacterName.Sigge)).toBe(9)
        expect(maxHealthOf(hero())).toBeNull()
    })

    it('knows the max health of Ivor, the first Lost Stories hero confirmed by his card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Ivor }))).toBe(10)
        // A value the players set still wins over the catalog.
        expect(maxHealthOf(hero({ template: CharacterName.Ivor, maxHealth: 8 }))).toBe(8)
    })

    it('knows the max health of Snorri from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Snorri }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Snorri, maxHealth: 11 }))).toBe(11)
    })

    it('knows the max health of Ketil from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Ketil }))).toBe(8)
        expect(maxHealthOf(hero({ template: CharacterName.Ketil, maxHealth: 10 }))).toBe(10)
    })

    it('knows the max health of Iona from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Iona }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Iona, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Dora from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Dora }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Dora, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Tolgjar from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Tolgjar }))).toBe(8)
        expect(maxHealthOf(hero({ template: CharacterName.Tolgjar, maxHealth: 10 }))).toBe(10)
    })

    it('knows the max health of Mell from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Mell }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Mell, maxHealth: 10 }))).toBe(10)
    })

    it('knows the max health of Mordhan from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Mordhan }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Mordhan, maxHealth: 12 }))).toBe(12)
    })

    it('knows the max health of Agnarbork from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Agnarbork }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Agnarbork, maxHealth: 6 }))).toBe(6)
    })

    it('knows the max health of Hjalmar from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Hjalmar }))).toBe(11)
        expect(maxHealthOf(hero({ template: CharacterName.Hjalmar, maxHealth: 9 }))).toBe(9)
    })

    it('knows the max health of Waldkarl from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Waldkarl }))).toBe(10)
        expect(maxHealthOf(hero({ template: CharacterName.Waldkarl, maxHealth: 8 }))).toBe(8)
    })

    it('knows the max health of Yrvvi from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Yrvvi }))).toBe(10)
        expect(maxHealthOf(hero({ template: CharacterName.Yrvvi, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Valvoja from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Valvoja }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Valvoja, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Morkka from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Morkka }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Morkka, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Yollannii from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Yollannii }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Yollannii, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Vorkal from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Vorkal }))).toBe(8)
        expect(maxHealthOf(hero({ template: CharacterName.Vorkal, maxHealth: 6 }))).toBe(6)
    })

    it('knows the max health of Alteric from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Alteric }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Alteric, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Didre from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Didre }))).toBe(11)
        expect(maxHealthOf(hero({ template: CharacterName.Didre, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Lagertha from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Lagertha }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Lagertha, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Njord from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Njord }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Njord, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Luriele from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Luriele }))).toBe(10)
        expect(maxHealthOf(hero({ template: CharacterName.Luriele, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Omenspeaker from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Omenspeaker }))).toBe(10)
        expect(maxHealthOf(hero({ template: CharacterName.Omenspeaker, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Einar from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Einar }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Einar, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Hjordis from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Hjordis }))).toBe(8)
        expect(maxHealthOf(hero({ template: CharacterName.Hjordis, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Nanna from her hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Nanna }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Nanna, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Sigge from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Sigge }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Sigge, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Ulf from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Ulf }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Ulf, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Ymir from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Ymir }))).toBe(9)
        expect(maxHealthOf(hero({ template: CharacterName.Ymir, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Johrus from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Johrus }))).toBe(10)
        expect(maxHealthOf(hero({ template: CharacterName.Johrus, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Dorvid from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Dorvid }))).toBe(8)
        expect(maxHealthOf(hero({ template: CharacterName.Dorvid, maxHealth: 7 }))).toBe(7)
    })

    it('knows the max health of Jharuk from his hero card', () => {
        expect(maxHealthOf(hero({ template: CharacterName.Jharuk }))).toBe(10)
        expect(maxHealthOf(hero({ template: CharacterName.Jharuk, maxHealth: 7 }))).toBe(7)
    })
})
