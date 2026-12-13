import type { FeatValues } from '../data/feats'

export const VARIES_TEXT = 'Varies, see the card'

/**
 * The values of a card in words: Fast, the damage, the block, the damage to the attacker, and
 * "Varies, see the card" when the rest depends on a choice or a condition. Null when the card
 * has no number to show.
 */
export const describeValues = (values: FeatValues | undefined): string | null => {
    if (!values) return null
    const parts: string[] = []
    if (values.fast) parts.push('Fast')
    if (values.damage !== undefined) {
        const per = values.per ? ` per ${values.per}` : ''
        const times = values.times ? `, ${values.times} times` : ''
        parts.push(`${values.damage} damage${per}${times}`)
    }
    if (values.block !== undefined) parts.push(`Block ${values.block}`)
    if (values.thorns !== undefined) parts.push(`${values.thorns} damage to the attacker`)
    if (values.varies) parts.push(VARIES_TEXT)
    return parts.length > 0 ? parts.join(' · ') : null
}
