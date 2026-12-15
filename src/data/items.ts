import type { FeatValues } from './feats'

/**
 * The starting items of the core classes, the Demon Hunter, the Sentinel, the Warlord and the Warlock (R p.8, p.14): the
 * owner's item cards, photographed on 2026-12-13 and recorded on issue #30. The catalog holds the
 * name, the cost in Chronicle points, the Instant flag and the effects in numbers and keywords (as
 * the feat catalog), never the text of a card. Other items are typed by the players.
 */
export type ItemCard = {
    name: string
    /** The Chronicle points a use costs (R p.12). */
    cost: number
    /** An Instant item can be used in planning; the others wait for resolution (R p.25, p.27). */
    instant: boolean
    values: FeatValues
}

/** The starting item of each class, by class name. A class not in it has none known. */
export const STARTING_ITEMS: Partial<Record<string, ItemCard>> = {
    'Warrior': { name: "Warrior's Weapons", cost: 2, instant: false, values: { damage: 3 } },
    'Ranger': {
        name: "Ranger's Traps",
        cost: 2,
        instant: false,
        values: { effects: ['Defeat 1 enemy with 3 health or less'] }
    },
    'Bard': {
        name: "Bard's Instruments",
        cost: 2,
        instant: false,
        values: { fast: true, effects: ['1 Attack of any 1 hero deals +3 damage'] }
    },
    'Rogue': {
        name: "Rogue's Tools",
        cost: 2,
        instant: true,
        values: { effects: ['1 Attack becomes Fast'] }
    },
    'Dimwalker': {
        name: "Dimwalker's Texts",
        cost: 2,
        instant: false,
        values: { damage: 3, effects: ['1 Chronicle point if the target is a Draugr'] }
    },
    'Vitner Weaver': {
        name: "Vitner Weaver's Spells",
        cost: 2,
        instant: false,
        values: { damage: 1, times: 2 }
    },
    // The card has no cost line: the use is free.
    'Demon Hunter': {
        name: "Demon Hunter's Axe",
        cost: 0,
        instant: false,
        values: { effects: ['Lose 2 health', 'Gain 2 Chronicle points'] }
    },
    // The 2 Chronicle points are the cost of the use, as for a core item.
    'Sentinel': {
        name: "Sentinel's Spear",
        cost: 2,
        instant: false,
        values: { effects: ['Discard a feat'] }
    },
    // The 2 Chronicle points pay for the 2 damage, as the cost of the use of a core item.
    'Warlord': {
        name: "Warlord's Gear",
        cost: 2,
        instant: false,
        values: { effects: ['2 damage', 'Refresh or exhaust 1 guard: +2 damage'] }
    },
    // The 2 Chronicle points pay for the health. No time limit is named: read as this combat.
    'Warlock': {
        name: "Warlock's Staff",
        cost: 2,
        instant: false,
        values: { effects: ['Defeated an enemy this combat: gain 2 health'] }
    }
}
