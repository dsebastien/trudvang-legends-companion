import type { StatusAspect, StatusMoves, StatusToken, StatusTotals } from '../types'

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

/** The line of a track: what moved, against the sum that triggered. */
const trackLine = (
    aspect: 'health' | 'chronicle',
    triggered: number,
    moved: number | null | undefined
): string | null => {
    if (triggered === 0) return null
    const sum = statusText({ aspect, amount: triggered })
    // A combat saved before the moves: the sum that triggered only.
    if (moved === undefined || moved === triggered) return sum
    if (moved === null) return `${sum} triggered: no health track, the max health is not set`
    if (moved === 0) return `${sum} triggered: no change on the track`
    const real = statusText({ aspect, amount: moved })
    return `${real} (${sum.toLowerCase()} triggered, stopped at the limit)`
}

/**
 * The lines of the status effects at the start of resolution: health and Chronicle points as the
 * markers really moved, against the sum that triggered when a limit stopped it, and attack and
 * defense as modifiers of the feats for the rest of the combat (FAQ p.1).
 */
export const statusEffectLines = (
    totals: StatusTotals,
    moved: StatusMoves | undefined
): string[] => {
    const lines = [
        trackLine('health', totals.health, moved?.health),
        trackLine('chronicle', totals.chronicle, moved?.chronicle)
    ].filter((line): line is string => line !== null)
    if (totals.attack !== 0)
        lines.push(`Each Attack deals ${signed(totals.attack)}, for the rest of the combat`)
    if (totals.defense !== 0)
        lines.push(`Each Block gets ${signed(totals.defense)} defense, for the rest of the combat`)
    return lines
}

/** True when the statuses moved a marker at the start of resolution. */
export const movedAnyTrack = (moved: StatusMoves | undefined): boolean =>
    moved !== undefined && ((moved.health ?? 0) !== 0 || moved.chronicle !== 0)

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/**
 * The attack and defense modifiers of the round, in one line, each with its source: the statuses
 * that the Miss track triggered at Start resolution (each token is worth 1, on one side only).
 * Null when nothing changes an Attack or a Block.
 */
export const modifiersLine = (totals: StatusTotals): string | null => {
    const parts: string[] = []
    if (totals.attack !== 0)
        parts.push(
            `Attack ${signed(totals.attack)} (${plural(Math.abs(totals.attack), 'status token')})`
        )
    if (totals.defense !== 0)
        parts.push(
            `Block ${signed(totals.defense)} (${plural(Math.abs(totals.defense), 'status token')})`
        )
    return parts.length > 0 ? parts.join(' · ') : null
}
