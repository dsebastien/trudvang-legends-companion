import type { FeatValues } from '../data/feats'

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

/** The line of the numbers of a card: Fast, the damage, the block, the damage to the attacker. */
const numbersLine = (values: FeatValues): string | null => {
    const parts: string[] = []
    if (values.fast) parts.push('Fast')
    const damage = damageLine(values)
    if (damage) parts.push(damage)
    if (values.block !== undefined) parts.push(`Block ${values.block}`)
    if (values.thorns !== undefined) parts.push(`${values.thorns} damage to the attacker`)
    return parts.length > 0 ? parts.join(' · ') : null
}

/**
 * Every effect of a card, as short lines in order: first the numbers (Fast, damage, block, damage
 * to the attacker), then the other effect lines of the catalog. The numbers are left out when they
 * belong to one alternative of the effect lines (an Ultimate card). Empty when the card has
 * nothing to show.
 */
export const describeValues = (values: FeatValues | undefined): string[] => {
    if (!values) return []
    const lines: string[] = []
    const numbers = values.inChoice ? null : numbersLine(values)
    if (numbers) lines.push(numbers)
    if (values.effects) lines.push(...values.effects)
    return lines
}
