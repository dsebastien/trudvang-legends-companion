import type {
    CampaignCharacter,
    MissZone,
    StatusAspect,
    StatusMoves,
    StatusSide,
    StatusToken,
    StatusTotals
} from '../types'
import {
    changeChroniclePoints,
    changeHealth,
    healthOf,
    type HeroTracks,
    type MaxHealthCatalog
} from './health'
import { HERO_MAX_HEALTH } from '../data/health'

export type { StatusAspect, StatusMoves, StatusSide, StatusToken, StatusTotals }

/** The number of slots of the status track of the hero dashboard (R p.20). */
export const STATUS_SLOTS = 3

/** Every aspect a status changes, in the order of the rulebook (R p.20). */
export const STATUS_ASPECTS: StatusAspect[] = ['health', 'chronicle', 'attack', 'defense']

export const STATUS_SIDES: StatusSide[] = ['positive', 'negative']

/**
 * The largest sum of one aspect at a trigger: the permanent Lose 2 health and a Lose 1 health
 * token in each slot.
 */
export const STATUS_TOTAL_LIMIT = 2 + STATUS_SLOTS

/** A status that triggers: what it changes and by how much, and whether it is a permanent one. */
export type TriggeredStatus = { aspect: StatusAspect; amount: number; permanent: boolean }

/**
 * The 2 permanent statuses of every hero dashboard: "Gain 1 Chronicle point" and "Lose 2 health".
 * Nothing replaces or removes them (R p.20).
 */
export const PERMANENT_STATUSES: Record<StatusSide, TriggeredStatus> = {
    positive: { aspect: 'chronicle', amount: 1, permanent: true },
    negative: { aspect: 'health', amount: -2, permanent: true }
}

/** True for one of the 8 sides of the status tokens: a known aspect on a known side. */
export const isStatusToken = (value: unknown): value is StatusToken => {
    if (typeof value !== 'object' || value === null) return false
    const { aspect, side } = value as Record<string, unknown>
    return (
        (STATUS_ASPECTS as unknown[]).includes(aspect) && (STATUS_SIDES as unknown[]).includes(side)
    )
}

/** Every status token changes its aspect by 1: a gain on its positive side, a loss on the other. */
export const tokenAmount = (token: StatusToken): number => (token.side === 'positive' ? 1 : -1)

/** The token that the next new token pushes out of the third slot, or null with a free slot. */
export const discardedBy = (track: StatusToken[]): StatusToken | null =>
    track[STATUS_SLOTS - 1] ?? null

/**
 * A new token goes in the leftmost slot and pushes the others 1 slot right. The token pushed out of
 * the third slot is discarded (R p.20).
 */
export const addStatus = (track: StatusToken[], token: StatusToken): StatusToken[] =>
    [token, ...track].slice(0, STATUS_SLOTS)

/** The track without the token of one slot. The same track when that slot is empty. */
export const removeStatus = (track: StatusToken[], index: number): StatusToken[] =>
    index >= 0 && index < track.length ? track.filter((_, slot) => slot !== index) : track

/** A hero with no status token left, as at the end of an adventure (R p.33). */
export const clearStatuses = <T extends Pick<CampaignCharacter, 'statuses'>>(hero: T): T =>
    hero.statuses.length === 0 ? hero : { ...hero, statuses: [] }

/**
 * The statuses that the zone of the Miss track triggers (R p.20, FAQ p.1): with 3 runes or fewer,
 * the permanent positive status, then each token on its positive side, from the left; with 4,
 * none; with 5, the permanent negative status, then each token on its negative side.
 */
export const isTriggered = (token: StatusToken, zone: MissZone): boolean =>
    zone !== 'neutral' && token.side === zone

export const triggeredStatuses = (track: StatusToken[], zone: MissZone): TriggeredStatus[] => {
    if (zone === 'neutral') return []
    return [
        PERMANENT_STATUSES[zone],
        ...track
            .filter((token) => isTriggered(token, zone))
            .map((token) => ({
                aspect: token.aspect,
                amount: tokenAmount(token),
                permanent: false
            }))
    ]
}

/** The sum of the statuses that trigger, for each aspect. */
export const statusTotals = (track: StatusToken[], zone: MissZone): StatusTotals => {
    const totals: StatusTotals = { health: 0, chronicle: 0, attack: 0, defense: 0 }
    for (const status of triggeredStatuses(track, zone)) totals[status.aspect] += status.amount
    return totals
}

/**
 * Moves the health and Chronicle point markers at once (FAQ p.1), 1 space at a time, within the
 * limits of the tracks (R p.12): no health while the max health is unknown or the hero is
 * defeated. Attack and defense change the feats of the combat, not the hero: the same hero for them.
 */
export const applyStatusTotals = <T extends HeroTracks>(
    hero: T,
    totals: StatusTotals,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): T => {
    let next = hero
    const step = (amount: number): 1 | -1 => (amount > 0 ? 1 : -1)
    for (let i = 0; i < Math.abs(totals.health); i++)
        next = changeHealth(next, step(totals.health), catalog)
    for (let i = 0; i < Math.abs(totals.chronicle); i++)
        next = changeChroniclePoints(next, step(totals.chronicle))
    return next
}

/**
 * What the statuses really moved: the change of each track from `before` to `after`. Health is
 * null when the max health is unknown: the app tracks no health then.
 */
export const statusMoves = (
    before: HeroTracks,
    after: HeroTracks,
    catalog: MaxHealthCatalog = HERO_MAX_HEALTH
): StatusMoves => {
    const from = healthOf(before, catalog)
    const to = healthOf(after, catalog)
    return {
        health: from === null || to === null ? null : to - from,
        chronicle: after.chroniclePoints - before.chroniclePoints
    }
}
