import { CharacterName } from '../enums'

/**
 * The max health of the heroes, as their hero cards print it (R p.8): the owner's hero cards of
 * the core box, photographed on 2026-12-13, and of Ivor, Snorri, Ketil, Iona, Dora, Tolgjar, Mell,
 * Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi and Valvoja (Lost Stories), photographed on
 * 2026-12-14, and of Alteric, Dorvid, Jharuk, Morkka and Yollannii (Muspelheim), Vorkal, Ymir and
 * Johrus (Darkwoods), Didre, Lagertha, Njord, Omenspeaker, Luriele and Sigge (Westmark) and Einar,
 * Hjordis, Nanna and Ulf (Wildland), photographed on 2026-12-15 (#88). A hero not in it (another expansion hero, a custom
 * hero) has no max health until the players set one, and a value the players set always wins over
 * this catalog.
 */
export const HERO_MAX_HEALTH: Partial<Record<CharacterName, number>> = {
    [CharacterName.Agnarbork]: 9,
    [CharacterName.Alteric]: 9,
    [CharacterName.Briya]: 10,
    [CharacterName.Didre]: 11,
    [CharacterName.Dora]: 9,
    [CharacterName.Dorvid]: 8,
    [CharacterName.Einar]: 9,
    [CharacterName.Felerion]: 10,
    [CharacterName.Hjalmar]: 11,
    [CharacterName.Hjordis]: 8,
    [CharacterName.Iona]: 9,
    [CharacterName.Ivor]: 10,
    [CharacterName.Jharuk]: 10,
    [CharacterName.Johrus]: 10,
    [CharacterName.Kattly]: 9,
    [CharacterName.Ketil]: 8,
    [CharacterName.Lagertha]: 9,
    [CharacterName.Luriele]: 10,
    [CharacterName.Lydana]: 8,
    [CharacterName.Maelling]: 10,
    [CharacterName.Mell]: 9,
    [CharacterName.Mordhan]: 9,
    [CharacterName.Morkka]: 9,
    [CharacterName.Nanna]: 9,
    [CharacterName.Njord]: 9,
    [CharacterName.Omenspeaker]: 10,
    [CharacterName.Snorri]: 9,
    [CharacterName.Tolgjar]: 8,
    [CharacterName.Valvoja]: 9,
    [CharacterName.Volgr]: 11,
    [CharacterName.Vorkal]: 8,
    [CharacterName.Waldkarl]: 10,
    [CharacterName.Yollannii]: 9,
    [CharacterName.Ymir]: 9,
    [CharacterName.Ulf]: 9,
    [CharacterName.Sigge]: 9,
    [CharacterName.Yrvvi]: 10
}
