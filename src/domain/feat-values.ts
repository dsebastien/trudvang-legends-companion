import type { FeatCard, FeatType, FeatValues } from '../data/feats'

/**
 * The damage of a card with its unit, its cap and its repeat: "4 damage", "3 damage per health
 * lost, up to 3", "2 damage, 3 times". Null for a card with no damage.
 */
export const damageLine = (values: FeatValues | undefined): string | null => {
    if (values?.damage === undefined) return null
    const per = values.per ? ` per ${values.per}` : ''
    const max = values.max !== undefined ? `, up to ${values.max}` : ''
    const times = values.times ? `, ${values.times} times` : ''
    return `${values.damage} damage${per}${max}${times}`
}

/** The types of a card: 1, or 2 when the card has a second type (Demonic Flare). */
export const cardTypes = (card: Pick<FeatCard, 'type' | 'alsoType'>): FeatType[] =>
    card.alsoType === undefined ? [card.type] : [card.type, card.alsoType]

/** The types of a card as shown: "Attack", or "Attack and Block" for a card with 2 types. */
export const typeLabel = (card: Pick<FeatCard, 'type' | 'alsoType'>): string =>
    cardTypes(card).join(' and ')

/**
 * The line of the numbers of a card: Fast, the damage, the block, the damage to the attacker. For a
 * card with 2 types, the damage and the block are alternatives: "2 damage or Block 2".
 */
const numbersLine = (values: FeatValues, either: boolean): string | null => {
    const parts: string[] = []
    if (values.fast) parts.push('Fast')
    const damage = damageLine(values)
    const block = values.block === undefined ? null : `Block ${values.block}`
    if (damage && block && either) parts.push(`${damage} or ${block}`)
    else {
        if (damage) parts.push(damage)
        if (block) parts.push(block)
    }
    if (values.thorns !== undefined) parts.push(`${values.thorns} damage to the attacker`)
    return parts.length > 0 ? parts.join(' · ') : null
}

/**
 * Every effect of a card, as short lines in order: first the numbers (Fast, damage, block, damage
 * to the attacker), then the other effect lines of the catalog. The numbers are left out when they
 * belong to one alternative of the effect lines (an Ultimate card). Empty when the card has
 * nothing to show. `either` is true for a card with 2 types.
 */
export const describeValues = (values: FeatValues | undefined, either = false): string[] => {
    if (!values) return []
    const lines: string[] = []
    const numbers = values.inChoice ? null : numbersLine(values, either)
    if (numbers) lines.push(numbers)
    if (values.effects) lines.push(...values.effects)
    return lines
}

const DISCARD_BONUS = 'Discard bonus:'

/** The "Discard bonus:" effect lines of a card, in order. Empty for a card with none. */
export const discardBonusLines = (card: Pick<FeatCard, 'values'> | null): string[] =>
    (card?.values?.effects ?? []).filter((line) => line.startsWith(DISCARD_BONUS))
