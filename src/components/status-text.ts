import type { StatusAspect, StatusToken, StatusTotals } from '../types'

/** A status as the rulebook words it: what it changes and by how much (R p.20). */
type StatusAmount = { aspect: StatusAspect; amount: number }

const signed = (amount: number) => (amount > 0 ? `+${amount}` : `−${Math.abs(amount)}`)

/**
 * The words of a status token or of a sum of statuses: "Gain 1 health", "Lose 2 Chronicle points",
 * "Deal +1 attack", "Lose 1 defense".
 */
export const statusText = (status: StatusToken | StatusAmount): string => {
    const amount = 'amount' in status ? status.amount : status.side === 'positive' ? 1 : -1
    const size = Math.abs(amount)
    const verb = amount > 0 ? 'Gain' : 'Lose'
    switch (status.aspect) {
        case 'health':
            return `${verb} ${size} health`
        case 'chronicle':
            return `${verb} ${size} Chronicle point${size === 1 ? '' : 's'}`
        case 'attack':
            return `Deal ${signed(amount)} attack`
        case 'defense':
            return `${verb} ${size} defense`
    }
}

/**
 * The lines of the status effects at the start of resolution: health and Chronicle points as the
 * markers moved, attack and defense as modifiers of the feats for the rest of the combat (FAQ p.1).
 * A hero with no max health has no health track: the health line says so.
 */
export const statusEffectLines = (totals: StatusTotals, healthTracked: boolean): string[] => {
    const lines: string[] = []
    if (totals.health !== 0)
        lines.push(
            statusText({ aspect: 'health', amount: totals.health }) +
                (healthTracked ? '' : ' (not tracked: no max health)')
        )
    if (totals.chronicle !== 0)
        lines.push(statusText({ aspect: 'chronicle', amount: totals.chronicle }))
    if (totals.attack !== 0)
        lines.push(`Each Attack deals ${signed(totals.attack)}, for the rest of the combat`)
    if (totals.defense !== 0)
        lines.push(`Each Block gets ${signed(totals.defense)} defense, for the rest of the combat`)
    return lines
}
