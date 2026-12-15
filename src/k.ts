import { Box, CharacterName, RuneType } from './enums'
import type { Character } from './types'

/*
 * The roster: every hero of the core box and of the expansions, with the box and the class.
 * The classes of the core heroes come from the CMON Kickstarter class spotlights (2019) and the
 * hero cards. The rules pages of Westmark, Wildland and Darkwoods give the class of Sigge,
 * Luriele, Ulf and Johrus, and the hero cards of the 13 Lost Stories heroes (Ivor, Snorri, Ketil,
 * Iona, Dora, Tolgjar, Mell, Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi and Valvoja) give
 * theirs; the classes of the heroes of Westmark, Wildland, Darkwoods and Muspelheim come from a fan
 * list of 2019 (#88). The starting runes of the core heroes come from their cards. The bags of the
 * Lost Stories heroes come from the original Rune Draw app; the hero cards of all 13 (photographed
 * on 2026-12-14) confirm every one of them. The hero cards of Alteric, Dorvid, Jharuk, Morkka and
 * Yollannii (Muspelheim), of Vorkal, Ymir and Johrus (Darkwoods), of Didre, of Lagertha, of Njord,
 * of Omenspeaker, of Luriele and of Sigge (Westmark) and of Einar, of Hjordis, of Nanna and of Ulf (Wildland), photographed on 2026-12-15,
 * give their bags, and the classes of all but Morkka. Every roster hero has a bag from a card; only a
 * custom hero starts without one.
 */

const lydana: Character = {
    name: CharacterName.Lydana,
    slug: CharacterName.Lydana.toLowerCase(),
    box: Box.Core,
    heroClass: 'Dimwalker',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 3 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const maelling: Character = {
    name: CharacterName.Maelling,
    slug: CharacterName.Maelling.toLowerCase(),
    box: Box.Core,
    heroClass: 'Ranger',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const kattly: Character = {
    name: CharacterName.Kattly,
    slug: CharacterName.Kattly.toLowerCase(),
    box: Box.Core,
    heroClass: 'Vitner Weaver',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 4 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const briya: Character = {
    name: CharacterName.Briya,
    slug: CharacterName.Briya.toLowerCase(),
    box: Box.Core,
    heroClass: 'Rogue',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const volgr: Character = {
    name: CharacterName.Volgr,
    slug: CharacterName.Volgr.toLowerCase(),
    box: Box.Core,
    heroClass: 'Warrior',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 4 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const felerion: Character = {
    name: CharacterName.Felerion,
    slug: CharacterName.Felerion.toLowerCase(),
    box: Box.Core,
    heroClass: 'Bard',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 4 },
        { type: RuneType.Fire, count: 1 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const ketil: Character = {
    name: CharacterName.Ketil,
    slug: CharacterName.Ketil.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Dimwalker',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 3 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const valvoja: Character = {
    name: CharacterName.Valvoja,
    slug: CharacterName.Valvoja.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Dimwalker',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 3 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 1 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const mordhan: Character = {
    name: CharacterName.Mordhan,
    slug: CharacterName.Mordhan.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Bard',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 4 },
        { type: RuneType.Fire, count: 1 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const dora: Character = {
    name: CharacterName.Dora,
    slug: CharacterName.Dora.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Bard',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const snorri: Character = {
    name: CharacterName.Snorri,
    slug: CharacterName.Snorri.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Rogue',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const agnarbork: Character = {
    name: CharacterName.Agnarbork,
    slug: CharacterName.Agnarbork.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Rogue',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 1 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const mell: Character = {
    name: CharacterName.Mell,
    slug: CharacterName.Mell.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Warrior',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 4 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const hjalmar: Character = {
    name: CharacterName.Hjalmar,
    slug: CharacterName.Hjalmar.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Warrior',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 4 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const waldkarl: Character = {
    name: CharacterName.Waldkarl,
    slug: CharacterName.Waldkarl.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Warrior',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 4 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The starting runes match his hero card (#88). */
const ivor: Character = {
    name: CharacterName.Ivor,
    slug: CharacterName.Ivor.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Ranger',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const yrvvi: Character = {
    name: CharacterName.Yrvvi,
    slug: CharacterName.Yrvvi.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Ranger',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const iona: Character = {
    name: CharacterName.Iona,
    slug: CharacterName.Iona.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Vitner Weaver',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 4 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 1 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const tolgjar: Character = {
    name: CharacterName.Tolgjar,
    slug: CharacterName.Tolgjar.toLowerCase(),
    box: Box.LostStories,
    heroClass: 'Vitner Weaver',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 4 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 1 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const didre: Character = {
    name: CharacterName.Didre,
    slug: CharacterName.Didre.toLowerCase(),
    box: Box.Westmark,
    heroClass: 'Warrior',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const lagertha: Character = {
    name: CharacterName.Lagertha,
    slug: CharacterName.Lagertha.toLowerCase(),
    box: Box.Westmark,
    heroClass: 'Ranger',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const njord: Character = {
    name: CharacterName.Njord,
    slug: CharacterName.Njord.toLowerCase(),
    box: Box.Westmark,
    heroClass: 'Dimwalker',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 3 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const omenspeaker: Character = {
    name: CharacterName.Omenspeaker,
    slug: CharacterName.Omenspeaker.toLowerCase(),
    box: Box.Westmark,
    heroClass: 'Bard',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 3 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const luriele: Character = {
    name: CharacterName.Luriele,
    slug: CharacterName.Luriele.toLowerCase(),
    box: Box.Westmark,
    heroClass: 'Sentinel',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const sigge: Character = {
    name: CharacterName.Sigge,
    slug: CharacterName.Sigge.toLowerCase(),
    box: Box.Westmark,
    heroClass: 'Warlock',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 3 },
        { type: RuneType.Earth, count: 1 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const westmark: Character[] = [sigge, luriele, lagertha, didre, njord, omenspeaker]

/** The class and the starting runes match his hero card (#88). */
const einar: Character = {
    name: CharacterName.Einar,
    slug: CharacterName.Einar.toLowerCase(),
    box: Box.Wildland,
    heroClass: 'Rogue',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 4 },
        { type: RuneType.Wind, count: 1 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const hjordis: Character = {
    name: CharacterName.Hjordis,
    slug: CharacterName.Hjordis.toLowerCase(),
    box: Box.Wildland,
    heroClass: 'Ranger',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const nanna: Character = {
    name: CharacterName.Nanna,
    slug: CharacterName.Nanna.toLowerCase(),
    box: Box.Wildland,
    heroClass: 'Rogue',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const ulf: Character = {
    name: CharacterName.Ulf,
    slug: CharacterName.Ulf.toLowerCase(),
    box: Box.Wildland,
    heroClass: 'Warlord',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const wildland: Character[] = [ulf, einar, nanna, hjordis]

/** The class and the starting runes match his hero card (#88). */
const vorkal: Character = {
    name: CharacterName.Vorkal,
    slug: CharacterName.Vorkal.toLowerCase(),
    box: Box.Darkwoods,
    heroClass: 'Dimwalker',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 3 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const johrus: Character = {
    name: CharacterName.Johrus,
    slug: CharacterName.Johrus.toLowerCase(),
    box: Box.Darkwoods,
    heroClass: 'Demon Hunter',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 1 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 3 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const ymir: Character = {
    name: CharacterName.Ymir,
    slug: CharacterName.Ymir.toLowerCase(),
    box: Box.Darkwoods,
    heroClass: 'Vitner Weaver',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 4 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const darkwoods: Character[] = [johrus, vorkal, ymir]

/** The class and the starting runes match his hero card (#88). */
const alteric: Character = {
    name: CharacterName.Alteric,
    slug: CharacterName.Alteric.toLowerCase(),
    box: Box.Muspelheim,
    heroClass: 'Bard',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const dorvid: Character = {
    name: CharacterName.Dorvid,
    slug: CharacterName.Dorvid.toLowerCase(),
    box: Box.Muspelheim,
    heroClass: 'Bard',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 3 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 3 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/** The class and the starting runes match his hero card (#88). */
const jharuk: Character = {
    name: CharacterName.Jharuk,
    slug: CharacterName.Jharuk.toLowerCase(),
    box: Box.Muspelheim,
    heroClass: 'Warrior',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 3 },
        { type: RuneType.Wind, count: 1 },
        { type: RuneType.Fire, count: 4 },
        { type: RuneType.Wild, count: 0 }
    ]
}

/**
 * The starting runes match his hero card (#88). He is the first hero with Wild runes in his bag
 * (2). The card shows the wild class icon: he has no class of his own, the players choose one for
 * him (MU p.4).
 */
const morkka: Character = {
    name: CharacterName.Morkka,
    slug: CharacterName.Morkka.toLowerCase(),
    box: Box.Muspelheim,
    heroClass: null,
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 2 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 2 }
    ]
}

/** The class and the starting runes match her hero card (#88). */
const yollannii: Character = {
    name: CharacterName.Yollannii,
    slug: CharacterName.Yollannii.toLowerCase(),
    box: Box.Muspelheim,
    heroClass: 'Vitner Weaver',
    runes: [
        { type: RuneType.Dark, count: 5 },
        { type: RuneType.Water, count: 4 },
        { type: RuneType.Earth, count: 2 },
        { type: RuneType.Wind, count: 2 },
        { type: RuneType.Fire, count: 2 },
        { type: RuneType.Wild, count: 0 }
    ]
}

const muspelheim: Character[] = [jharuk, dorvid, yollannii, alteric, morkka]

export const DEFAULT_CHARACTERS: Character[] = [
    lydana,
    maelling,
    kattly,
    briya,
    volgr,
    felerion,
    ketil,
    valvoja,
    mordhan,
    dora,
    snorri,
    agnarbork,
    mell,
    hjalmar,
    waldkarl,
    ivor,
    yrvvi,
    iona,
    tolgjar,
    ...westmark,
    ...wildland,
    ...darkwoods,
    ...muspelheim
]

/** The boxes of the roster, in the order the roster shows them. */
export const BOXES: Box[] = Object.values(Box)

export const charMap = new Map(
    DEFAULT_CHARACTERS.map((character) => [character.name, character] as const)
)

export const runeOrder = [
    RuneType.Wild,
    RuneType.Earth,
    RuneType.Fire,
    RuneType.Water,
    RuneType.Wind,
    RuneType.Dark
]
