import type { FeatCardId, HeroPlanning, StatusTotals } from '../types'
import type { FeatCardView } from './feat-deck'
import { damageLine } from './feat-values'
import { isActive } from './rune-slots'

/** The attack total that an active Attack card of the hand fills in "Attack" on an enemy. */
export type AttackPrefill = {
    id: FeatCardId
    /** The name of the card at its level in the hand: "Quick Shot II". */
    name: string
    /** The damage of the card with its unit: "4 damage", "3 damage per health lost, up to 3". */
    damageText: string
    /** The number of the card: the base number when the damage counts or repeats. */
    damage: number
    /** True when the damage counts something or repeats: the players adjust the total. */
    adjust: boolean
    /** The damage plus the attack statuses, at least 0. */
    total: number
}

/** What "Attack" offers: the attack statuses in each total, and the cards. */
export type AttackPrefills = {
    /** The attack statuses that triggered at "Start resolution": 0 before it. */
    statuses: number
    cards: AttackPrefill[]
}

/**
 * The active Attack cards of the hand (every slot filled, R p.19) that have a damage in the feat
 * catalog, at the level each card has in the hand, with the attack statuses that triggered at
 * "Start resolution" (R p.20): each Attack of the hero gets them. `statuses` is undefined before
 * resolution, or in a combat saved before status tokens. A card with no catalog data offers none.
 */
export const attackPrefills = (
    planning: HeroPlanning,
    hand: readonly FeatCardView[],
    statuses: StatusTotals | undefined
): AttackPrefills => {
    const attack = statuses?.attack ?? 0
    const cards = hand.flatMap((view): AttackPrefill[] => {
        const card = view.card
        if (card?.type !== 'Attack') return []
        const values = card.values
        const damage = values?.damage
        const damageText = damageLine(values)
        if (damage === undefined || damageText === null) return []
        if (!isActive(planning, { id: view.id, slots: card.slots })) return []
        return [
            {
                id: view.id,
                name: card.name,
                damageText,
                damage,
                adjust: values?.per !== undefined || values?.times !== undefined,
                total: Math.max(0, damage + attack)
            }
        ]
    })
    return { statuses: attack, cards }
}
