import { CharacterName, RuneType } from '../enums'
import type { FeatLevel } from '../types'

/**
 * Feat catalog of Trudvang Legends. Sources: the official rulebook and FAQ, the CMON Kickstarter
 * class spotlights, and the owner's feat cards of Volgr, Maelling, Felerion, Briya, Lydana and Kattly,
 * and of the Warrior, Ranger, Bard, Rogue, Dimwalker and Vitner Weaver classes (photographed on 2026-12-12 and 2026-12-13). The catalog holds the name, the type, the
 * rune slots and the values (numbers) of a card at each level, never its text. A null entry is not
 * confirmed by a source: the app shows a placeholder, and players can type the name from their card.
 */

export type FeatType = 'Skill' | 'Attack' | 'Block'

/** A rune slot of a feat card: one rune type, or two for a dual slot (either rune fits). */
export type RuneSlot = readonly [RuneType] | readonly [RuneType, RuneType]

/**
 * The numbers printed on a card. Every field is optional: a Skill usually has none. The Fast flag
 * marks a card that is played Fast. `varies` marks a card whose value depends on a choice or a
 * condition: the numbers kept are the fixed ones, and the app shows "Varies, see the card" for the
 * rest.
 */
export type FeatValues = {
    damage?: number
    /** What the damage counts per, when it is not flat: "health lost", "Attack". */
    per?: string
    /** The number of times the damage is dealt, when it is dealt more than once. */
    times?: number
    block?: number
    /** The damage dealt to the attacker of a Block card. */
    thorns?: number
    fast?: boolean
    varies?: boolean
}

/** A feat card at one level: its name, its type, its rune slots and its values. */
export type FeatCard = {
    name: string
    type: FeatType
    slots: readonly RuneSlot[]
    values?: FeatValues
}

/** A feat at its 3 levels. The Level I card carries the name of the feat. */
export type FeatLevels = Record<FeatLevel, FeatCard>

export type ClassFeats = {
    /** The 4 class feats every hero of the class starts with (2 cards, 2 copies each). */
    feats: (FeatLevels | null)[]
    /** The 2 Ultimate cards of the class. */
    ultimates: (FeatCard | null)[]
}

export type HeroFeats = {
    heroClass: string | null
    /** The 4 feats of the hero. */
    feats: (FeatLevels | null)[]
}

const { Earth, Fire, Water, Wind } = RuneType

/** The one order of the runes inside a dual slot, so every card reads the same way. */
const DUAL_SLOT_ORDER: readonly RuneType[] = [Earth, Fire, Water, Wind]

const ordered = (slot: RuneSlot): RuneSlot =>
    slot.length === 2 && DUAL_SLOT_ORDER.indexOf(slot[0]) > DUAL_SLOT_ORDER.indexOf(slot[1])
        ? [slot[1], slot[0]]
        : slot

const card = (
    name: string,
    type: FeatType,
    slots: readonly RuneSlot[],
    values: FeatValues = {}
): FeatCard => ({ name, type, slots: slots.map(ordered), values })

/**
 * A feat at its 3 levels. Levels I and II share the same slots; the Legendary card may have
 * others. The cards are named "<name>", "<name> II" and "Legendary <name>".
 */
const feat = (
    name: string,
    type: FeatType,
    slots: readonly RuneSlot[],
    [one, two, legendary]: readonly [FeatValues, FeatValues, FeatValues],
    legendarySlots: readonly RuneSlot[] = slots
): FeatLevels => ({
    I: card(name, type, slots, one),
    II: card(`${name} II`, type, slots, two),
    Legendary: card(`Legendary ${name}`, type, legendarySlots, legendary)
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

const none: FeatValues = {}
const varies: FeatValues = { varies: true }
const threeDual = (a: RuneType, b: RuneType): RuneSlot[] => [
    [a, b],
    [a, b],
    [a, b]
]

const crush = feat(
    'Crush',
    'Attack',
    [[Fire], [Fire, Wind]],
    [{ damage: 4 }, { damage: 5 }, { damage: 6, varies: true }]
)
const defense = feat(
    'Defense',
    'Block',
    [[Earth], [Earth, Fire]],
    [{ block: 2 }, { block: 3 }, { block: 4 }],
    [[Earth], [Earth, Fire], [Earth, Fire]]
)
const quickShot = feat(
    'Quick Shot',
    'Attack',
    [[Earth], [Fire]],
    [
        { damage: 3, fast: true },
        { damage: 4, fast: true },
        { damage: 5, fast: true }
    ],
    [[Earth], [Fire], [Earth, Fire]]
)
const dodge = feat(
    'Dodge',
    'Block',
    [[Earth], [Earth, Wind]],
    [{ block: 2 }, { block: 3 }, { block: 4 }]
)
const strike = feat(
    'Strike',
    'Attack',
    [[Fire], [Fire, Wind]],
    [{ damage: 3 }, { damage: 4 }, { damage: 5 }],
    [[Fire], [Wind], [Fire, Wind]]
)
const battleChant = feat(
    'Battle Chant',
    'Block',
    [[Earth], [Earth, Water]],
    [{ block: 2 }, { block: 3 }, { block: 5 }]
)
const jump = feat(
    'Jump',
    'Block',
    [[Earth], [Earth, Water]],
    [{ block: 2 }, { block: 3 }, { block: 4 }]
)
const greatStrike = feat(
    'Great Strike',
    'Attack',
    [[Fire], [Fire]],
    [{ damage: 5 }, { damage: 5, varies: true }, { damage: 5 }],
    [[Fire], [Fire], [Earth, Fire]]
)
const healingFlood = feat(
    'Healing Flood',
    'Skill',
    [[Water], [Earth, Water]],
    [none, none, none],
    [[Water], [Earth], [Earth, Water]]
)
const soulShatter = feat(
    'Soul Shatter',
    'Attack',
    [[Fire], [Fire, Wind]],
    [{ damage: 3 }, { damage: 4 }, { damage: 6 }]
)
const vitnerBlast = feat(
    'Vitner Blast',
    'Attack',
    [[Water], [Fire, Water]],
    [{ damage: 4 }, { damage: 5, varies: true }, { damage: 6, varies: true }],
    [[Water], [Fire, Water], [Fire, Water]]
)
const mudWall = feat(
    'Mud Wall',
    'Block',
    [[Earth], [Earth, Water]],
    [{ block: 2 }, { block: 2, varies: true }, { block: 3, varies: true }]
)

/**
 * Class feats and Ultimate cards from the photographed cards: the 6 classes of the core box.
 */
export const CLASS_FEATS: Partial<Record<string, ClassFeats>> = {
    'Bard': {
        feats: [strike, strike, battleChant, battleChant],
        ultimates: [
            card('Ultimate Sonata', 'Skill', threeDual(Earth, Wind), varies),
            card('Ultimate Resting Song', 'Skill', threeDual(Earth, Wind), varies)
        ]
    },
    'Dimwalker': {
        feats: [healingFlood, healingFlood, soulShatter, soulShatter],
        ultimates: [
            card('Ultimate Healing Nova', 'Skill', threeDual(Water, Wind), varies),
            card('Ultimate Discharge', 'Skill', threeDual(Water, Wind), {
                damage: 3,
                per: 'status token',
                varies: true
            })
        ]
    },
    'Ranger': {
        feats: [quickShot, quickShot, dodge, dodge],
        ultimates: [
            card('Ultimate Multi-Shot', 'Attack', threeDual(Earth, Fire), {
                damage: 2,
                times: 3,
                varies: true
            }),
            card('Ultimate Charged Shot', 'Attack', threeDual(Earth, Water), {
                damage: 6,
                fast: true,
                varies: true
            })
        ]
    },
    'Rogue': {
        feats: [jump, jump, greatStrike, greatStrike],
        ultimates: [
            card('Ultimate Uppercut', 'Attack', threeDual(Earth, Fire), varies),
            card('Ultimate Shiv', 'Attack', threeDual(Earth, Fire), { damage: 5, varies: true })
        ]
    },
    'Vitner Weaver': {
        feats: [vitnerBlast, vitnerBlast, mudWall, mudWall],
        ultimates: [
            card('Ultimate Sustain', 'Skill', threeDual(Earth, Water), varies),
            card('Ultimate Invigoration', 'Skill', threeDual(Water, Wind), varies)
        ]
    },
    'Warrior': {
        feats: [crush, crush, defense, defense],
        ultimates: [
            card('Ultimate Charged Strike', 'Attack', threeDual(Earth, Fire), {
                damage: 3,
                per: 'Attack',
                varies: true
            }),
            card('Ultimate Charged Block', 'Block', threeDual(Earth, Fire), {
                block: 5,
                varies: true
            })
        ]
    }
}

/**
 * Classes confirmed by the CMON Kickstarter class spotlights (2019) for the heroes of the core box.
 * The feats of Volgr, Maelling and Felerion come from the photographed cards. No source gives the
 * final feat names of the other heroes reliably (the 2019 names differ from the rulebook examples),
 * so they stay null and players type them from their cards.
 */
export const HERO_FEATS: Partial<Record<CharacterName, HeroFeats>> = {
    [CharacterName.Briya]: {
        heroClass: 'Rogue',
        feats: [
            feat(
                'Energy',
                'Skill',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [none, none, none]
            ),
            feat(
                'Evasion',
                'Block',
                [[Earth], [Earth, Water]],
                [
                    { block: 2, varies: true },
                    { block: 3, varies: true },
                    { block: 4, varies: true }
                ],
                [[Earth], [Water], [Earth, Water]]
            ),
            feat(
                'Assassination',
                'Attack',
                [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                [{ damage: 2 }, { damage: 4 }, { damage: 6 }],
                threeDual(Fire, Wind)
            ),
            feat(
                'Shadowstep',
                'Attack',
                [[Wind], [Earth]],
                [
                    { damage: 2, fast: true, varies: true },
                    { damage: 3, fast: true, varies: true },
                    { damage: 4, fast: true, varies: true }
                ]
            )
        ]
    },
    [CharacterName.Felerion]: {
        heroClass: 'Bard',
        feats: [
            feat(
                "Gods' Hymn",
                'Skill',
                [[Earth], [Wind]],
                [none, none, none],
                [[Earth], [Wind], [Earth, Wind]]
            ),
            feat('Mocking Song', 'Skill', [[Earth], [Earth, Wind]], [none, none, none]),
            feat(
                'Brave Ballad',
                'Skill',
                [[Wind], [Water, Wind]],
                [none, none, none],
                [[Wind], [Earth, Wind]]
            ),
            feat(
                'Sweet Melody',
                'Skill',
                [[Water], [Water, Wind]],
                [none, none, none],
                [[Water], [Wind], [Water, Wind]]
            )
        ]
    },
    [CharacterName.Kattly]: {
        heroClass: 'Vitner Weaver',
        feats: [
            feat('Vitner Focus', 'Skill', [[Water], [Wind]], [none, none, none]),
            feat(
                'Ghost Voices',
                'Skill',
                [[Wind], [Earth, Wind]],
                [none, none, none],
                [[Wind], [Earth, Wind], [Earth]]
            ),
            feat(
                'True Sight',
                'Skill',
                [
                    [Water, Wind],
                    [Water, Wind]
                ],
                [none, none, none],
                threeDual(Water, Wind)
            ),
            feat(
                'Dark Tendrils',
                'Attack',
                [[Fire], [Water]],
                [
                    { damage: 1, times: 2, varies: true },
                    { damage: 2, times: 2, varies: true },
                    { damage: 3, times: 2, varies: true }
                ]
            )
        ]
    },
    [CharacterName.Lydana]: {
        heroClass: 'Dimwalker',
        feats: [
            feat("Troll's Strength", 'Skill', [[Wind], [Fire, Wind]], [none, none, none]),
            feat(
                'Silence',
                'Skill',
                [
                    [Water, Wind],
                    [Water, Wind]
                ],
                [none, none, none],
                threeDual(Water, Wind)
            ),
            feat("Lindwurm's Blood", 'Skill', [[Water], [Wind]], [none, none, none]),
            feat(
                'Hand of Death',
                'Attack',
                [[Earth], [Earth, Water]],
                [
                    { damage: 3, varies: true },
                    { damage: 4, varies: true },
                    { damage: 5, varies: true }
                ],
                [[Earth], [Water], [Earth, Water]]
            )
        ]
    },
    [CharacterName.Maelling]: {
        heroClass: 'Ranger',
        feats: [
            feat(
                'Mighty Shot',
                'Skill',
                [[Earth], [Earth, Wind]],
                [none, none, none],
                threeDual(Earth, Wind)
            ),
            feat(
                'Tracking',
                'Skill',
                [
                    [Fire, Water],
                    [Fire, Water]
                ],
                [none, none, none]
            ),
            feat(
                'Crippling Shot',
                'Attack',
                [[Wind], [Earth, Wind]],
                [
                    { damage: 3, varies: true },
                    { damage: 4, varies: true },
                    { damage: 5, varies: true }
                ],
                [[Wind], [Earth], [Earth, Wind]]
            ),
            feat(
                'Focus',
                'Skill',
                [[Water], [Earth]],
                [none, none, none],
                [[Water], [Earth], [Earth, Water]]
            )
        ]
    },
    [CharacterName.Volgr]: {
        heroClass: 'Warrior',
        feats: [
            feat(
                'Shield Bash',
                'Attack',
                [
                    [Fire, Water],
                    [Fire, Water]
                ],
                [varies, varies, varies]
            ),
            feat(
                'Sacrifice',
                'Attack',
                [[Water], [Earth, Water]],
                [
                    { damage: 2, per: 'health lost', varies: true },
                    { damage: 3, per: 'health lost', varies: true },
                    { damage: 3, per: 'health lost', varies: true }
                ],
                [[Water], [Earth], [Earth, Water]]
            ),
            feat(
                'Parry',
                'Block',
                [[Wind], [Earth]],
                [
                    { block: 1, thorns: 2 },
                    { block: 2, thorns: 3 },
                    { block: 3, thorns: 5 }
                ]
            ),
            feat(
                'Shieldwall',
                'Skill',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [none, none, none]
            )
        ]
    }
}
