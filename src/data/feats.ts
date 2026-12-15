import { CharacterName, RuneType } from '../enums'
import type { FeatLevel, StatusSide } from '../types'

/**
 * Feat catalog of Trudvang Legends. Sources: the official rulebook and FAQ, the CMON Kickstarter
 * class spotlights, and the owner's feat cards of Volgr, Maelling, Felerion, Briya, Lydana and
 * Kattly, and of the Warrior, Ranger, Bard, Rogue, Dimwalker and Vitner Weaver classes
 * (photographed on 2026-12-12 and 2026-12-13), and of Ivor, Snorri, Ketil, Iona, Dora, Tolgjar,
 * Mell, Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi and Valvoja (2026-12-14), and of Alteric,
 * Dorvid, Jharuk, Morkka and Yollannii (Muspelheim) and Vorkal and Ymir (Darkwoods) and Didre
 * (Westmark) (2026-12-15), and of Johrus (Darkwoods) and the Demon Hunter, Sentinel, Warlord
 * and Warlock classes (2026-12-15), and of Lagertha, Njord, Omenspeaker and Luriele (Westmark, 2026-12-15) and Einar,
 * Hjordis, Nanna and Ulf (Wildland) and Sigge (Westmark) (2026-12-15). The catalog holds the name, the type, the rune slots and the values
 * (numbers) of a card at each level, never its text. A null entry is not confirmed by a source: the
 * app shows a placeholder, and players can type the name from their card.
 */

export type FeatType = 'Skill' | 'Attack' | 'Block'

/** A rune slot of a feat card: one rune type, or two for a dual slot (either rune fits). */
export type RuneSlot = readonly [RuneType] | readonly [RuneType, RuneType]

/**
 * What a card shows of its effects. The numeric fields are the fixed numbers of the card: the
 * damage (with `per`, `max` and `times` when it is not flat), the block, the damage to the
 * attacker and the Fast flag. Later work (#29, #35) computes with them. `effects` holds every
 * other effect as short lines in our own words: a cost reads "N Chronicle points: ...", a
 * condition "If ...: ...", and a line that starts with "Or " is an alternative to the line above.
 * With `inChoice`, the numbers belong to one alternative of the lines, so the lines are the only
 * text shown (an Ultimate card).
 */
export type FeatValues = {
    damage?: number
    /** What the damage counts per, when it is not flat: "health lost", "status token". */
    per?: string
    /** The most units counted by `per`, when there is a cap. */
    max?: number
    /** The number of times the damage is dealt, when it is dealt more than once. */
    times?: number
    block?: number
    /** The damage dealt to the attacker of a Block card. */
    thorns?: number
    fast?: boolean
    /** The other effects of the card, one short line each, in order. */
    effects?: readonly string[]
    /** The numbers are one alternative of the effect lines: show the lines only. */
    inChoice?: boolean
    /**
     * The cost of each extra use of a card that can be used again for a cost, with no limit:
     * "1 Chronicle point". An effect line says it too. "Attack" shows it on the prefill.
     */
    repeatCost?: string
    /**
     * A damage bonus for each rune of one type on the slots of the card itself: Gust Strike deals
     * +1 damage per Wind rune on its slots, and a Wild rune counts too (the owner's ruling). An
     * effect line says it too. "Attack" counts the runes on the slots and adds the bonus to the
     * prefill.
     */
    runeBonus?: RuneBonus
    /**
     * A damage bonus while the hero has a number of status tokens of one side on the status track:
     * Weakness Strike deals +2 damage with 2 or more negative status tokens. An effect line says it
     * too. "Attack" counts the tokens of the hero when it fills the total and adds the bonus.
     */
    tokenBonus?: TokenBonus
    /**
     * The card asks the players to guess before a draw: a rune type (the 1 rune goes back to the
     * bag) or the modifier of the next Enemy Attack card. The combat hand shows the chance of each
     * guess under the card. Nothing is applied.
     */
    guess?: GuessKind
}

/** What a guess card asks the players to guess. */
export type GuessKind = 'rune' | 'attack-modifier'

/** The damage a card adds for each rune of one type on its own slots. */
export type RuneBonus = {
    rune: RuneType
    damage: number
}

/** The damage a card adds while the hero has at least `atLeast` status tokens of one side. */
export type TokenBonus = {
    side: StatusSide
    atLeast: number
    damage: number
}

/**
 * A feat card at one level: its name, its type, its rune slots and its values. A card with 2 types
 * (Demonic Flare is an Attack and a Block) has the second in `alsoType`: it is used as one or the
 * other. `type` stays the first type, so a card with one type has no `alsoType`.
 */
export type FeatCard = {
    name: string
    type: FeatType
    alsoType?: FeatType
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

/** The 3 cards of a feat with a second type. */
const alsoType = (levels: FeatLevels, second: FeatType): FeatLevels => ({
    I: { ...levels.I, alsoType: second },
    II: { ...levels.II, alsoType: second },
    Legendary: { ...levels.Legendary, alsoType: second }
})

/**
 * The feats whose Level I card has other slots than their Level II card, as printed. The test of
 * the slots reads this list: every other feat has the same slots at Levels I and II.
 */
export const LEVEL_I_DIFFERS: readonly string[] = ['True Strike']

/**
 * A feat at its 3 levels. Levels I and II share the same slots, unless `levelISlots` says
 * otherwise (list that feat in LEVEL_I_DIFFERS); the Legendary card may have others. The cards are
 * named "<name>", "<name> II" and "Legendary <name>".
 */
const feat = (
    name: string,
    type: FeatType,
    slots: readonly RuneSlot[],
    [one, two, legendary]: readonly [FeatValues, FeatValues, FeatValues],
    legendarySlots: readonly RuneSlot[] = slots,
    levelISlots: readonly RuneSlot[] = slots
): FeatLevels => ({
    I: card(name, type, levelISlots, one),
    II: card(`${name} II`, type, slots, two),
    Legendary: card(`Legendary ${name}`, type, legendarySlots, legendary)
})

/**
 * The classes of the core box, the expansion classes the Wildland and Westmark rules name, and
 * the Demon Hunter of the Darkwoods rules (TRD004, p. 4).
 */
export const CLASSES = [
    'Bard',
    'Dimwalker',
    'Ranger',
    'Rogue',
    'Vitner Weaver',
    'Warlock',
    'Warlord',
    'Warrior',
    'Sentinel',
    'Demon Hunter'
] as const

/** A class of the class list. */
export type HeroClass = (typeof CLASSES)[number]

const threeDual = (a: RuneType, b: RuneType): RuneSlot[] => [
    [a, b],
    [a, b],
    [a, b]
]

/** The one phrasing of the line every Ultimate card has: the Chronicle points per rune. */
const perRune = (rune: string): string => `1 Chronicle point per ${rune} rune`

/** The second option of an Ultimate card: paid with Chronicle points or with 3 runes. */
const orPaid = (rune: string, effect: string): string =>
    `Or 2 Chronicle points, or 3 ${rune} runes: ${effect}`

/** The Thrust line: damage when the card is discarded, doubled if it was active at that time. */
const thrustDiscard = (n: number): string => `Discard bonus: ${n} damage, ${2 * n} if it was active`

/** The Steadiness line, the same at every level: a paid discard of 1 feat card. */
const PAID_DISCARD = 'Spend 1 Chronicle point to discard a feat'

/** The Combined Hit line: extra damage for an exhausted guard, the same at every level but the last. */
const guardDamage = (n: number): string => `+${n} damage for an exhausted guard`

/** The Safeguard line, the same at every level: a guard soaks up the damage the block leaves. */
const GUARD_SOAK = 'A guard soaks up the damage the block leaves'

/** The Immolation line: a Hex consumed for extra damage. */
const hexDamage = (n: number): string => `Consume 1 Hex: +${n} damage`

/** The Blood Spawn lines: the health lost, then the Hexes forecast and cast. */
const BLOOD_PRICE = 'Lose 1 health'

const crush = feat(
    'Crush',
    'Attack',
    [[Fire], [Fire, Wind]],
    [{ damage: 4 }, { damage: 5 }, { damage: 6, effects: ['1 Chronicle point: +2 damage'] }]
)
const defense = feat(
    'Defense',
    'Block',
    [[Earth], [Earth, Fire]],
    [
        { block: 2, effects: ['If all damage is blocked: gain 1 Chronicle point'] },
        {
            block: 3,
            effects: ['If all damage is blocked: gain 1 Chronicle point and 1 health']
        },
        { block: 4, effects: ['If all damage is blocked: gain 3 health'] }
    ],
    [[Earth], [Earth, Fire], [Earth, Fire]]
)
const quickShot = feat(
    'Quick Shot',
    'Attack',
    [[Earth], [Fire]],
    [
        { damage: 3, fast: true },
        { damage: 4, fast: true },
        {
            damage: 5,
            fast: true,
            effects: ['1 Chronicle point: split the damage between enemies']
        }
    ],
    [[Earth], [Fire], [Earth, Fire]]
)
const dodge = feat(
    'Dodge',
    'Block',
    [[Earth], [Earth, Wind]],
    [
        { block: 2 },
        { block: 3, effects: ['2 Chronicle points: use again'] },
        { block: 4, effects: ['2 Chronicle points: 2 damage to the attacker, use again'] }
    ]
)
const strike = feat(
    'Strike',
    'Attack',
    [[Fire], [Fire, Wind]],
    [
        { damage: 3 },
        { damage: 4, effects: ['Any hero discards 1 negative status token'] },
        { damage: 5, effects: ['Any hero discards 1 negative status token'] }
    ],
    [[Fire], [Wind], [Fire, Wind]]
)
const battleChant = feat(
    'Battle Chant',
    'Block',
    [[Earth], [Earth, Water]],
    [
        { block: 2, effects: ['2 Chronicle points: cancel an enemy ability'] },
        { block: 3, effects: ['1 Chronicle point: cancel an enemy ability'] },
        { block: 5, effects: ['1 Chronicle point: cancel an enemy ability'] }
    ]
)
const jump = feat(
    'Jump',
    'Block',
    [[Earth], [Earth, Water]],
    [
        { block: 2 },
        { block: 3, effects: ['If all damage is blocked: next Attack +2 damage'] },
        { block: 4, effects: ['If all damage is blocked: next Attack +4 damage'] }
    ]
)
const greatStrike = feat(
    'Great Strike',
    'Attack',
    [[Fire], [Fire]],
    [
        { damage: 5 },
        { damage: 5, effects: ['1 Chronicle point, or free if exhausted: +2 damage'] },
        {
            damage: 5,
            effects: ['1 Chronicle point, or free if exhausted: 1 Attack becomes Fast']
        }
    ],
    [[Fire], [Fire], [Earth, Fire]]
)
const healingFlood = feat(
    'Healing Flood',
    'Skill',
    [[Water], [Earth, Water]],
    [
        { effects: ['Any 1 hero gains 2 health'] },
        { effects: ['Any 1 hero gains 3 health'] },
        { effects: ['Any 1 hero gains 4 health and 1 positive health token'] }
    ],
    [[Water], [Earth], [Earth, Water]]
)
const soulShatter = feat(
    'Soul Shatter',
    'Attack',
    [[Fire], [Fire, Wind]],
    [
        { damage: 3, effects: ['2 Chronicle points: gain 2 health'] },
        { damage: 4, effects: ['1 Chronicle point: gain 2 health'] },
        { damage: 6, effects: ['1 Chronicle point: gain 2 health'] }
    ]
)
const vitnerBlast = feat(
    'Vitner Blast',
    'Attack',
    [[Water], [Fire, Water]],
    [
        { damage: 4, effects: ['If a Skill was activated: gain 1 Chronicle point'] },
        {
            damage: 5,
            effects: ['If a Skill was activated: +1 damage, gain 1 Chronicle point']
        },
        {
            damage: 6,
            effects: ['If a Skill was activated: +1 damage, gain 3 Chronicle points']
        }
    ],
    [[Water], [Fire, Water], [Fire, Water]]
)
const mudWall = feat(
    'Mud Wall',
    'Block',
    [[Earth], [Earth, Water]],
    [
        { block: 2 },
        {
            block: 2,
            effects: ['1 Chronicle point: +1 block, the first Item costs 1 Chronicle point less']
        },
        {
            block: 3,
            effects: ['1 Chronicle point: +2 block, the first Item costs 1 Chronicle point less']
        }
    ]
)

const combustion = feat(
    'Combustion',
    'Block',
    [[Wind], [Earth, Wind]],
    [
        { block: 4, effects: ['Lose 1 health'] },
        { block: 5, effects: ['Lose 1 health'] },
        { block: 6, effects: ['Lose 1 health'] }
    ]
)
const bloodlust = feat(
    'Bloodlust',
    'Attack',
    [[Fire], [Water]],
    [
        { damage: 3, effects: ['If you have 6 health or less: +3 damage'] },
        { damage: 4, effects: ['If you have 6 health or less: +4 damage'] },
        { damage: 6, effects: ['If you have 6 health or less: +6 damage'] }
    ],
    [[Fire], [Water], [Fire, Water]]
)

const thrust = feat(
    'Thrust',
    'Attack',
    [[Wind], [Fire, Wind]],
    [
        { damage: 3, effects: [thrustDiscard(3)] },
        { damage: 3, effects: [thrustDiscard(4)] },
        { damage: 4, effects: [thrustDiscard(4)] }
    ],
    [[Fire], [Wind], [Fire, Wind]]
)
const steadiness = feat(
    'Steadiness',
    'Block',
    [[Earth], [Earth, Wind]],
    [
        { block: 2, effects: [PAID_DISCARD] },
        { block: 3, effects: [PAID_DISCARD] },
        { block: 4, effects: [PAID_DISCARD] }
    ]
)

const combinedHit = feat(
    'Combined Hit',
    'Attack',
    [[Fire], [Fire, Wind]],
    [
        { damage: 2, effects: [guardDamage(2)] },
        { damage: 3, effects: [guardDamage(2)] },
        { damage: 4, effects: [guardDamage(3)] }
    ],
    [[Fire], [Fire, Wind], [Fire, Wind]]
)
const safeguard = feat(
    'Safeguard',
    'Block',
    [[Earth], [Earth, Wind]],
    [
        { block: 1, effects: [GUARD_SOAK] },
        { block: 2, effects: [GUARD_SOAK] },
        { block: 3, effects: [GUARD_SOAK] }
    ]
)

const immolation = feat(
    'Immolation',
    'Attack',
    [
        [Fire, Wind],
        [Fire, Wind]
    ],
    [
        { damage: 2, effects: [hexDamage(3)] },
        { damage: 3, effects: [hexDamage(4)] },
        { damage: 4, effects: [hexDamage(5)] }
    ],
    [
        [Fire, Wind],
        [Fire, Wind],
        [Fire, Wind]
    ]
)
const bloodSpawn = feat(
    'Blood Spawn',
    'Skill',
    [[Fire], [Water]],
    [
        { effects: [BLOOD_PRICE, 'Cast 1 Hex'] },
        { effects: [BLOOD_PRICE, 'Forecast 1 Hex, then cast 1'] },
        { effects: [BLOOD_PRICE, 'Forecast 2 Hexes, then cast 1'] }
    ]
)

/**
 * Class feats and Ultimate cards from the photographed cards: the 6 classes of the core box, the
 * Demon Hunter, the Sentinel, the Warlord and the Warlock.
 */
export const CLASS_FEATS: Partial<Record<string, ClassFeats>> = {
    'Bard': {
        feats: [strike, strike, battleChant, battleChant],
        ultimates: [
            card('Ultimate Sonata', 'Skill', threeDual(Earth, Wind), {
                inChoice: true,
                effects: [
                    perRune('Wind'),
                    orPaid('Wind', 'each Attack +2 damage, each Block +2 block')
                ]
            }),
            card('Ultimate Resting Song', 'Skill', threeDual(Earth, Wind), {
                inChoice: true,
                effects: [
                    perRune('Earth'),
                    orPaid('Earth', 'each hero refreshes and gains 1 Chronicle point')
                ]
            })
        ]
    },
    'Demon Hunter': {
        feats: [combustion, combustion, bloodlust, bloodlust],
        ultimates: [
            card('Ultimate Sacrifice by Blood', 'Attack', threeDual(Earth, Fire), {
                damage: 3,
                per: 'Fire rune on the card',
                inChoice: true,
                effects: [perRune('Earth'), 'Or lose 1 health: 3 damage per Fire rune on the card']
            }),
            card('Ultimate Hunting', 'Attack', threeDual(Earth, Fire), {
                inChoice: true,
                effects: [perRune('Fire'), orPaid('Earth', 'damage = the health you have lost, +1')]
            })
        ]
    },
    'Sentinel': {
        feats: [thrust, thrust, steadiness, steadiness],
        ultimates: [
            card('Ultimate Skillset', 'Skill', threeDual(Earth, Wind), {
                effects: [
                    'Gain 2 Chronicle points',
                    'Spend 2 Chronicle points, or put 3 Wind runes on it: every drawn feat applies its discard bonus'
                ]
            }),
            card('Ultimate Whirlwind', 'Skill', threeDual(Earth, Wind), {
                effects: [
                    'Gain 1 positive attack token',
                    'Discard bonus: 2 damage per Earth rune on this card'
                ]
            })
        ]
    },
    'Warlord': {
        feats: [combinedHit, combinedHit, safeguard, safeguard],
        ultimates: [
            card('Ultimate Combo', 'Attack', threeDual(Earth, Fire), {
                effects: [
                    'Gain 1 positive attack token',
                    'One rune type throughout the attack: refresh a guard',
                    'One exhausted guard: 3 damage; both exhausted: 3 damage two times instead'
                ]
            }),
            card('Ultimate Preparation', 'Skill', threeDual(Earth, Wind), {
                effects: [
                    'Both guards return to refreshed',
                    'An exhausted guard gives 2 Chronicle points or 2 health; both give both'
                ]
            })
        ]
    },
    'Warlock': {
        feats: [immolation, immolation, bloodSpawn, bloodSpawn],
        ultimates: [
            card('Ultimate Mutation', 'Skill', threeDual(Fire, Water), {
                effects: [
                    'Cast 1 Hex',
                    'Spend 2 Chronicle points, or put 3 Water runes on it: up to 3 of your Hexes go back to the pool for random ones'
                ]
            }),
            card('Ultimate Battlecry', 'Skill', threeDual(Fire, Water), {
                effects: [
                    'Cast 1 Hex',
                    'Spend 2 Chronicle points, or put 3 Fire runes on it: each Hex can be used 2 times'
                ]
            })
        ]
    },
    'Dimwalker': {
        feats: [healingFlood, healingFlood, soulShatter, soulShatter],
        ultimates: [
            card('Ultimate Healing Nova', 'Skill', threeDual(Water, Wind), {
                inChoice: true,
                effects: [perRune('Water'), orPaid('Water', 'each hero gains 3 health')]
            }),
            card('Ultimate Discharge', 'Skill', threeDual(Water, Wind), {
                damage: 3,
                per: 'status token',
                max: 3,
                inChoice: true,
                effects: [
                    perRune('Water'),
                    orPaid('Water', 'any 1 hero discards up to 3 status tokens, 3 damage per token')
                ]
            })
        ]
    },
    'Ranger': {
        feats: [quickShot, quickShot, dodge, dodge],
        ultimates: [
            card('Ultimate Multi-Shot', 'Attack', threeDual(Earth, Fire), {
                damage: 2,
                times: 3,
                inChoice: true,
                effects: [perRune('Earth'), orPaid('Earth', '2 damage, 3 times')]
            }),
            card('Ultimate Charged Shot', 'Attack', threeDual(Earth, Water), {
                damage: 6,
                fast: true,
                inChoice: true,
                effects: [perRune('Earth'), orPaid('Earth', 'Fast, 6 damage')]
            })
        ]
    },
    'Rogue': {
        feats: [jump, jump, greatStrike, greatStrike],
        ultimates: [
            card('Ultimate Uppercut', 'Attack', threeDual(Earth, Fire), {
                inChoice: true,
                effects: [perRune('Fire'), orPaid('Fire', 'exhaust, defeat 1 non-Boss enemy')]
            }),
            card('Ultimate Shiv', 'Attack', threeDual(Earth, Fire), {
                damage: 5,
                inChoice: true,
                effects: [perRune('Earth'), orPaid('Earth', '5 damage, refresh')]
            })
        ]
    },
    'Vitner Weaver': {
        feats: [vitnerBlast, vitnerBlast, mudWall, mudWall],
        ultimates: [
            card('Ultimate Sustain', 'Skill', threeDual(Earth, Water), {
                inChoice: true,
                effects: [perRune('Water'), orPaid('Water', 'gain 3 positive Chronicle tokens')]
            }),
            card('Ultimate Invigoration', 'Skill', threeDual(Water, Wind), {
                inChoice: true,
                effects: [perRune('Water'), orPaid('Water', 'gain 3 positive attack tokens')]
            })
        ]
    },
    'Warrior': {
        feats: [crush, crush, defense, defense],
        ultimates: [
            card('Ultimate Charged Strike', 'Attack', threeDual(Earth, Fire), {
                damage: 3,
                per: 'Attack',
                inChoice: true,
                effects: [perRune('Fire'), orPaid('Fire', '3 damage per Attack activated')]
            }),
            card('Ultimate Charged Block', 'Block', threeDual(Earth, Fire), {
                block: 5,
                inChoice: true,
                effects: [
                    perRune('Earth'),
                    orPaid('Earth', 'Block 5, gain 1 positive defense token')
                ]
            })
        ]
    }
}

/** A "Lose 2 Chronicle points or 2 health" line, shared by the Ghost Voices cards. */
const GHOST_COST = 'Lose 2 Chronicle points or 2 health'

/** The Troll's Strength lines: the bonus of 1 Attack, or a larger one for a Chronicle point. */
const trollStrength = (one: number, paid: number): readonly string[] => [
    `1 Attack of any hero: +${one} damage`,
    `Or 1 Chronicle point: +${paid} damage`
]

/** The Mocking Song lines: 1 enemy attack lowered, or every enemy attack for Chronicle points. */
const mockingSong = (n: number): readonly string[] => [
    `1 enemy attack -${n}`,
    `Or 3 Chronicle points: each enemy attack -${n}`
]

/** The Vitner Focus lines: 1 Attack, or each of your Attacks for Chronicle points. */
const vitnerFocus = (n: number): readonly string[] => [
    `1 Attack: +${n} damage`,
    `Or 2 Chronicle points: each of your Attacks +${n} damage`
]

/** The "Next Block" line: a block bonus that waits for a later Block card of the hero. */
const nextBlock = (n: number): string => `Next Block +${n} block`

/** The Quiver Deflect line: the top card of the feat deck goes to the discard pile. */
const quiverDiscard = (gain: string): string =>
    `Top card of the feat deck to the discard pile: if a Block, gain ${gain}`

/** The Defensive Shot line, the same at every level. */
const DEFENSE_AS_ATTACK =
    'In this Attack, each positive defense token also works as a positive attack token'

/** The Defensive Stance line: health for a Chronicle point once the Block stops every damage. */
const stanceHeal = (n: number): string =>
    `1 Chronicle point: if all damage is blocked, gain ${n} health`

/** The Manipulate line, the same at every level: a bonus for the round, not for 1 Attack. */
const DOUBLE_ATTACK_TOKENS = 'This round, double the effect of your positive attack tokens'

/** The Bloodlust line: Chronicle points for the 2nd Attack card the hero uses in a round. */
const secondAttack = (gain: string): string => `As your 2nd Attack card this round: gain ${gain}`

/** The Advantage lines: Chronicle points, or a positive attack token. */
const advantage = (points: string): readonly string[] => [
    `Gain ${points}`,
    'Or 1 positive attack token'
]

/** The cost of each extra use of Frenzy Strike, as many times as paid. */
const REPEAT_COST = '1 Chronicle point'

/** The Frenzy Strike line: each extra use costs 1 Chronicle point, as many times as paid. */
const PAID_REPEAT = `${REPEAT_COST}: use again, with no limit`

/** The Drive line: a positive Chronicle token, where Recharge gives Chronicle points. */
const CHRONICLE_TOKEN = 'Gain 1 positive Chronicle token'

/** The health a Drive or Recharge card takes from the hero who uses it. */
const loseHealth = (n: number): string => `Lose ${n} health`

/** The Fire Strike line: a damage bonus while the hero is at or under a health threshold. */
const lowHealth = (health: number, bonus: number): string =>
    `At ${health} health or fewer: +${bonus} damage`

/*
 * Dora's cards change the stance of Sheik, her companion: vulnerable, defensive or aggressive.
 * The app does not track the stance (its rules are in the Lost Stories book, #93): the lines name
 * it, and the players keep it at the table.
 */

/** The Stance Swap line for a card left without every rune at resolution. */
const SHEIK_VULNERABLE = 'Not active at resolution: Sheik turns vulnerable'

/** The Stance Swap line: the players choose the new stance. */
const SHEIK_SWAP = 'Sheik turns defensive or aggressive'

/** The Squeal Attack line: a damage bonus for an aggressive Sheik, who then defends. */
const sheikAggressive = (n: number): string =>
    `Sheik aggressive: +${n} damage, then Sheik turns defensive`

/** The Shriek Block line: a block bonus for a defensive Sheik, who then attacks. */
const sheikDefensive = (n: number): string =>
    `Sheik defensive: +${n} block, then Sheik turns aggressive`

/** The Duet lines: Chronicle points, and a token that depends on the stance of Sheik. */
const duet = (points: string): readonly string[] => [
    `Gain ${points}`,
    'Sheik aggressive: any 1 hero gains 1 positive attack token',
    'Sheik defensive: any 1 hero gains 1 positive defense token'
]

/**
 * The first 2 Gloom lines, the same at every level: the Instant keyword, and 1 rune of the bag
 * that goes to the Miss track of the hero, not to a feat.
 */
const GLOOM = ['Instant', '1 rune from the bag to your Miss track'] as const

/** The Water Barrier lines: a positive defense token, and 1 more for Chronicle points. */
const waterBarrier = (cost?: string): readonly string[] => [
    'Gain 1 positive defense token',
    ...(cost ? [`${cost}: 1 more positive defense token`] : [])
]

/** The Untouchable line: in place of the block, a paid cancel of the whole Attack. */
const untouchable = (points: string): string =>
    `Or ${points}, or 1 positive defense token: cancel the whole Attack`

/** The Vitner Charge lines: Chronicle points, and 1 positive status token (blue, R p.7) less. */
const vitnerCharge = (points: number): readonly string[] => [
    `Gain ${points} Chronicle points`,
    'Remove 1 of your positive status tokens'
]

/**
 * The Discharge line: the second option of the card. In place of the damage of the card, the hero
 * spends all their Chronicle points, whatever their number, and deals this fixed damage. A card
 * has 1 damage number, so the prefill of "Attack" fills the free option.
 */
const discharge = (damage: number): string =>
    `Or all your Chronicle points: ${damage} damage instead`

/** The Offense line: enemy attack cards to foretell, 1 per active feat of the hero, plus some. */
const foretellPerFeat = (more: number): string =>
    `Foretell Enemy Attack cards: 1 per active feat${more > 0 ? `, +${more}` : ''}`

/**
 * The Hysterical Attack line, the same at every level. The prefill of "Attack" fills the base
 * damage only: it holds 1 option per card, the reducer always takes the enemy defense off, and the
 * attack statuses are 1 net number, so the negative tokens cannot be left out.
 */
const IGNORE_DEFENSE = '1 Chronicle point: enemy defense ignored, negative attack tokens left out'

/** The Outrage lines: Chronicle points for each active Attack card of the hero. */
const perActiveAttack = (gain: string): string => `Per active Attack: ${gain}`

/**
 * The Vitner Punch line: a cost of 1 Chronicle point and 1 positive status token (the blue
 * octagon on the card, R p.7, as on Crippling Shot Level I), for more damage.
 */
const punchBonus = (n: number): string =>
    `1 Chronicle point and 1 positive status token (discarded): +${n} damage`

/** The Diplomatic lines: the Instant keyword, then the Dark runes that heroes discard. */
const diplomatic = (discards: string): readonly string[] => ['Instant', discards]

/** The Intimidation line: in place of the block, a paid defeat of a lone enemy that is no Boss. */
const LONE_DEFEAT = 'Or 2 Chronicle points: the only enemy in the combat is defeated, unless a Boss'

/** The Influence lines: Chronicle points, or 1 positive status token shared out to the heroes. */
const influence = (points: string): readonly string[] => [
    `Gain ${points}`,
    'Or 1 of your positive status tokens to the discard: 1 positive token of that type to each other hero'
]

/** The Gust Strike values: the damage, and a bonus per Wind rune on the slots of the card. */
const gustStrike = (damage: number, perWind: number): FeatValues => ({
    damage,
    runeBonus: { rune: Wind, damage: perWind },
    effects: [`+${perWind} damage per Wind rune on its slots (a Wild rune counts)`]
})

/**
 * The Command line: Chronicle points for any 1 hero, who may then put their status tokens in a
 * new order (the half blue, half red token on the card: tokens of either side).
 */
const command = (points: string): string =>
    `Any 1 hero gains ${points} and may reorder their status tokens`

/** The Brave Song line: a damage bonus to every Attack of 1 hero the players choose. */
const braveSong = (n: number): string => `Each Attack of any 1 hero: +${n} damage`

/** The Shuffle line: health, and 1 feat card of the discard pile back on top of the feat deck. */
const shuffle = (heroes: string, health: number): string =>
    `${heroes} ${health} health and may put 1 discarded feat card on top of their feat deck`

/**
 * The Bounce lines: for 1 Chronicle point, the rightmost token of the status track goes, whatever
 * its side (half blue, half red on the card), for 1 hero, or for 2 on the Legendary card.
 */
const BOUNCE = '1 Chronicle point: any 1 hero discards their rightmost status token'
const BOUNCE_TWO = '1 Chronicle point: any 2 heroes each discard their rightmost status token'

/** The Selection lines: negative status tokens gained (red on the card), and a Fast next Attack. */
const selection = (tokens: string, attack: string): readonly string[] => [
    `Gain ${tokens}`,
    `Next Attack: ${attack}`
]

/** The condition of the Agnarbork cards: 2 or more negative status tokens (red, R p.7). */
const WEAKENED = 'With 2 or more negative status tokens'

/**
 * The Weakness Strike values: the damage, and a bonus with 2 or more negative status tokens on the
 * track. The prefill of "Attack" adds the bonus when the hero has them.
 */
const weaknessStrike = (damage: number, bonus: number): FeatValues => ({
    damage,
    tokenBonus: { side: 'negative', atLeast: 2, damage: bonus },
    effects: [`${WEAKENED}: +${bonus} damage`]
})

/** The Resting Mind lines: health with 2 or more negative status tokens, more health for a cost. */
const restingMind = (gain: number, paid: number): readonly string[] => [
    `${WEAKENED}: gain ${gain} health`,
    `1 Chronicle point: +${paid} health`
]

/**
 * The Chamber Dream lines: no Block this round, Chronicle points for each Block card in the hand,
 * and a paid defeat of an enemy that is not a Boss.
 */
const chamberDream = (perBlock: number, defeat: string): readonly string[] => [
    'No Blocks this round',
    `Gain ${perBlock} Chronicle points per Block in your hand`,
    `${defeat}: defeat 1 non-Boss enemy`
]

/*
 * Hjalmar's cards look at his Miss track: Inner Force and Reaction count the Dark runes on it,
 * and Preparation takes 1 rune off it. The app computes none of them: the players read the Miss
 * track of the hero at the table.
 */

/** The Inner Force and Reaction condition: 3 Dark runes or more on the Miss track of the hero. */
const DARK_MISS = '3 or more Dark runes on your Miss track'

/** The Inner Force line: more Chronicle points with the Dark runes on the Miss track. */
const darkBonus = (points: string): string => `If ${DARK_MISS}: +${points}`

/** The Reaction line: damage for 1 Chronicle point, with the Dark runes on the Miss track. */
const darkReply = (damage: number): string => `1 Chronicle point: if ${DARK_MISS}, ${damage} damage`

/**
 * The first 2 Preparation lines, the same at every level: the Instant keyword, and 1 rune of the
 * Miss track that leaves it for the discard, not for the bag.
 */
const PREPARATION = ['Instant', '1 rune off your Miss track, discarded'] as const

/** The Preparation line: health when the rune taken off is an Earth or a Wind rune. */
const preparationHeal = (n: number): string => `If it is Earth or Wind: gain ${n} health`

/**
 * The Interruptive Strike lines, the same at every level: the Instant keyword, and the end of the
 * rune draw of the hero, as with "Stop drawing".
 */
const INTERRUPT = ['Instant', 'Your rune draw stops'] as const

/*
 * Waldkarl's cards: the app computes none of their effects. The players use the second Attack of
 * Double Hit, check the condition of Blood Thirst, deal the paid damage of Swirl Strike to the
 * other enemies, and use Multi Block again.
 */

/** The Double Hit line, the same at every level: the next Attack of the round is used twice. */
const DOUBLE_HIT = 'Next Attack this round: use it twice'

/** The paid Double Hit line of Levels II and Legendary: a damage bonus for the next Attack. */
const nextAttack = (n: number): string => `1 Chronicle point: next Attack this round +${n} damage`

/** The Blood Thirst lines: Chronicle points, and tokens after Attacks on 2 or more enemies. */
const bloodThirst = (points: string, tokens: string): readonly string[] => [
    `Gain ${points}`,
    `If you attacked 2 or more enemies this round: gain ${tokens}`
]

/** The Swirl Strike line: for Chronicle points, damage to every other enemy of the combat. */
const swirl = (n: number): string =>
    `2 Chronicle points: ${n} damage to each other enemy of the combat`

/** The Multi Block line: a free second use while the hero is at or under a health threshold. */
const multiBlock = (health: number): string =>
    `At ${health} health or fewer after the Block: use again`

/*
 * Yrvvi's cards give and take Rot tokens (LS p.3). The hero board has a Rot tokens row, and the
 * players tap it: the app applies no card effect.
 */

/** The Rotting Gains lines: Chronicle points and a Rot token, and a health loss when unused. */
const rottingGains = (points: number): readonly string[] => [
    `Gain ${points} Chronicle points and 1 Rot token`,
    'If not active at resolution: lose 1 health per Rot token'
]

/** The Corruptive Strike line: a paid bonus, open while the hero has few Rot tokens. */
const corruptivePaid = (bonus: number): string =>
    `If 3 Rot tokens or fewer, 1 Chronicle point: +${bonus} damage and gain 1 Rot token`

/** The Wipe Strike line: a paid discard of 1 Rot token. */
const WIPE_PAID = '1 Chronicle point: discard 1 Rot token'

/** The Cleanse lines from Level II: a second discard, open while the hero has few Rot tokens. */
const cleanseMore = (tokens: number): readonly string[] => [
    `Discard ${tokens} negative status ${tokens === 1 ? 'token' : 'tokens'}`,
    'If 2 Rot tokens or fewer: discard 1 more negative status token and 1 Rot token'
]

/*
 * Valvoja's cards: lines only, the app computes none of them (a count of Earth runes placed, a
 * foretell, a free draw for every hero, a health loss on a missing rune).
 */

/** The Nature Charge line: a bonus of Chronicle points for enough Earth runes placed. */
const earthBonus = (runes: number, bonus: number): string =>
    `With ${runes} Earth runes or more placed: +${bonus} Chronicle point${bonus === 1 ? '' : 's'}`

/** The paid line of Mire: the Instant keyword and a foretell of enemy attack cards. */
const mireForetell = (cards: number): string =>
    `1 Chronicle point: Instant, foretell ${cards} Enemy Attack card${cards === 1 ? '' : 's'}`

/** The Foresee line: every hero draws runes, then places some and discards the others. */
const foresee = (draw: number, place: string): string =>
    `Each hero can draw ${draw} runes, place ${place}, discard the others`

/** The Mold Strike line: a health loss while no Earth rune sits on the card. */
const NO_EARTH_LOSS = 'With no Earth rune on this card: lose 1 health'

/*
 * Alteric's cards: lines only, the app computes none of them (Chronicle point payments, the bonus
 * for negative tokens the heroes discarded this round, the tokens that other heroes gain).
 */

/** The Knowledge lines: a gain of Chronicle points, then what the hero can pay them for. */
const knowledge = (gain: number, health: number, legendary = false): readonly string[] => [
    `Gain ${gain} Chronicle point${gain === 1 ? '' : 's'}`,
    `1 Chronicle point: any 1 hero gains ${health} health`,
    '1 Chronicle point: any 1 hero discards 1 negative status token',
    ...(legendary ? ['2 Chronicle points: any 1 hero discards 1 positive defense token'] : [])
]

/** The Heat Song line: a damage bonus per negative status token the heroes discarded this round. */
const heatSong = (bonus: number): string =>
    `+${bonus} damage for each negative status token the heroes discarded this round`

/** The Awaken line of Levels I and II: one hero gains a token and can pay health for more. */
const awaken = (health: number): readonly string[] => [
    'Any 1 hero gains 1 positive attack token',
    `That hero can lose ${health} health to gain 2 tokens instead`
]

/** The Awaken lines of the Legendary card: two heroes, each can pay 1 health for more. */
const AWAKEN_LEGENDARY: readonly string[] = [
    'Any 2 heroes gain 1 positive attack token each',
    'Each of them can lose 1 health to gain 2 tokens instead'
]

/** The Glass Wall line: a negative defense token for more block. */
const GLASS_PAID = 'Gain 1 negative defense token: +3 block'

/*
 * Dorvid's cards: lines only, the app computes none of them (Chronicle points lost for health, a
 * card put back on top of the enemy attack deck, tokens for other heroes, a cancelled attack).
 */

/** The Vitner Transfer lines: a token for any hero, and Chronicle points lost for health. */
const vitnerTransfer = (token: string, lose: number, health: number): readonly string[] => [
    `Any 1 hero can gain ${token}`,
    `That hero can lose up to ${lose} Chronicle points: gain ${health} health for each point lost`
]

/** The Enemy Charm lines: the last discarded enemy attack card on top again, and a paid reduction. */
const enemyCharm = (less: number): readonly string[] => [
    'Put the last discarded enemy attack card on top of the enemy attack deck again',
    `1 Chronicle point: the next enemy attack deals ${less} less damage`
]

/** The Defensive Swap lines: a positive status token for Chronicle points, or a defense token. */
const defensiveSwap = (points: number): readonly string[] => [
    `Any 1 hero trades 1 positive status token for ${points} Chronicle points`,
    'Or any 1 hero gains 1 positive defense token'
]

/** The Hold line: Chronicle points to cancel the enemy attack in place of the block. */
const holdCancel = (cost: number): string =>
    `${cost} Chronicle point${cost === 1 ? '' : 's'}: the enemy attack does nothing instead`

/*
 * Jharuk's cards: lines only, the app computes none of them (the order of the enemy attack and its
 * reduction, the token swap, the bonus per different positive token, the defense token).
 */

/** The Slowdown line of Level I: the attack of 1 enemy waits for the end of the heroes' combat. */
const SLOWDOWN_LATE = 'The attack of any 1 enemy waits until the heroes have resolved their combat'

/** The Switch Stance line: swap a positive token for another, or gain Chronicle points. */
const switchStance = (points: number): string =>
    `Discard 1 positive status token to gain 1 positive status token, or gain ${points} Chronicle point${points === 1 ? '' : 's'}`

/** The Preemptive Hit line: a damage bonus per different kind of positive token the hero has. */
const preemptive = (bonus: number): string =>
    `+${bonus} damage for each different positive status token the hero has`

/** The Frozen Block line: a positive defense token if the enemy activated an ability. */
const FROZEN_GAIN = 'if the enemy activated an ability, gain 1 positive defense token'

/*
 * Morkka's cards: lines only, the app computes none of them (the doubled or shared bonuses of
 * Improvement, the Accurate Blow bonus with no Wild rune on the card or for a Chronicle point, the
 * Wild rune bonus of Growth and Protection, the token discard and gain).
 */

/** The Improvement lines of Levels I and II: a bonus to one Attack or one Block, then a price. */
const improvement = (bonus: number): readonly string[] => [
    `+${bonus} to one Attack or one Block`,
    'Pay 2 Chronicle points for twice the bonus'
]

/** The Improvement lines of the Legendary card: a bonus, then a larger one for a price. */
const IMPROVEMENT_LEGENDARY: readonly string[] = [
    '+3 to one Attack or one Block',
    'Pay 2 Chronicle points: +6 to two Attacks and two Blocks'
]

/** The Accurate Blow line: more damage for a Chronicle point, or with no Wild rune on the card. */
const accurateBlow = (bonus: number): string =>
    `+${bonus} damage when you pay 1 Chronicle point or place no Wild rune here`

/** The Growth lines: a gain of Chronicle points, and one more with a Wild rune on the card. */
const growth = (gain: number): readonly string[] => [
    `Gain ${gain} Chronicle point${gain === 1 ? '' : 's'}`,
    'Wild rune placed here: 1 extra Chronicle point'
]

/** The Protection line: a Chronicle point payment that clears a negative token. */
const PROTECTION_PAID = '2 Chronicle points: discard 1 negative status token'

/** The Protection line of the cards above Level I: a positive token for a Wild rune on the card. */
const PROTECTION_WILD = 'Wild rune placed here: 1 positive status token too'

/*
 * Yollannii's cards: lines only, the app computes none of them (the damage for each loss of
 * Chronicle points, the tokens of Dispel and what they pay, the runes moved to another card).
 */

/** The True Strike lines: damage for each loss of Chronicle points, and a paid extra. */
const trueStrike = (loss: number, paid: number): readonly string[] => [
    `Each loss of Chronicle points this combat deals ${loss} damage`,
    `1 Chronicle point: ${paid} damage`
]

/** The Dispel lines: a negative and a positive Chronicle token, then a payout per token off. */
const dispel = (points: number, legendary = false): readonly string[] => [
    'Gain 1 negative and 1 positive Chronicle token',
    `${legendary ? 'Each' : 'A'} token pushed off the track pays ${points} Chronicle ${
        points === 1 ? 'point' : 'points'
    }`
]

/** The Clairvoyance lines: a gain of Chronicle points, then a paid move of runes. */
const clairvoyance = (gain: number, moved: string): readonly string[] => [
    `Gain ${gain} Chronicle points`,
    `1 Chronicle point: move ${moved} from this card to another card`
]

/** The Bolt line: a paid move of 1 rune to another card. */
const BOLT_MOVE = '1 Chronicle point: move 1 rune from this card to another card'

/*
 * Vorkal's cards: lines only, the app computes none of them (the Hum token gains and discards, the
 * attack that repeats, the hits that depend on the Hum tokens).
 */

/** The Hum Along lines: a Hum token gain, then more for Chronicle points or from another hero. */
const humAlong = (gain: number, more: number): readonly string[] => [
    `Gain ${gain} Hum token${gain === 1 ? '' : 's'}`,
    `2 Chronicle points: gain ${more} more Hum token${more === 1 ? '' : 's'}`,
    'Or any 1 hero loses 1 Chronicle point for the same gain'
]

/** The Whistle of Strength lines: an Attack card of any hero again, and a bonus with Hum tokens. */
const whistleOfStrength = (condition: string, bonus: number): readonly string[] => [
    'Any 1 hero activates 1 of their Attack cards a second time',
    `With ${condition} Hum tokens: +${bonus} damage on that attack`
]

/** The Humming Solo lines: the damage is dealt more than once by the number of Hum tokens. */
const HUMMING_SOLO: readonly string[] = [
    'With 2 or 3 Hum tokens: deal the damage 2 times',
    'With 4 or more Hum tokens: deal the damage 3 times'
]

/** The Whistle of Might lines: Chronicle points, a Hum token cost and a discard of tokens. */
const whistleOfMight = (points: number, tokens: number): readonly string[] => [
    `Gain ${points} Chronicle point${points === 1 ? '' : 's'}`,
    'Feat left unused: lose 2 Hum tokens',
    `Any 1 hero sheds ${tokens} negative status token${tokens === 1 ? '' : 's'}, if you hold 2 or more Hum tokens`
]

/*
 * Ymir's cards: lines only, the app computes none of them (a heal and a token discard, a foretell
 * of enemy attack cards, a paid Fast, Chronicle points for the free slots of the status track).
 */

/** The Natural Vitner lines: health gained, and Chronicle points to remove a token of any side. */
const naturalVitner = (health: number, cost: number): readonly string[] => [
    `Gain ${health} health`,
    `Pay ${cost} Chronicle point${cost === 1 ? '' : 's'}: remove 1 status token, whatever its side`
]

/** The Hawk Sight lines: enemy attack cards to foretell, and Chronicle points for the triggers. */
const hawkSight = (cards: number): readonly string[] =>
    cards === 1
        ? ['Foretell 1 Enemy Attack card', 'Gain 2 Chronicle points if it shows an ability trigger']
        : [
              `Foretell ${cards} Enemy Attack cards`,
              'Gain 2 Chronicle points per card that shows an ability trigger'
          ]

/** The Feline Swiftness line: Fast for a price, while the status track holds no token. */
const FELINE_FAST = '2 Chronicle points: Fast, only while you have no status token'

/** The Heighten Senses lines: Chronicle points for the free slots, and a bonus on no token. */
const heightenSenses = (bonus: number): readonly string[] => [
    '1 Chronicle point per free slot on your status track',
    ...(bonus > 0 ? [`No status token: +${bonus} Chronicle point${bonus === 1 ? '' : 's'}`] : [])
]

/*
 * Johrus's cards: lines only, except for the numbers of Demonic Flare and Demonic Dance (the app
 * computes no other effect: the negative tokens, the health trade, the health set to a number and
 * the enemies that lose health).
 */

/** The Demonic Dance line: what follows the damage. */
const DANCE_LINE = 'Afterwards, each negative status token of the hero takes effect'

/** The Punitive Flame lines: a health trade for an attack token, and defense tokens for points. */
const punitiveFlame = (who: string, tokens: number): readonly string[] => [
    `${who} can lose 1 health to gain 1 positive attack token`,
    `2 Chronicle points: gain ${tokens} positive defense token${tokens === 1 ? '' : 's'}`
]

/** The Wrath lines: enemies that lose health, and the health of the hero set to a number. */
const wrath = (who: string, health: number): readonly string[] => [
    `${who} loses health equal to its attack value`,
    `Set the health of the hero to ${health}`
]

/*
 * Didre's cards: the numbers of the Attack and Block cards, and lines for the rest (a paid doubling
 * of extra damage, a damage or block bonus of a Skill, a token as the other option of an Attack,
 * a damage bonus of the next Attack). The app computes none of these lines.
 */

/** The Blunt Strike line, the same at every level: points make extra damage count twice. */
const BLUNT_DOUBLE = '2 Chronicle points: extra damage counts twice'

/** The Honor line of Levels I and II: a bonus to damage or to block, one of the two. */
const honorEither = (n: number): readonly string[] => [
    `Pick one: ${n} more damage, or ${n} more block`
]

/** The Embattle line: a positive attack token, the other option of the damage of the card. */
const EMBATTLE_TOKEN = 'Or gain 1 positive attack token instead of the damage'

/** The Chain Hit line: a damage bonus that waits for the next Attack of the hero. */
const chainHit = (n: number): string => `The hero's following Attack gets ${n} more damage`

/*
 * Lagertha's cards: lines only, the app computes none of them. Her cards are about Companions (R
 * p.13), which the app does not track: a card says what to do at the table.
 */

/** The Restoration lines: refresh, and Chronicle points to ready Companions again. */
const restoration = (cost: number, both?: number): readonly string[] => [
    'Refresh',
    `${cost} Chronicle points: ready 1 Companion again`,
    ...(both === undefined ? [] : [`Or ${both} Chronicle points: ready 2 Companions again`])
]

/** The Inquisition lines: enemy attack cards to foretell, and more after a Companion was used. */
const inquisition = (cards: number, more: number): readonly string[] => [
    `Foretell ${cards} Enemy Attack card${cards === 1 ? '' : 's'}`,
    `Companion used this round: foretell ${more} instead`
]

/** The Relief line: Fast, with extra damage, once a Companion was used this round. */
const relief = (bonus: number): string =>
    `Companion used this round: Fast, with ${bonus} extra damage`

/** The Companionship lines: Chronicle points, and a bonus for turning a Companion as used. */
const companionship = (gain: number, bonus: number): readonly string[] => [
    `Gain ${gain} Chronicle point${gain === 1 ? '' : 's'}`,
    `Turn a Companion as used, with no effect: +${bonus} Chronicle points`
]

/*
 * Njord's cards: lines only, except for the damage of Foresight Aid (a Fast Attack). The app
 * computes none of the other effects (the paid Fast, the boosts, the tokens, the heal, the
 * Chronicle points and the status discard).
 */

/** The Foresight Aid line: Fast for 2 Chronicle points, for an Attack of any hero. */
const FORESIGHT_FAST = 'Pay 2 Chronicle points to make 1 Attack of a hero of your choice Fast'

/** The Complete Aid lines: 1 Attack, 1 Block and 1 Skill, each boosted by the same amount. */
const completeAid = (n: number): readonly string[] => [
    `Boost 1 Attack (${n} more damage), 1 Block (${n} more block) and 1 Skill (${n} more health)`
]

/** The Grace lines: positive Chronicle tokens for heroes, and a token more for Chronicle points. */
const grace = (heroes: number, cost: number): readonly string[] => [
    heroes === 1
        ? 'Give any 1 hero 1 positive Chronicle token'
        : `Give 1 positive Chronicle token to each of ${heroes} heroes`,
    `Pay ${cost} Chronicle points: gain 1 more positive Chronicle token yourself`
]

/** The Cleanse lines: a heal, Chronicle points, and the first status token off every hero. */
const cleanse = (n: number): readonly string[] => [
    `Heal any 1 hero by ${n}`,
    `Give any 1 hero ${n} Chronicle point${n === 1 ? '' : 's'}`,
    'Each hero discards the first status token of their track, either side'
]

/*
 * Omenspeaker's cards: the base damage and block of Improvised Sonata and Fear Song, and lines
 * for the guesses, the Chronicle points and the tokens (the app computes none of them).
 */

/** The Improvised Sonata line: a guess on a drawn rune that goes back to the bag. */
const sonata = (bonus: number): string =>
    `Pick a rune type, then draw 1 rune and put it back: a hit adds ${bonus} damage`

/** The Fear Song line: a guess on the Enemy Attack modifier, made before the reveal. */
const fearSong = (bonus: number): string =>
    `Predict the Enemy Attack modifier (-2 to 2) before it shows: a hit adds ${bonus} block`

/** The Empathy lines: Chronicle points, and a share for every hero after a right guess. */
const empathy = (own: number, all: number): readonly string[] => [
    `Gain ${own} Chronicle point${own === 1 ? '' : 's'}`,
    `Pick a rune type, then draw 1 rune and put it back: a hit gives every hero ${all} Chronicle point${all === 1 ? '' : 's'}`
]

/** The Enthrall line: a positive health token or a positive Chronicle token for 1 hero. */
const ENTHRALL = 'Give any 1 hero a positive health token or a positive Chronicle token'

/*
 * Luriele's cards: lines only, the app computes none of them. Her feats discard feat cards (the
 * discard of WM p.5) and many cards carry a discard bonus, which happens when the card itself is
 * discarded.
 */

/** The Iteration lines: a discard, an extra discard after a Skill, and health from Level II. */
const iteration = (health?: number): readonly string[] => [
    'Discard a feat card, or take one from the discard pile instead',
    health === undefined
        ? 'A Skill discarded this way: 1 extra discard'
        : `A Skill discarded this way: 1 extra discard, +${health} health`
]

/** The Ease lines: Chronicle points now, and a discard bonus of Chronicle points. */
const ease = (gain: number): readonly string[] => [
    `Gain ${gain} Chronicle point${gain === 1 ? '' : 's'}`,
    'Discard bonus: gain 2 Chronicle points'
]

/** The Lead Up lines: the next feat discarded triggers its bonus twice, and a bonus of its own. */
const leadUp = (gain: number): readonly string[] => [
    'Doubles the discard bonus of the next feat you discard, if it has one',
    `Discard bonus: gain ${gain} Chronicle point${gain === 1 ? '' : 's'}`
]

/** The Grand Defense line: a paid block bonus. */
const grandDefense = (n: number): string => `1 Chronicle point: +${n} block`

/*
 * Einar's cards: lines only, the app computes none of them (Weak Spot still fills the damage of
 * the attack prefill, and the paid defeat stays a line).
 */

/** The Opportunity Hit lines: Chronicle points, and damage to enemies that trigger an ability. */
const opportunityHit = (gain: number, damage: number): readonly string[] => [
    `Gain ${gain} Chronicle point${gain === 1 ? '' : 's'}`,
    `Enemy ability used: that enemy takes ${damage} damage`
]

/** The Weak Spot line, the same at every level: the other option of the damage of the card. */
const WEAK_SPOT_DEFEAT =
    'Or pay 2 Chronicle points to defeat an enemy that is not a Boss and has lost any health'

/** The Reflection line: damage sent back to the enemy that attacks. */
const reflection = (who: string, damage: number): string =>
    `Each attack on ${who} hurts the attacker for ${damage}`

/** The Strategic Block line, the same at every level: a paid positive attack token. */
const STRATEGIC_TOKEN = 'Spend 1 Chronicle point for 1 positive attack token'

/*
 * Hjordis's cards: lines only, the app computes none of them (Razor Strike still fills the damage
 * of the attack prefill; Wild Hit deals damage but is a Skill, so the prefill skips it).
 */

/** The Wild Senses lines: enemy attack cards to foretell, and health when one shows a trigger. */
const wildSenses = (cards: number, health: number): readonly string[] => [
    `Foretell ${cards} Enemy Attack card${cards === 1 ? '' : 's'}`,
    `Ability trigger shown: gain ${health} health`
]

/** The Wild Hit lines: one enemy attack card to foretell, and damage when it shows a trigger. */
const wildHit = (damage: number): readonly string[] => [
    'Foretell 1 Enemy Attack card',
    `Ability trigger shown: ${damage} damage to any enemy`
]

/** The Razor Strike line: Chronicle points on top of the damage. */
const razorStrike = (gain: number): string => `Gain ${gain} Chronicle point${gain === 1 ? '' : 's'}`

/** The Analytical Block line: a paid foretell of enemy attack cards. */
const analyticalBlock = (cards: number): string =>
    `1 Chronicle point: foretell ${cards} Enemy Attack card${cards === 1 ? '' : 's'}`

/*
 * Nanna's cards: lines only, the app computes none of them (Thirst Strike and Close Strike still
 * fill the base damage of the attack prefill, never the paid extra).
 */

/** The Burden line: a health cost for a damage bonus on the Attacks of the hero. */
const burden = (damage: number): string => `Costs 1 health: Attacks +${damage} damage`

/** The Thirst Strike line: a paid damage bonus that needs a health loss this round. */
const thirstStrike = (damage: number): string =>
    `Pay 1 Chronicle point: +${damage} damage after a health loss this round`

/** The Teeming lines: Chronicle points, then a positive attack token against a negative health token. */
const teeming = (points: number, attackTokens: number): readonly string[] => [
    `Gain ${points} Chronicle point${points === 1 ? '' : 's'}`,
    `Gain ${attackTokens} positive attack token${attackTokens === 1 ? '' : 's'} and 1 negative health token`
]

/** The Close Strike line, the same at every level: a paid swap of status tokens. */
const CLOSE_SWAP =
    'Pay 1 Chronicle point: trade 1 negative status token for 1 positive health token'

/*
 * Ulf's cards: lines only. The Guards panel holds the guards, and no card refreshes, exhausts or
 * revives one in the app.
 */

/** The Supply lines: a choice between two uses of the guards, with the Chronicle points of the level. */
const supply = (refreshGain: number, exhaustGain: number): readonly string[] => [
    `+${refreshGain} Chronicle point${refreshGain === 1 ? '' : 's'} and a guard refreshed`,
    `Or exhaust a guard: +${exhaustGain} Chronicle point${exhaustGain === 1 ? '' : 's'}`
]

/** The Combined Speed line, the same at every level: Fast for an exhausted guard. */
const COMBINED_SPEED = 'Exhaust a guard: this attack is Fast'

/** The Synchronized Swap lines: a paid token, and at Legendary a second, bigger option. */
const synchronizedSwap = (legendary: boolean): readonly string[] => [
    'Pay 1 Chronicle point and exhaust a guard: 1 positive attack token',
    ...(legendary
        ? ['Or pay 2 Chronicle points and exhaust both guards: 2 positive attack tokens']
        : [])
]

/** The Leadership lines: a positive Chronicle token, a refresh and a paid revival. */
const LEADERSHIP_TOKEN = 'Gain 1 positive Chronicle token'
const LEADERSHIP_REVIVE = 'Pay 1 Chronicle point: a fallen guard comes back'
/*
 * Sigge's cards: lines only. The Hexes panel holds the Hexes, and no card casts, forecasts or
 * strengthens one in the app. The Hexes condition reads as 2 or more Hexes on the Hexes card.
 */

/** The lines of Sigge's Selection: a cast, and a paid forecast before it. */
const selectionHexes = (cast: number, forecast: number): readonly string[] => [
    `Cast ${cast} Hex${cast === 1 ? '' : 'es'}`,
    `2 Chronicle points: forecast ${forecast} Hexes first`
]

/** The Hexes Wall line: a block bonus while the Hexes card holds 2 or more Hexes. */
const hexesWall = (bonus: number): string =>
    `With 2 or more Hexes on the Hexes card: +${bonus} block`

/** The Dark Light lines: a strengthen, and a paid second one (Legendary: every Hex). */
const darkLight = (cost: number, more: string): readonly string[] => [
    'Strengthen 1 Hex',
    `${cost} Chronicle point${cost === 1 ? '' : 's'}: strengthen ${more}`
]

/** The Dark Power lines: Chronicle points, and a bonus while the Hexes card holds 2 or more Hexes. */
const darkPower = (points: number, bonus: number): readonly string[] => [
    `Gain ${points} Chronicle point${points === 1 ? '' : 's'}`,
    `With 2 or more Hexes on the Hexes card: +${bonus} Chronicle point${bonus === 1 ? '' : 's'}`
]

/**
 * The feats of the 6 heroes of the core box and of Ivor, Snorri, Ketil, Iona, Dora, Tolgjar, Mell,
 * Mordhan, Agnarbork, Hjalmar, Waldkarl, Yrvvi and Valvoja (Lost Stories) and of Alteric, Dorvid,
 * Jharuk, Morkka and Yollannii (Muspelheim), Vorkal, Ymir and Johrus (Darkwoods), Didre,
 * Lagertha, Njord, Omenspeaker, Luriele and Sigge (Westmark) and Einar, Hjordis, Nanna and Ulf (Wildland) come
 * from the photographed cards. A custom hero has no catalog, so its feats stay null and players type
 * them from their cards.
 */
export const HERO_FEATS: Partial<Record<CharacterName, HeroFeats>> = {
    [CharacterName.Yollannii]: {
        feats: [
            // As printed, Level I has other slots (Water; Water or Wind) than Level II (Water;
            // Earth) and the Legendary card (Water; Earth; Earth or Water).
            feat(
                'True Strike',
                'Skill',
                [[Water], [Earth]],
                [
                    { effects: trueStrike(2, 1) },
                    { effects: trueStrike(3, 1) },
                    { effects: trueStrike(4, 2) }
                ],
                [[Water], [Earth], [Earth, Water]],
                [[Water], [Water, Wind]]
            ),
            feat(
                'Dispel',
                'Skill',
                [[Water], [Wind]],
                [{ effects: dispel(1) }, { effects: dispel(2) }, { effects: dispel(2, true) }],
                [[Water], [Wind], [Water, Wind]]
            ),
            feat(
                'Clairvoyance',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: clairvoyance(2, '1 rune') },
                    { effects: clairvoyance(3, '1 rune') },
                    { effects: clairvoyance(2, 'up to 2 runes') }
                ]
            ),
            feat(
                'Bolt',
                'Attack',
                [[Fire], [Fire, Water]],
                [
                    { damage: 2, effects: [BOLT_MOVE] },
                    { damage: 3, effects: [BOLT_MOVE] },
                    { damage: 3, effects: [BOLT_MOVE] }
                ]
            )
        ]
    },
    [CharacterName.Morkka]: {
        feats: [
            feat(
                'Improvement',
                'Skill',
                [[Water], [Earth]],
                [
                    { effects: improvement(2) },
                    { effects: improvement(3) },
                    { effects: IMPROVEMENT_LEGENDARY }
                ],
                [[Water], [Earth], [Earth, Water]]
            ),
            // The Legendary card has the same slots as Level II.
            feat(
                'Accurate Blow',
                'Attack',
                [[Fire], [Fire]],
                [
                    { damage: 2, effects: [accurateBlow(2)] },
                    { damage: 3, effects: [accurateBlow(3)] },
                    { damage: 3, effects: [accurateBlow(3)] }
                ]
            ),
            // Misprint: the Level II card is titled "Growth I" on the owner's copy, but its gain
            // sits above the true Level I card. The catalog names it "Growth II" (batch 32 on #89).
            feat(
                'Growth',
                'Skill',
                [[Water], [Wind]],
                [{ effects: growth(1) }, { effects: growth(2) }, { effects: growth(3) }],
                [[Water], [Wind], [Water, Wind]]
            ),
            // Misprint: the Level II card is titled "Protection I" on the owner's copy, but its
            // block sits above the true Level I card. The catalog names it "Protection II"
            // (batch 32 on #89). The Legendary card has the same slots and values as Level II.
            feat(
                'Protection',
                'Block',
                [[Earth], [Wind]],
                [
                    { block: 2, effects: [PROTECTION_PAID] },
                    { block: 3, effects: [PROTECTION_PAID, PROTECTION_WILD] },
                    { block: 3, effects: [PROTECTION_PAID, PROTECTION_WILD] }
                ]
            )
        ]
    },
    [CharacterName.Jharuk]: {
        feats: [
            feat(
                'Slowdown',
                'Skill',
                [[Water], [Fire]],
                [
                    { effects: [SLOWDOWN_LATE] },
                    { effects: [SLOWDOWN_LATE, 'That enemy deals 1 less damage'] },
                    {
                        effects: [
                            'The attacks of any 2 enemies wait until the heroes have resolved their combat',
                            'Those enemies deal 1 less damage each'
                        ]
                    }
                ],
                [[Water], [Fire], [Fire, Water]]
            ),
            feat(
                'Switch Stance',
                'Skill',
                [
                    [Water, Wind],
                    [Water, Wind]
                ],
                [
                    { effects: [switchStance(1)] },
                    { effects: [switchStance(2)] },
                    { effects: [switchStance(3)] }
                ]
            ),
            // Legendary Preemptive Hit has the slots of Legendary Slowdown, as printed: the
            // owner confirmed it is not a misprint (#190).
            feat(
                'Preemptive Hit',
                'Attack',
                [[Fire], [Earth, Fire]],
                [
                    { damage: 2, effects: [preemptive(1)] },
                    { damage: 3, effects: [preemptive(1)] },
                    { damage: 3, effects: [preemptive(2)] }
                ],
                [[Water], [Fire], [Fire, Water]]
            ),
            // Misprint: the Legendary card of Frozen Block is titled "Legendary Frozen Axe" on the
            // owner's photo, but its values and slots are those of Frozen Block. The catalog names
            // it "Legendary Frozen Block" (owner's decision, 2026-12-15, #190).
            feat(
                'Frozen Block',
                'Block',
                [[Earth], [Water]],
                [
                    { block: 2, effects: [`1 Chronicle point: ${FROZEN_GAIN}`] },
                    { block: 3, effects: [`1 Chronicle point: ${FROZEN_GAIN}`] },
                    { block: 4, effects: [`If ${FROZEN_GAIN.slice(3)}`] }
                ]
            )
        ]
    },
    [CharacterName.Alteric]: {
        feats: [
            feat(
                'Knowledge',
                'Skill',
                [[Water], [Wind]],
                [
                    { effects: knowledge(1, 1) },
                    { effects: knowledge(2, 2) },
                    { effects: knowledge(3, 2, true) }
                ],
                [[Water], [Wind], [Water, Wind]]
            ),
            feat(
                'Heat Song',
                'Attack',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [
                    { damage: 2, effects: [heatSong(1)] },
                    { damage: 3, effects: [heatSong(1)] },
                    { damage: 4, effects: [heatSong(2)] }
                ],
                threeDual(Earth, Fire)
            ),
            feat(
                'Awaken',
                'Skill',
                [[Wind], [Water]],
                [{ effects: awaken(2) }, { effects: awaken(1) }, { effects: AWAKEN_LEGENDARY }]
            ),
            feat(
                'Glass Wall',
                'Block',
                [[Earth], [Earth, Water]],
                [
                    { block: 1, effects: [GLASS_PAID] },
                    { block: 2, effects: [GLASS_PAID] },
                    { block: 3, effects: [GLASS_PAID] }
                ]
            )
        ]
    },
    [CharacterName.Dorvid]: {
        feats: [
            feat(
                'Vitner Transfer',
                'Skill',
                [[Water], [Wind]],
                [
                    { effects: vitnerTransfer('1 positive Chronicle status token', 2, 1) },
                    {
                        effects: vitnerTransfer(
                            '1 positive Chronicle status token or 1 positive attack token',
                            3,
                            1
                        )
                    },
                    {
                        effects: vitnerTransfer(
                            '1 positive Chronicle status token or 1 positive attack token',
                            3,
                            2
                        )
                    }
                ],
                [[Water], [Wind], [Water, Wind]]
            ),
            feat(
                'Enemy Charm',
                'Skill',
                [
                    [Water, Wind],
                    [Water, Wind]
                ],
                [{ effects: enemyCharm(1) }, { effects: enemyCharm(2) }, { effects: enemyCharm(3) }]
            ),
            feat(
                'Defensive Swap',
                'Skill',
                [[Wind], [Water, Wind]],
                [
                    { effects: defensiveSwap(2) },
                    { effects: defensiveSwap(3) },
                    { effects: defensiveSwap(5) }
                ],
                [[Water], [Wind], [Water, Wind]]
            ),
            feat(
                'Hold',
                'Block',
                [[Earth], [Earth, Water]],
                [
                    { block: 2, effects: [holdCancel(2)] },
                    { block: 3, effects: [holdCancel(2)] },
                    { block: 4, effects: [holdCancel(1)] }
                ]
            )
        ]
    },
    [CharacterName.Vorkal]: {
        feats: [
            feat(
                'Hum Along',
                'Skill',
                [[Water], [Wind]],
                [
                    { effects: humAlong(1, 1) },
                    { effects: humAlong(1, 2) },
                    { effects: humAlong(2, 2) }
                ],
                [[Water], [Wind], [Water, Wind]]
            ),
            feat(
                'Whistle of Strength',
                'Skill',
                [[Wind], [Fire, Wind]],
                [
                    { effects: whistleOfStrength('4 or more', 2) },
                    { effects: whistleOfStrength('4 or more', 4) },
                    { effects: whistleOfStrength('5 or 6', 6) }
                ]
            ),
            feat(
                'Humming Solo',
                'Attack',
                [[Earth], [Earth, Water]],
                [
                    { damage: 2, effects: HUMMING_SOLO },
                    { damage: 3, effects: HUMMING_SOLO },
                    { damage: 4, effects: HUMMING_SOLO }
                ],
                [[Earth], [Earth, Water], [Earth, Water]]
            ),
            feat(
                'Whistle of Might',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: whistleOfMight(1, 1) },
                    { effects: whistleOfMight(2, 1) },
                    { effects: whistleOfMight(3, 2) }
                ]
            )
        ]
    },
    [CharacterName.Einar]: {
        feats: [
            feat(
                'Opportunity Hit',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: opportunityHit(1, 2) },
                    { effects: opportunityHit(2, 2) },
                    { effects: opportunityHit(2, 3) }
                ],
                [[Water], [Earth, Water], [Earth, Water]]
            ),
            feat(
                'Weak Spot',
                'Attack',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [
                    { damage: 3, effects: [WEAK_SPOT_DEFEAT] },
                    { damage: 4, effects: [WEAK_SPOT_DEFEAT] },
                    { damage: 5, effects: [WEAK_SPOT_DEFEAT] }
                ]
            ),
            feat(
                'Reflection',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: [reflection('this hero', 1)] },
                    { effects: [reflection('this hero', 2)] },
                    { effects: [reflection('any hero', 2)] }
                ],
                [[Water], [Water, Wind], [Water, Wind]]
            ),
            feat(
                'Strategic Block',
                'Block',
                [[Earth], [Wind]],
                [
                    { block: 2, effects: [STRATEGIC_TOKEN] },
                    { block: 3, effects: [STRATEGIC_TOKEN] },
                    { block: 4, effects: [STRATEGIC_TOKEN] }
                ]
            )
        ]
    },
    [CharacterName.Hjordis]: {
        feats: [
            feat(
                'Wild Senses',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: wildSenses(1, 1) },
                    { effects: wildSenses(1, 2) },
                    { effects: wildSenses(2, 2) }
                ]
            ),
            feat(
                'Wild Hit',
                'Skill',
                [[Water], [Earth, Water]],
                [{ effects: wildHit(3) }, { effects: wildHit(4) }, { effects: wildHit(6) }],
                [[Water], [Earth, Water], [Earth, Water]]
            ),
            feat(
                'Razor Strike',
                'Attack',
                [[Fire], [Earth, Fire]],
                [
                    { damage: 3, effects: [razorStrike(1)] },
                    { damage: 4, effects: [razorStrike(1)] },
                    { damage: 5, effects: [razorStrike(2)] }
                ],
                [[Fire], [Earth, Fire], [Earth, Fire]]
            ),
            feat(
                'Analytical Block',
                'Block',
                [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                [
                    { block: 2, effects: [analyticalBlock(1)] },
                    { block: 3, effects: [analyticalBlock(1)] },
                    { block: 3, effects: [analyticalBlock(2)] }
                ]
            )
        ]
    },
    [CharacterName.Nanna]: {
        feats: [
            feat(
                'Burden',
                'Skill',
                [
                    [Earth, Water],
                    [Earth, Water]
                ],
                [{ effects: [burden(1)] }, { effects: [burden(2)] }, { effects: [burden(3)] }],
                [
                    [Earth, Water],
                    [Earth, Water],
                    [Earth, Water]
                ]
            ),
            feat(
                'Thirst Strike',
                'Attack',
                [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                [
                    { damage: 3, effects: [thirstStrike(3)] },
                    { damage: 4, effects: [thirstStrike(4)] },
                    { damage: 5, effects: [thirstStrike(5)] }
                ],
                [
                    [Fire, Wind],
                    [Fire, Wind],
                    [Fire, Wind]
                ]
            ),
            feat(
                'Teeming',
                'Skill',
                [[Water], [Water, Wind]],
                [{ effects: teeming(1, 1) }, { effects: teeming(2, 1) }, { effects: teeming(2, 2) }]
            ),
            feat(
                'Close Strike',
                'Attack',
                [[Wind], [Fire, Wind]],
                [
                    { damage: 2, effects: [CLOSE_SWAP] },
                    { damage: 3, effects: [CLOSE_SWAP] },
                    { damage: 4, effects: [CLOSE_SWAP] }
                ]
            )
        ]
    },
    [CharacterName.Ulf]: {
        feats: [
            feat(
                'Supply',
                'Skill',
                [
                    [Earth, Wind],
                    [Earth, Wind]
                ],
                [{ effects: supply(1, 1) }, { effects: supply(2, 1) }, { effects: supply(3, 2) }]
            ),
            feat(
                'Combined Speed',
                'Attack',
                [[Fire], [Fire, Wind]],
                [
                    { damage: 3, effects: [COMBINED_SPEED] },
                    { damage: 4, effects: [COMBINED_SPEED] },
                    { damage: 5, effects: [COMBINED_SPEED] }
                ],
                [[Fire], [Fire, Wind], [Fire, Wind]]
            ),
            feat(
                'Synchronized Swap',
                'Block',
                [[Earth], [Earth, Wind]],
                [
                    { block: 2, effects: synchronizedSwap(false) },
                    { block: 3, effects: synchronizedSwap(false) },
                    { block: 4, effects: synchronizedSwap(true) }
                ]
            ),
            feat(
                'Leadership',
                'Skill',
                [
                    [Fire, Water],
                    [Fire, Water]
                ],
                [
                    {
                        effects: [
                            LEADERSHIP_TOKEN,
                            LEADERSHIP_REVIVE,
                            'Pay 1 Chronicle point: a guard is refreshed'
                        ]
                    },
                    {
                        effects: [
                            `${LEADERSHIP_TOKEN} and refresh a guard (pay 1 Chronicle point more to refresh both)`,
                            LEADERSHIP_REVIVE
                        ]
                    },
                    {
                        effects: [`${LEADERSHIP_TOKEN} and refresh both guards`, LEADERSHIP_REVIVE]
                    }
                ]
            )
        ]
    },
    [CharacterName.Sigge]: {
        feats: [
            feat(
                'Selection',
                'Skill',
                [
                    [Fire, Water],
                    [Fire, Water]
                ],
                [
                    { effects: selectionHexes(1, 2) },
                    { effects: selectionHexes(1, 3) },
                    { effects: selectionHexes(2, 3) }
                ]
            ),
            feat(
                'Hexes Wall',
                'Block',
                [[Earth], [Earth, Wind]],
                [
                    { block: 2, effects: [hexesWall(1)] },
                    { block: 3, effects: [hexesWall(2)] },
                    { block: 4, effects: [hexesWall(3)] }
                ],
                [[Earth], [Earth, Wind], [Earth, Wind]]
            ),
            feat(
                'Dark Light',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: darkLight(2, '1 more Hex') },
                    { effects: darkLight(1, '1 more Hex') },
                    { effects: darkLight(2, 'every Hex') }
                ],
                [[Water], [Water, Wind], [Water, Wind]]
            ),
            feat(
                'Dark Power',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: darkPower(1, 1) },
                    { effects: darkPower(1, 2) },
                    { effects: darkPower(2, 2) }
                ]
            )
        ]
    },
    [CharacterName.Lagertha]: {
        feats: [
            feat(
                'Restoration',
                'Skill',
                [[Water], [Fire, Water]],
                [
                    { effects: restoration(3) },
                    { effects: restoration(2) },
                    { effects: restoration(2, 5) }
                ]
            ),
            feat(
                'Inquisition',
                'Skill',
                [
                    [Earth, Wind],
                    [Earth, Wind]
                ],
                [
                    { effects: inquisition(1, 2) },
                    { effects: inquisition(1, 3) },
                    { effects: inquisition(2, 4) }
                ]
            ),
            feat(
                'Relief',
                'Attack',
                [[Wind], [Fire, Wind]],
                [
                    { damage: 3, effects: [relief(1)] },
                    { damage: 4, effects: [relief(1)] },
                    { damage: 4, effects: [relief(3)] }
                ],
                [[Wind], [Earth, Wind], [Earth, Wind]]
            ),
            feat(
                'Companionship',
                'Skill',
                [[Earth], [Earth, Wind]],
                [
                    { effects: companionship(1, 3) },
                    { effects: companionship(2, 4) },
                    { effects: companionship(3, 4) }
                ],
                [[Earth], [Earth, Wind], [Earth, Wind]]
            )
        ]
    },
    [CharacterName.Njord]: {
        feats: [
            feat(
                'Foresight Aid',
                'Attack',
                [[Earth], [Water]],
                [
                    { damage: 2, fast: true, effects: [FORESIGHT_FAST] },
                    { damage: 3, fast: true, effects: [FORESIGHT_FAST] },
                    { damage: 4, fast: true, effects: [FORESIGHT_FAST] }
                ]
            ),
            feat(
                'Complete Aid',
                'Skill',
                [[Wind], [Earth]],
                [
                    { effects: completeAid(1) },
                    { effects: completeAid(2) },
                    { effects: completeAid(3) }
                ],
                [[Wind], [Earth], [Water]]
            ),
            feat(
                'Grace',
                'Skill',
                [[Wind], [Fire, Wind]],
                [{ effects: grace(1, 3) }, { effects: grace(1, 2) }, { effects: grace(2, 2) }]
            ),
            feat(
                'Cleanse',
                'Skill',
                [[Water], [Wind]],
                [{ effects: cleanse(1) }, { effects: cleanse(2) }, { effects: cleanse(3) }],
                [
                    [Water, Wind],
                    [Water, Wind],
                    [Water, Wind]
                ]
            )
        ]
    },
    [CharacterName.Omenspeaker]: {
        feats: [
            feat(
                'Improvised Sonata',
                'Attack',
                [[Fire], [Fire, Water]],
                [
                    { damage: 2, guess: 'rune', effects: [sonata(2)] },
                    { damage: 3, guess: 'rune', effects: [sonata(3)] },
                    { damage: 4, guess: 'rune', effects: [sonata(4)] }
                ],
                [[Fire], [Fire], [Fire, Water]]
            ),
            feat(
                'Fear Song',
                'Block',
                [[Earth], [Earth, Water]],
                [
                    { block: 2, guess: 'attack-modifier', effects: [fearSong(2)] },
                    { block: 3, guess: 'attack-modifier', effects: [fearSong(2)] },
                    { block: 3, guess: 'attack-modifier', effects: [fearSong(3)] }
                ]
            ),
            feat(
                'Empathy',
                'Skill',
                [[Wind], [Water, Wind]],
                [
                    { guess: 'rune', effects: empathy(1, 1) },
                    { guess: 'rune', effects: empathy(2, 1) },
                    { guess: 'rune', effects: empathy(2, 2) }
                ]
            ),
            feat(
                'Enthrall',
                'Skill',
                [[Water], [Wind]],
                [
                    { effects: [ENTHRALL] },
                    {
                        effects: [
                            ENTHRALL,
                            '2 Chronicle points: give any 1 hero 1 more positive health token or positive Chronicle token'
                        ]
                    },
                    {
                        effects: [
                            'Give any 1 hero a positive health token and a positive Chronicle token',
                            '2 Chronicle points: give any 1 hero another positive health token and positive Chronicle token'
                        ]
                    }
                ],
                [[Water], [Wind], [Water, Wind]]
            )
        ]
    },
    [CharacterName.Luriele]: {
        feats: [
            feat(
                'Iteration',
                'Skill',
                [[Water], [Fire, Water]],
                [{ effects: iteration() }, { effects: iteration(1) }, { effects: iteration(2) }]
            ),
            feat(
                'Ease',
                'Skill',
                [[Wind], [Earth, Wind]],
                [{ effects: ease(1) }, { effects: ease(2) }, { effects: ease(3) }],
                [[Wind], [Earth, Wind], [Earth, Wind]]
            ),
            feat(
                'Lead Up',
                'Skill',
                [[Water], [Fire, Water]],
                [{ effects: leadUp(1) }, { effects: leadUp(2) }, { effects: leadUp(3) }]
            ),
            feat(
                'Grand Defense',
                'Block',
                [[Earth], [Earth, Wind]],
                [
                    { block: 2, effects: [grandDefense(2)] },
                    { block: 3, effects: [grandDefense(3)] },
                    { block: 4, effects: [grandDefense(4)] }
                ]
            )
        ]
    },
    [CharacterName.Ymir]: {
        feats: [
            feat(
                'Natural Vitner',
                'Skill',
                [[Water], [Wind]],
                [
                    { effects: naturalVitner(2, 2) },
                    { effects: naturalVitner(3, 1) },
                    { effects: naturalVitner(4, 1) }
                ]
            ),
            feat(
                'Hawk Sight',
                'Skill',
                [[Wind], [Earth, Wind]],
                [{ effects: hawkSight(1) }, { effects: hawkSight(2) }, { effects: hawkSight(3) }]
            ),
            feat(
                'Feline Swiftness',
                'Attack',
                [[Fire], [Water]],
                [
                    { damage: 4, effects: [FELINE_FAST] },
                    { damage: 5, effects: [FELINE_FAST] },
                    { damage: 7, effects: [FELINE_FAST] }
                ]
            ),
            feat(
                'Heighten Senses',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: heightenSenses(0) },
                    { effects: heightenSenses(1) },
                    { effects: heightenSenses(3) }
                ]
            )
        ]
    },
    [CharacterName.Johrus]: {
        feats: [
            alsoType(
                feat(
                    'Demonic Flare',
                    'Attack',
                    [
                        [Earth, Fire],
                        [Earth, Fire]
                    ],
                    [
                        { damage: 2, block: 2 },
                        { damage: 3, block: 3 },
                        { damage: 4, block: 4 }
                    ]
                ),
                'Block'
            ),
            feat(
                'Demonic Dance',
                'Attack',
                [
                    [Fire, Water],
                    [Earth, Fire]
                ],
                [
                    { damage: 4, fast: true, effects: [DANCE_LINE] },
                    { damage: 5, fast: true, effects: [DANCE_LINE] },
                    { damage: 6, fast: true, effects: [DANCE_LINE] }
                ],
                [[Fire], [Earth], [Earth, Water]]
            ),
            feat(
                'Punitive Flame',
                'Skill',
                [
                    [Earth, Wind],
                    [Earth, Wind]
                ],
                [
                    { effects: punitiveFlame('Any 1 hero', 1) },
                    { effects: punitiveFlame('Any 1 hero', 2) },
                    { effects: punitiveFlame('Each hero', 2) }
                ]
            ),
            feat(
                'Wrath',
                'Skill',
                [[Fire], [Fire, Wind]],
                [
                    { effects: wrath('Each of 2 enemies', 5) },
                    { effects: wrath('Each enemy', 5) },
                    { effects: wrath('Each enemy', 6) }
                ],
                [[Fire], [Wind], [Fire, Wind]]
            )
        ]
    },
    [CharacterName.Didre]: {
        feats: [
            feat(
                'Blunt Strike',
                'Attack',
                [[Wind], [Earth]],
                [
                    { damage: 3, effects: [BLUNT_DOUBLE] },
                    { damage: 4, effects: [BLUNT_DOUBLE] },
                    { damage: 5, effects: [BLUNT_DOUBLE] }
                ],
                [[Wind], [Earth], [Earth, Wind]]
            ),
            feat(
                'Honor',
                'Skill',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [
                    { effects: honorEither(2) },
                    { effects: honorEither(3) },
                    { effects: ['Both: 3 more damage and 3 more block'] }
                ]
            ),
            feat(
                'Embattle',
                'Attack',
                [[Water], [Earth, Water]],
                [
                    { damage: 3, effects: [EMBATTLE_TOKEN] },
                    { damage: 4, effects: [EMBATTLE_TOKEN] },
                    { damage: 4, effects: [EMBATTLE_TOKEN] }
                ]
            ),
            feat(
                'Chain Hit',
                'Block',
                [[Wind], [Earth]],
                [
                    { block: 2, effects: [chainHit(2)] },
                    { block: 3, effects: [chainHit(3)] },
                    { block: 4, effects: [chainHit(3)] }
                ],
                [[Wind], [Earth], [Earth, Wind]]
            )
        ]
    },
    [CharacterName.Agnarbork]: {
        feats: [
            feat(
                'Selection',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: selection('1 negative status token of a type you lack', 'Fast') },
                    {
                        effects: selection(
                            '1 negative status token of a type you lack',
                            'Fast, +1 damage'
                        )
                    },
                    {
                        effects: selection(
                            '2 negative status tokens of any type',
                            'Fast, +1 damage'
                        )
                    }
                ],
                [[Water], [Earth, Water], [Earth, Water]]
            ),
            // The prefill of "Attack" adds the bonus when the hero has 2 or more negative status
            // tokens on the track.
            feat(
                'Weakness Strike',
                'Attack',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [weaknessStrike(3, 2), weaknessStrike(4, 2), weaknessStrike(5, 3)],
                threeDual(Earth, Fire)
            ),
            feat(
                'Resting Mind',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: restingMind(1, 1) },
                    { effects: restingMind(2, 1) },
                    { effects: restingMind(3, 2) }
                ]
            ),
            feat(
                'Chamber Dream',
                'Skill',
                [[Earth], [Wind]],
                [
                    { effects: chamberDream(2, '4 Chronicle points') },
                    { effects: chamberDream(2, '3 Chronicle points') },
                    { effects: chamberDream(3, '3 Chronicle points') }
                ]
            )
        ]
    },
    [CharacterName.Briya]: {
        feats: [
            feat(
                'Energy',
                'Skill',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [
                    { effects: ['1 Attack: +2 damage', '1 Chronicle point: refresh'] },
                    { effects: ['1 Attack: +3 damage', '1 Chronicle point: refresh'] },
                    { effects: ['1 Attack: +4 damage', '1 Chronicle point: refresh'] }
                ]
            ),
            feat(
                'Evasion',
                'Block',
                [[Earth], [Earth, Water]],
                [
                    { block: 2, effects: ['Exhaust: +2 block'] },
                    { block: 3, effects: ['Exhaust: +3 block'] },
                    {
                        block: 4,
                        effects: [
                            'Exhaust: +4 block',
                            'If already exhausted: gain 1 Chronicle point'
                        ]
                    }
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
                [
                    { damage: 2, effects: ['If the target is defeated: gain 2 Chronicle points'] },
                    { damage: 4, effects: ['If the target is defeated: gain 2 Chronicle points'] },
                    { damage: 6, effects: ['If the target is defeated: gain 2 Chronicle points'] }
                ],
                threeDual(Fire, Wind)
            ),
            feat(
                'Shadowstep',
                'Attack',
                [[Wind], [Earth]],
                [
                    { damage: 2, fast: true, effects: ['If exhausted: +2 damage'] },
                    { damage: 3, fast: true, effects: ['If exhausted: +3 damage'] },
                    { damage: 4, fast: true, effects: ['If exhausted: +4 damage'] }
                ]
            )
        ]
    },
    [CharacterName.Dora]: {
        feats: [
            feat(
                'Stance Swap',
                'Skill',
                [[Wind], [Water, Wind]],
                [
                    { effects: [`1 Chronicle point: ${SHEIK_SWAP}`, SHEIK_VULNERABLE] },
                    { effects: [SHEIK_SWAP, SHEIK_VULNERABLE] },
                    { effects: ['Gain 2 Chronicle points', SHEIK_SWAP, SHEIK_VULNERABLE] }
                ]
            ),
            // The prefill of "Attack" fills the base damage: the players add the bonus of an
            // aggressive Sheik at the table.
            feat(
                'Squeal Attack',
                'Attack',
                [[Fire], [Fire, Wind]],
                [
                    { damage: 3, effects: [sheikAggressive(1)] },
                    { damage: 4, effects: [sheikAggressive(2)] },
                    { damage: 5, effects: [sheikAggressive(2)] }
                ],
                [[Fire], [Fire, Wind], [Fire, Wind]]
            ),
            feat(
                'Shriek Block',
                'Block',
                [[Earth], [Earth, Water]],
                [
                    { block: 2, effects: [sheikDefensive(1)] },
                    { block: 2, effects: [sheikDefensive(2)] },
                    { block: 3, effects: [sheikDefensive(2)] }
                ],
                [[Earth], [Earth, Water], [Earth, Water]]
            ),
            feat(
                'Duet',
                'Skill',
                [[Wind], [Water, Wind]],
                [
                    { effects: duet('1 Chronicle point') },
                    { effects: duet('2 Chronicle points') },
                    { effects: duet('3 Chronicle points') }
                ]
            )
        ]
    },
    [CharacterName.Felerion]: {
        feats: [
            feat(
                "Gods' Hymn",
                'Skill',
                [[Earth], [Wind]],
                [
                    {
                        effects: [
                            'Any 1 hero gains 1 positive attack token',
                            'Or 1 positive defense token'
                        ]
                    },
                    {
                        effects: [
                            'Any 1 hero gains 1 positive attack token',
                            'Or 1 positive defense token',
                            '2 Chronicle points: gain the other token too'
                        ]
                    },
                    {
                        effects: [
                            'Any 1 hero gains 1 positive attack token and 1 positive defense token',
                            '2 Chronicle points: gain them again'
                        ]
                    }
                ],
                [[Earth], [Wind], [Earth, Wind]]
            ),
            feat(
                'Mocking Song',
                'Skill',
                [[Earth], [Earth, Wind]],
                [
                    { effects: mockingSong(2) },
                    { effects: mockingSong(3) },
                    { effects: mockingSong(4) }
                ]
            ),
            feat(
                'Brave Ballad',
                'Skill',
                [[Wind], [Water, Wind]],
                [
                    {
                        effects: [
                            'You and another hero each: refresh, or discard 1 negative status token'
                        ]
                    },
                    {
                        effects: [
                            'You and another hero each refresh and discard 1 negative status token'
                        ]
                    },
                    {
                        effects: [
                            'You and another hero each gain 1 Chronicle point, refresh and discard 1 negative status token'
                        ]
                    }
                ],
                [[Wind], [Earth, Wind]]
            ),
            feat(
                'Sweet Melody',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: ['You and another hero gain 1 Chronicle point'] },
                    { effects: ['You and another hero gain 2 Chronicle points'] },
                    { effects: ['You and another hero gain 3 Chronicle points'] }
                ],
                [[Water], [Wind], [Water, Wind]]
            )
        ]
    },
    [CharacterName.Hjalmar]: {
        feats: [
            feat(
                'Inner Force',
                'Skill',
                [
                    [Earth, Water],
                    [Earth, Water]
                ],
                [
                    { effects: ['Gain 1 Chronicle point', darkBonus('1 Chronicle point')] },
                    { effects: ['Gain 2 Chronicle points', darkBonus('1 Chronicle point')] },
                    { effects: ['Gain 3 Chronicle points', darkBonus('2 Chronicle points')] }
                ],
                threeDual(Earth, Water)
            ),
            feat(
                'Reaction',
                'Block',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [
                    { block: 2, effects: [darkReply(3)] },
                    { block: 3, effects: [darkReply(4)] },
                    { block: 4, effects: [darkReply(5)] }
                ],
                threeDual(Earth, Fire)
            ),
            feat(
                'Preparation',
                'Skill',
                [
                    [Earth, Water],
                    [Earth, Water]
                ],
                [
                    { effects: [...PREPARATION, preparationHeal(1)] },
                    { effects: [...PREPARATION, preparationHeal(2)] },
                    { effects: [...PREPARATION, preparationHeal(3)] }
                ]
            ),
            // "Attack" fills the damage as for any Attack card. The stop of the draw stays a line:
            // the players tap "Stop drawing".
            feat(
                'Interruptive Strike',
                'Attack',
                [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                [
                    { damage: 4, fast: true, effects: INTERRUPT },
                    { damage: 5, fast: true, effects: INTERRUPT },
                    { damage: 6, fast: true, effects: INTERRUPT }
                ]
            )
        ]
    },
    [CharacterName.Iona]: {
        feats: [
            feat(
                'Water Barrier',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: waterBarrier() },
                    { effects: waterBarrier('2 Chronicle points') },
                    { effects: waterBarrier('1 Chronicle point') }
                ]
            ),
            feat(
                'Untouchable',
                'Block',
                [[Earth], [Earth, Wind]],
                [
                    { block: 1, effects: [untouchable('2 Chronicle points')] },
                    { block: 2, effects: [untouchable('2 Chronicle points')] },
                    { block: 3, effects: [untouchable('1 Chronicle point')] }
                ],
                [[Earth], [Earth, Wind], [Earth, Wind]]
            ),
            feat(
                'Vitner Charge',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: vitnerCharge(2) },
                    { effects: vitnerCharge(3) },
                    { effects: vitnerCharge(4) }
                ]
            ),
            feat(
                'Discharge',
                'Attack',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [
                    { damage: 2, effects: [discharge(5)] },
                    { damage: 3, effects: [discharge(6)] },
                    { damage: 4, effects: [discharge(8)] }
                ],
                threeDual(Earth, Fire)
            )
        ]
    },
    [CharacterName.Ivor]: {
        feats: [
            feat(
                'Quiver Deflect',
                'Skill',
                [[Water], [Fire, Water]],
                [
                    { effects: [nextBlock(1), quiverDiscard('1 positive defense token')] },
                    {
                        effects: [
                            nextBlock(1),
                            quiverDiscard('1 positive defense token and 1 Chronicle point')
                        ]
                    },
                    {
                        effects: [
                            nextBlock(2),
                            quiverDiscard('2 positive defense tokens and 1 Chronicle point')
                        ]
                    }
                ]
            ),
            feat(
                'Defensive Shot',
                'Attack',
                [[Fire], [Fire, Wind]],
                [
                    { damage: 3, effects: [DEFENSE_AS_ATTACK] },
                    { damage: 4, effects: [DEFENSE_AS_ATTACK] },
                    { damage: 6, effects: [DEFENSE_AS_ATTACK] }
                ],
                [[Fire], [Fire, Wind], [Fire, Wind]]
            ),
            // Misprint: the Legendary card of Barrier is titled "Barrier II" on the owner's copy,
            // but its 3 slots and its values are above Barrier II. The catalog names it
            // "Legendary Barrier" (owner's decision, 2026-12-14, #128).
            feat(
                'Barrier',
                'Skill',
                [
                    [Earth, Wind],
                    [Earth, Wind]
                ],
                [
                    { effects: ['Gain 1 Chronicle point', nextBlock(1)] },
                    { effects: ['Gain 1 Chronicle point', nextBlock(2)] },
                    { effects: ['Gain 2 Chronicle points', nextBlock(3)] }
                ],
                threeDual(Earth, Wind)
            ),
            feat(
                'Defensive Stance',
                'Block',
                [[Earth], [Earth, Wind]],
                [
                    { block: 2, effects: [stanceHeal(2)] },
                    { block: 3, effects: [stanceHeal(2)] },
                    { block: 3, effects: [stanceHeal(3)] }
                ]
            )
        ]
    },
    [CharacterName.Kattly]: {
        feats: [
            feat(
                'Vitner Focus',
                'Skill',
                [[Water], [Wind]],
                [
                    { effects: vitnerFocus(2) },
                    { effects: vitnerFocus(3) },
                    { effects: vitnerFocus(4) }
                ]
            ),
            feat(
                'Ghost Voices',
                'Skill',
                [[Wind], [Earth, Wind]],
                [
                    {
                        effects: [
                            'Gain 1 positive Chronicle token and 1 negative health token',
                            GHOST_COST
                        ]
                    },
                    { effects: ['Gain 1 positive Chronicle token', GHOST_COST] },
                    { effects: ['Gain 2 positive Chronicle tokens', GHOST_COST] }
                ],
                [[Wind], [Earth, Wind], [Earth]]
            ),
            feat(
                'True Sight',
                'Skill',
                [
                    [Water, Wind],
                    [Water, Wind]
                ],
                [
                    { effects: ['Gain 2 Chronicle points'] },
                    {
                        effects: [
                            'Gain 2 Chronicle points',
                            '1 Chronicle point: 1 discarded feat card to the top of the deck'
                        ]
                    },
                    {
                        effects: [
                            'Gain 3 Chronicle points',
                            '1 Chronicle point: up to 2 discarded feat cards to the top of the deck'
                        ]
                    }
                ],
                threeDual(Water, Wind)
            ),
            feat(
                'Dark Tendrils',
                'Attack',
                [[Fire], [Water]],
                [
                    { damage: 1, times: 2, effects: ['2 Chronicle points: 1 more damage'] },
                    { damage: 2, times: 2, effects: ['2 Chronicle points: 2 more damage'] },
                    { damage: 3, times: 2, effects: ['2 Chronicle points: 3 more damage'] }
                ]
            )
        ]
    },
    [CharacterName.Ketil]: {
        feats: [
            feat(
                'Drive',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: [CHRONICLE_TOKEN, loseHealth(2)] },
                    { effects: [CHRONICLE_TOKEN, loseHealth(1)] },
                    { effects: [CHRONICLE_TOKEN] }
                ]
            ),
            // The prefill of "Attack" fills the base damage: the players add the bonus at the
            // table when the hero is low on health.
            feat(
                'Fire Strike',
                'Attack',
                [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                [
                    { damage: 3, effects: [lowHealth(5, 1)] },
                    { damage: 4, effects: [lowHealth(5, 2)] },
                    { damage: 4, effects: [lowHealth(6, 3)] }
                ],
                threeDual(Fire, Wind)
            ),
            feat(
                'Recharge',
                'Skill',
                [[Earth], [Earth, Wind]],
                [
                    { effects: ['Gain 2 Chronicle points', loseHealth(1)] },
                    { effects: ['Gain 3 Chronicle points', loseHealth(2)] },
                    { effects: ['Gain 4 Chronicle points', loseHealth(3)] }
                ]
            ),
            feat(
                'Gloom',
                'Skill',
                [[Earth], [Wind]],
                [
                    { effects: [...GLOOM, 'Each hero gains 1 positive health token'] },
                    { effects: [...GLOOM, 'Each hero picks 1 positive health or defense token'] },
                    { effects: [...GLOOM, 'Each hero picks 1 positive status token of any type'] }
                ],
                [[Earth], [Wind], [Earth, Wind]]
            )
        ]
    },
    [CharacterName.Lydana]: {
        feats: [
            feat(
                "Troll's Strength",
                'Skill',
                [[Wind], [Fire, Wind]],
                [
                    { effects: trollStrength(2, 3) },
                    { effects: trollStrength(3, 4) },
                    { effects: trollStrength(4, 6) }
                ]
            ),
            feat(
                'Silence',
                'Skill',
                [
                    [Water, Wind],
                    [Water, Wind]
                ],
                [
                    {
                        effects: [
                            'Gain 1 Chronicle point',
                            'If an enemy ability is revealed: cancel it, gain 1 Chronicle point'
                        ]
                    },
                    {
                        effects: [
                            'Gain 1 Chronicle point',
                            'If an enemy ability is revealed: cancel it, gain 3 Chronicle points'
                        ]
                    },
                    {
                        effects: [
                            'Gain 1 Chronicle point',
                            'If an enemy ability is revealed: cancel it, gain 3 Chronicle points, 2 damage to that enemy'
                        ]
                    }
                ],
                threeDual(Water, Wind)
            ),
            feat(
                "Lindwurm's Blood",
                'Skill',
                [[Water], [Wind]],
                [
                    {
                        effects: [
                            'Gain 1 Chronicle point',
                            'Or 2 Chronicle points: any 1 hero gains 1 positive health token'
                        ]
                    },
                    {
                        effects: [
                            'Gain 2 Chronicle points',
                            'Or 2 Chronicle points: any 1 hero gains 1 positive health token'
                        ]
                    },
                    {
                        effects: [
                            'Gain 3 Chronicle points',
                            'Or 2 Chronicle points: each hero gains 1 positive health token'
                        ]
                    }
                ]
            ),
            feat(
                'Hand of Death',
                'Attack',
                [[Earth], [Earth, Water]],
                [
                    {
                        damage: 3,
                        effects: [
                            'If the target is left with 1 health: defeated, gain 1 Chronicle point'
                        ]
                    },
                    {
                        damage: 4,
                        effects: [
                            'If the target is left with 2 health or less: defeated, gain 1 Chronicle point'
                        ]
                    },
                    {
                        damage: 5,
                        effects: [
                            'If the target is left with 3 health or less: defeated, gain 2 Chronicle points'
                        ]
                    }
                ],
                [[Earth], [Water], [Earth, Water]]
            )
        ]
    },
    [CharacterName.Maelling]: {
        feats: [
            feat(
                'Mighty Shot',
                'Skill',
                [[Earth], [Earth, Wind]],
                [
                    {
                        effects: [
                            '1 Attack loses Fast: +3 damage',
                            'Or 2 Chronicle points: 1 Attack +3 damage'
                        ]
                    },
                    {
                        effects: [
                            '1 Attack loses Fast: double its damage',
                            'Or 3 Chronicle points: 1 Attack deals double damage'
                        ]
                    },
                    {
                        effects: [
                            '1 Attack loses Fast: triple its damage',
                            'Or 3 Chronicle points: 1 Attack deals triple damage'
                        ]
                    }
                ],
                threeDual(Earth, Wind)
            ),
            feat(
                'Tracking',
                'Skill',
                [
                    [Fire, Water],
                    [Fire, Water]
                ],
                [
                    { effects: ['Foretell 1 Enemy Attack card', 'Gain 1 Chronicle point'] },
                    { effects: ['Foretell 2 Enemy Attack cards', 'Gain 1 Chronicle point'] },
                    { effects: ['Foretell 2 Enemy Attack cards', 'Gain 2 Chronicle points'] }
                ]
            ),
            feat(
                'Crippling Shot',
                'Attack',
                [[Wind], [Earth, Wind]],
                [
                    {
                        damage: 3,
                        effects: ['If you discard 1 positive status token: +3 damage']
                    },
                    {
                        damage: 4,
                        effects: ['If you discard 1 negative status token: +3 damage']
                    },
                    {
                        damage: 5,
                        effects: ['If you discard 1 status token (positive or negative): +4 damage']
                    }
                ],
                [[Wind], [Earth], [Earth, Wind]]
            ),
            feat(
                'Focus',
                'Skill',
                [[Water], [Earth]],
                [
                    { effects: ['Gain 1 positive attack token and 1 negative defense token'] },
                    {
                        effects: [
                            'Gain 1 positive attack token and 1 negative defense token',
                            'If a game effect makes you discard 1 negative status token this combat: gain 1 Chronicle point'
                        ]
                    },
                    {
                        effects: [
                            'Gain 1 positive attack token and 1 negative defense token',
                            'If a game effect makes you discard 1 status token (positive or negative) this combat: gain 2 Chronicle points'
                        ]
                    }
                ],
                [[Water], [Earth], [Earth, Water]]
            )
        ]
    },
    [CharacterName.Mell]: {
        feats: [
            feat(
                'Diplomatic',
                'Skill',
                [[Earth], [Wind]],
                [
                    { effects: diplomatic('1 Dark rune discarded by you and by 1 other hero') },
                    { effects: diplomatic('1 Dark rune discarded by each hero') },
                    { effects: diplomatic('Up to 2 Dark runes discarded by each hero') }
                ],
                [[Earth], [Wind], [Earth, Wind]]
            ),
            feat(
                'Intimidation',
                'Block',
                [[Earth], [Water]],
                [
                    { block: 2, effects: [LONE_DEFEAT] },
                    { block: 3, effects: [LONE_DEFEAT] },
                    { block: 4, effects: [LONE_DEFEAT] }
                ]
            ),
            feat(
                'Influence',
                'Skill',
                [
                    [Earth, Water],
                    [Earth, Water]
                ],
                [
                    { effects: influence('1 Chronicle point') },
                    { effects: influence('2 Chronicle points') },
                    { effects: influence('3 Chronicle points') }
                ]
            ),
            // The prefill of "Attack" adds the bonus for the Wind runes on the slots of the card.
            feat(
                'Gust Strike',
                'Attack',
                [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                [gustStrike(2, 1), gustStrike(3, 1), gustStrike(3, 2)],
                threeDual(Fire, Wind)
            )
        ]
    },
    [CharacterName.Mordhan]: {
        feats: [
            feat(
                'Command',
                'Skill',
                [[Earth], [Wind]],
                [
                    { effects: [command('1 Chronicle point')] },
                    { effects: [command('2 Chronicle points')] },
                    { effects: [command('3 Chronicle points')] }
                ],
                [[Earth], [Wind], [Earth, Wind]]
            ),
            feat(
                'Brave Song',
                'Skill',
                [[Wind], [Water, Wind]],
                [
                    { effects: [braveSong(1)] },
                    { effects: [braveSong(2)] },
                    { effects: [braveSong(3)] }
                ]
            ),
            feat(
                'Shuffle',
                'Skill',
                [
                    [Water, Wind],
                    [Water, Wind]
                ],
                [
                    { effects: [shuffle('Any 1 hero gains', 1)] },
                    { effects: [shuffle('Any 1 hero gains', 2)] },
                    { effects: [shuffle('Any 2 heroes each gain', 3)] }
                ],
                threeDual(Water, Wind)
            ),
            feat(
                'Bounce',
                'Block',
                [[Earth], [Earth, Water]],
                [
                    { block: 2, effects: [BOUNCE] },
                    { block: 3, effects: [BOUNCE] },
                    { block: 4, effects: [BOUNCE_TWO] }
                ]
            )
        ]
    },
    [CharacterName.Snorri]: {
        feats: [
            feat(
                'Manipulate',
                'Skill',
                [
                    [Earth, Water],
                    [Earth, Water]
                ],
                [
                    { effects: [DOUBLE_ATTACK_TOKENS] },
                    {
                        effects: [
                            DOUBLE_ATTACK_TOKENS,
                            '2 Chronicle points: gain 1 positive attack token'
                        ]
                    },
                    {
                        effects: [
                            DOUBLE_ATTACK_TOKENS,
                            '1 Chronicle point: gain 1 positive attack token'
                        ]
                    }
                ]
            ),
            feat(
                'Bloodlust',
                'Attack',
                [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                [
                    { damage: 3, effects: [secondAttack('1 Chronicle point')] },
                    { damage: 4, effects: [secondAttack('1 Chronicle point')] },
                    { damage: 5, effects: [secondAttack('2 Chronicle points')] }
                ],
                threeDual(Fire, Wind)
            ),
            feat(
                'Advantage',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: advantage('1 Chronicle point') },
                    { effects: advantage('2 Chronicle points') },
                    { effects: advantage('3 Chronicle points') }
                ]
            ),
            // The prefill of "Attack" fills the damage of 1 use and shows the cost of each extra
            // use: the players pay for it at the table, and each extra use is one more attack.
            feat(
                'Frenzy Strike',
                'Attack',
                [[Wind], [Fire, Wind]],
                [
                    { damage: 1, repeatCost: REPEAT_COST, effects: [PAID_REPEAT] },
                    { damage: 2, repeatCost: REPEAT_COST, effects: [PAID_REPEAT] },
                    { damage: 3, repeatCost: REPEAT_COST, effects: [PAID_REPEAT] }
                ],
                [[Wind], [Fire, Wind], [Fire, Wind]]
            )
        ]
    },
    [CharacterName.Tolgjar]: {
        feats: [
            feat(
                'Offense',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: [foretellPerFeat(0)] },
                    { effects: [foretellPerFeat(1)] },
                    { effects: [foretellPerFeat(2)] }
                ]
            ),
            feat(
                'Hysterical Attack',
                'Attack',
                [[Fire], [Fire, Wind]],
                [
                    { damage: 3, effects: [IGNORE_DEFENSE] },
                    { damage: 4, effects: [IGNORE_DEFENSE] },
                    { damage: 6, effects: [IGNORE_DEFENSE] }
                ],
                [[Fire], [Fire, Wind], [Fire, Wind]]
            ),
            feat(
                'Outrage',
                'Skill',
                [[Water], [Water, Wind]],
                [
                    { effects: [perActiveAttack('gain 1 Chronicle point')] },
                    {
                        effects: ['Gain 1 Chronicle point', perActiveAttack('+1 Chronicle point')]
                    },
                    // Misprint: the Legendary card prints the gain with no unit icon. Levels I
                    // and II give Chronicle points, and so does this card for the owner
                    // (2026-12-14).
                    { effects: [perActiveAttack('gain 2 Chronicle points')] }
                ],
                [[Water], [Water, Wind], [Water, Wind]]
            ),
            feat(
                'Vitner Punch',
                'Attack',
                [
                    [Earth, Fire],
                    [Earth, Fire]
                ],
                [
                    { damage: 3, effects: [punchBonus(3)] },
                    { damage: 4, effects: [punchBonus(4)] },
                    { damage: 5, effects: [punchBonus(5)] }
                ]
            )
        ]
    },
    [CharacterName.Volgr]: {
        feats: [
            feat(
                'Shield Bash',
                'Attack',
                [
                    [Fire, Water],
                    [Fire, Water]
                ],
                [
                    {
                        effects: [
                            'Damage = the amount blocked by 1 feat card',
                            '2 Chronicle points: double the damage'
                        ]
                    },
                    {
                        effects: [
                            'Damage = the amount blocked by 1 feat card',
                            '2 Chronicle points: use again'
                        ]
                    },
                    {
                        effects: [
                            'Damage = the amount blocked by all feat cards',
                            '2 Chronicle points: use again'
                        ]
                    }
                ]
            ),
            feat(
                'Sacrifice',
                'Attack',
                [[Water], [Earth, Water]],
                [
                    { damage: 2, per: 'health lost', max: 3 },
                    { damage: 3, per: 'health lost', max: 3 },
                    {
                        damage: 3,
                        per: 'health lost',
                        max: 5,
                        effects: ['Gain 1 health per enemy defeated by it']
                    }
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
                [
                    {
                        effects: [
                            '1 Block: +2 block',
                            '2 Chronicle points: gain 1 positive defense token'
                        ]
                    },
                    {
                        effects: [
                            '1 Block: +3 block',
                            'Gain 1 Chronicle point',
                            '2 Chronicle points: gain 1 positive defense token'
                        ]
                    },
                    {
                        effects: [
                            'Each Block: +4 block',
                            'Gain 1 Chronicle point',
                            '2 Chronicle points: gain 1 positive defense token'
                        ]
                    }
                ]
            )
        ]
    },
    [CharacterName.Waldkarl]: {
        feats: [
            feat(
                'Double Hit',
                'Skill',
                [[Wind], [Water, Wind]],
                [
                    { effects: [DOUBLE_HIT] },
                    { effects: [DOUBLE_HIT, nextAttack(1)] },
                    { effects: [DOUBLE_HIT, nextAttack(2)] }
                ]
            ),
            feat(
                'Blood Thirst',
                'Skill',
                [
                    [Fire, Water],
                    [Fire, Water]
                ],
                [
                    { effects: bloodThirst('1 Chronicle point', '1 positive attack token') },
                    { effects: bloodThirst('2 Chronicle points', '1 positive attack token') },
                    { effects: bloodThirst('2 Chronicle points', '2 positive attack tokens') }
                ]
            ),
            // Misprint: the Level II card of Swirl Strike is titled "Swirl Strike I" on the owner's
            // copy, but its values sit between Level I and Legendary. The catalog names it
            // "Swirl Strike II" (batch 25 on #89). The prefill of "Attack" fills the base damage:
            // the players deal the paid damage to the other enemies.
            feat(
                'Swirl Strike',
                'Attack',
                [[Fire], [Fire, Wind]],
                [
                    { damage: 2, effects: [swirl(1)] },
                    { damage: 3, effects: [swirl(2)] },
                    { damage: 4, effects: [swirl(3)] }
                ],
                [[Fire], [Fire, Wind], [Fire, Wind]]
            ),
            // The first slot of the Legendary card is Earth, where Levels I and II have Water.
            feat(
                'Multi Block',
                'Block',
                [[Water], [Earth, Water]],
                [
                    { block: 1, effects: [multiBlock(6)] },
                    { block: 2, effects: [multiBlock(6)] },
                    { block: 3, effects: [multiBlock(7)] }
                ],
                [[Earth], [Earth, Water], [Earth, Water]]
            )
        ]
    },
    [CharacterName.Yrvvi]: {
        feats: [
            // Misprints: the Level II card of Rotting Gains is titled "Rotting Gains I" on the
            // owner's copy, and its Legendary card "Rotting Gains II". The values and the slots
            // settle the levels (3 and 4 Chronicle points, 3 slots on the Legendary card), so the
            // catalog names them "Rotting Gains II" and "Legendary Rotting Gains" (#164).
            feat(
                'Rotting Gains',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: rottingGains(2) },
                    { effects: rottingGains(3) },
                    { effects: rottingGains(4) }
                ],
                [[Water], [Earth, Water], [Earth, Water]]
            ),
            feat(
                'Cleanse',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: ['Discard 1 negative status token and 1 Rot token'] },
                    { effects: cleanseMore(1) },
                    { effects: cleanseMore(2) }
                ]
            ),
            // The prefill of "Attack" fills the base damage: the players add the paid bonus.
            feat(
                'Corruptive Strike',
                'Attack',
                [[Fire], [Earth, Fire]],
                [
                    { damage: 3, effects: [corruptivePaid(3)] },
                    { damage: 3, effects: [corruptivePaid(4)] },
                    { damage: 4, effects: [corruptivePaid(5)] }
                ],
                [[Fire], [Earth, Fire], [Earth, Fire]]
            ),
            feat(
                'Wipe Strike',
                'Attack',
                [
                    [Fire, Wind],
                    [Fire, Wind]
                ],
                [
                    { damage: 3, effects: [WIPE_PAID] },
                    { damage: 4, effects: [WIPE_PAID] },
                    { damage: 5, effects: [WIPE_PAID] }
                ]
            )
        ]
    },
    [CharacterName.Valvoja]: {
        feats: [
            feat(
                'Nature Charge',
                'Skill',
                [[Earth], [Earth, Water]],
                [
                    { effects: ['Gain 1 Chronicle point', earthBonus(3, 1)] },
                    { effects: ['Gain 2 Chronicle points', earthBonus(3, 1)] },
                    { effects: ['Gain 4 Chronicle points', earthBonus(4, 2)] }
                ],
                [[Earth], [Earth, Water], [Earth, Water]]
            ),
            feat(
                'Mire',
                'Block',
                [
                    [Earth, Wind],
                    [Earth, Wind]
                ],
                [
                    { block: 2, effects: [mireForetell(1)] },
                    { block: 3, effects: [mireForetell(1)] },
                    { block: 3, effects: [mireForetell(2)] }
                ]
            ),
            feat(
                'Foresee',
                'Skill',
                [[Water], [Earth, Water]],
                [
                    { effects: ['Instant', foresee(3, '1')] },
                    { effects: ['Instant', foresee(4, '1')] },
                    { effects: ['Instant', foresee(4, 'any of them')] }
                ]
            ),
            // The prefill of "Attack" fills the base damage: the players apply the health loss.
            feat(
                'Mold Strike',
                'Attack',
                [
                    [Earth, Wind],
                    [Earth, Water]
                ],
                [
                    { damage: 4, effects: [NO_EARTH_LOSS] },
                    { damage: 5, effects: [NO_EARTH_LOSS] },
                    { damage: 6, effects: [NO_EARTH_LOSS] }
                ],
                [
                    [Earth, Wind],
                    [Earth, Water],
                    [Earth, Fire]
                ]
            )
        ]
    }
}
