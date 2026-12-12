import { CharacterName } from '../enums'

/**
 * Feat catalog of Trudvang Legends. Sources: the official rulebook and FAQ, and the CMON
 * Kickstarter class spotlights. A null name is not confirmed by a source: the app shows a
 * placeholder, and players can type the name from their card.
 */

export type ClassFeats = {
    /** The 4 class feats every hero of the class starts with, at Level I. */
    feats: (string | null)[]
    /** The 2 Ultimate feats of the class. */
    ultimates: (string | null)[]
}

export type HeroFeats = {
    heroClass: string | null
    /** The 4 feats of the hero, at Level I. */
    feats: (string | null)[]
}

/** The classes of the core box, and the expansion classes the Wildland and Westmark rules name. */
export const CLASSES = [
    'Bard',
    'Dimwalker',
    'Ranger',
    'Rogue',
    'Vitner Weaver',
    'Warlock',
    'Warlord',
    'Warrior',
    'Sentinel'
] as const

export const CLASS_FEATS: Partial<Record<string, ClassFeats>> = {}

/**
 * Classes confirmed by the CMON Kickstarter class spotlights (2019) for the heroes of the core box.
 * No source gives the final feat names reliably (the 2019 names differ from the rulebook examples),
 * so the names stay null and players type them from their cards.
 */
export const HERO_FEATS: Partial<Record<CharacterName, HeroFeats>> = {
    [CharacterName.Briya]: { heroClass: 'Rogue', feats: [null, null, null, null] },
    [CharacterName.Felerion]: { heroClass: 'Bard', feats: [null, null, null, null] },
    [CharacterName.Kattly]: { heroClass: 'Vitner Weaver', feats: [null, null, null, null] },
    [CharacterName.Lydana]: { heroClass: 'Dimwalker', feats: [null, null, null, null] },
    [CharacterName.Maelling]: { heroClass: 'Ranger', feats: [null, null, null, null] },
    [CharacterName.Volgr]: { heroClass: 'Warrior', feats: [null, null, null, null] }
}
