import { CharacterName, RuneType } from '../enums'

/**
 * Feat catalog of Trudvang Legends. Sources: the official rulebook and FAQ, the CMON Kickstarter
 * class spotlights, and the owner's Level I feat cards of Volgr, Maelling, the Warrior and the
 * Ranger (photographed on 2026-12-12). The catalog holds the name, the type and the rune slots of
 * a card, never its text. A null entry is not confirmed by a source: the app shows a placeholder,
 * and players can type the name from their card.
 */

export type FeatType = 'Skill' | 'Attack' | 'Block'

/** A rune slot of a feat card: one rune type, or two for a dual slot (either rune fits). */
export type RuneSlot = readonly [RuneType] | readonly [RuneType, RuneType]

/** A Level I feat card: its name, its type and its rune slots. */
export type FeatCard = {
    name: string
    type: FeatType
    slots: readonly RuneSlot[]
}

export type ClassFeats = {
    /** The 4 class feats every hero of the class starts with, at Level I (2 cards, 2 copies each). */
    feats: (FeatCard | null)[]
    /** The 2 Ultimate feats of the class. */
    ultimates: (string | null)[]
}

export type HeroFeats = {
    heroClass: string | null
    /** The 4 feats of the hero, at Level I. */
    feats: (FeatCard | null)[]
}

const { Earth, Fire, Water, Wind } = RuneType

/** The one order of the runes inside a dual slot, so every card reads the same way. */
const DUAL_SLOT_ORDER: readonly RuneType[] = [Earth, Fire, Water, Wind]

const ordered = (slot: RuneSlot): RuneSlot =>
    slot.length === 2 && DUAL_SLOT_ORDER.indexOf(slot[0]) > DUAL_SLOT_ORDER.indexOf(slot[1])
        ? [slot[1], slot[0]]
        : slot

const card = (name: string, type: FeatType, ...slots: RuneSlot[]): FeatCard => ({
    name,
    type,
    slots: slots.map(ordered)
})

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

const crush = card('Crush', 'Attack', [Fire], [Fire, Wind])
const defense = card('Defense', 'Block', [Earth], [Earth, Fire])
const quickShot = card('Quick Shot', 'Attack', [Earth], [Fire])
const dodge = card('Dodge', 'Block', [Earth], [Earth, Wind])

/** Class feats from the photographed cards. The Ultimate feats are not known yet. */
export const CLASS_FEATS: Partial<Record<string, ClassFeats>> = {
    Ranger: { feats: [quickShot, quickShot, dodge, dodge], ultimates: [null, null] },
    Warrior: { feats: [crush, crush, defense, defense], ultimates: [null, null] }
}

/**
 * Classes confirmed by the CMON Kickstarter class spotlights (2019) for the heroes of the core box.
 * The feats of Volgr and Maelling come from the photographed cards. No source gives the final feat
 * names of the other heroes reliably (the 2019 names differ from the rulebook examples), so they stay
 * null and players type them from their cards.
 */
export const HERO_FEATS: Partial<Record<CharacterName, HeroFeats>> = {
    [CharacterName.Briya]: { heroClass: 'Rogue', feats: [null, null, null, null] },
    [CharacterName.Felerion]: { heroClass: 'Bard', feats: [null, null, null, null] },
    [CharacterName.Kattly]: { heroClass: 'Vitner Weaver', feats: [null, null, null, null] },
    [CharacterName.Lydana]: { heroClass: 'Dimwalker', feats: [null, null, null, null] },
    [CharacterName.Maelling]: {
        heroClass: 'Ranger',
        feats: [
            card('Mighty Shot', 'Skill', [Earth], [Earth, Wind]),
            card('Tracking', 'Skill', [Fire, Water], [Fire, Water]),
            card('Crippling Shot', 'Attack', [Wind], [Earth, Wind]),
            card('Focus', 'Skill', [Water], [Earth])
        ]
    },
    [CharacterName.Volgr]: {
        heroClass: 'Warrior',
        feats: [
            card('Shield Bash', 'Attack', [Fire, Water], [Fire, Water]),
            card('Sacrifice', 'Attack', [Water], [Earth, Water]),
            card('Parry', 'Block', [Wind], [Earth]),
            card('Shieldwall', 'Skill', [Earth, Fire], [Earth, Fire])
        ]
    }
}
