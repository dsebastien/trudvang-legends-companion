import type { RuneSlot } from '../data/feats'
import { RuneType } from '../enums'
import type { FeatCardId, HeroPlanning, PlacedRune, SlotRef } from '../types'
import { drawChance } from './odds'

/** True when a rune fits a slot: a Wild rune fits any slot, a Dark rune none (R p.19). */
export const fitsSlot = (rune: RuneType, slot: RuneSlot): boolean =>
    rune === RuneType.Wild || (rune !== RuneType.Dark && slot.includes(rune))

/**
 * The largest number of runes that fit the slots at once, each slot taking 1 rune (a bipartite
 * matching). A count per type is not enough: a dual slot must take the rune that no other slot
 * takes.
 */
export const largestMatching = (runes: readonly RuneType[], slots: readonly RuneSlot[]): number => {
    // The rune index that holds each slot, or -1.
    const holder = slots.map(() => -1)
    const tryRune = (rune: number, seen: boolean[]): boolean => {
        const type = runes[rune]
        if (type === undefined) return false
        for (let slot = 0; slot < slots.length; slot++) {
            const accepts = slots[slot]
            if (seen[slot] || !accepts || !fitsSlot(type, accepts)) continue
            seen[slot] = true
            const current = holder[slot] ?? -1
            if (current === -1 || tryRune(current, seen)) {
                holder[slot] = rune
                return true
            }
        }
        return false
    }
    let matched = 0
    for (let rune = 0; rune < runes.length; rune++)
        if (
            tryRune(
                rune,
                slots.map(() => false)
            )
        )
            matched++
    return matched
}

/**
 * The chance that the next draw of `draws` runes (without replacement) can fill every empty slot
 * of one feat. Null when the feat has more empty slots than the runes of one draw: it needs more
 * draws.
 */
export const fillChance = (
    inBag: readonly RuneType[],
    empty: readonly RuneSlot[],
    draws: number
): number | null => {
    if (empty.length > draws) return null
    if (empty.length === 0) return 1
    if (inBag.length < empty.length) return 0
    return drawChance(inBag, draws, (drawn) => largestMatching(drawn, empty) === empty.length)
}

/**
 * The chance that the next draw puts at least `freeMiss` runes on the Miss track: the runes that
 * the best placement on the free slots still cannot place. A Dark rune fits no slot.
 */
export const missChance = (
    inBag: readonly RuneType[],
    free: readonly RuneSlot[],
    draws: number,
    freeMiss: number
): number =>
    freeMiss <= 0
        ? 0
        : drawChance(
              inBag,
              draws,
              (drawn) => drawn.length - largestMatching(drawn, free) >= freeMiss
          )

/**
 * A feat card in the hand of a hero, with its rune slots from the feat catalog. Null slots: the
 * card has no slot data (a typed name the catalog does not know, an upgraded card).
 */
export type HandFeat = {
    id: FeatCardId
    slots: readonly RuneSlot[] | null
}

/**
 * How the app places the runes of a hand: 'none' when no card has slot data (today's flow, the
 * player says "on a feat" or "Miss"), 'known' when every card has slot data, 'mixed' otherwise.
 */
export type HandKind = 'none' | 'known' | 'mixed'

export const handKind = (feats: readonly HandFeat[]): HandKind => {
    const known = feats.filter((feat) => feat.slots !== null).length
    return known === 0 ? 'none' : known === feats.length ? 'known' : 'mixed'
}

export const sameSlot = (a: SlotRef, b: SlotRef): boolean => a.card === b.card && a.slot === b.slot

/** The runes a slot of a card in hand takes. Undefined when the hand has no such slot. */
export const slotAt = (feats: readonly HandFeat[], ref: SlotRef): RuneSlot | undefined =>
    feats.find((feat) => feat.id === ref.card)?.slots?.[ref.slot]

/** The rune on a slot, or undefined when the slot is free. */
export const runeOn = (planning: HeroPlanning, ref: SlotRef): PlacedRune | undefined =>
    planning.onFeats.find((rune) => rune.on !== undefined && sameSlot(rune.on, ref))

/** A free rune slot of a card in hand, with the runes it takes. */
export type FreeSlot = SlotRef & { accepts: RuneSlot }

/** The free slots of the cards in hand that have slot data, card by card, slot by slot. */
export const freeSlots = (planning: HeroPlanning, feats: readonly HandFeat[]): FreeSlot[] =>
    feats.flatMap((feat) =>
        (feat.slots ?? []).flatMap((accepts, slot): FreeSlot[] =>
            runeOn(planning, { card: feat.id, slot }) ? [] : [{ card: feat.id, slot, accepts }]
        )
    )

/** The empty slots of one card in hand. None for a card with no slot data. */
export const emptySlots = (planning: HeroPlanning, feat: HandFeat): RuneSlot[] =>
    freeSlots(planning, [feat]).map((slot) => slot.accepts)

/** A feat is active when every slot holds a rune (R p.19). Never for a card with no slot data. */
export const isActive = (planning: HeroPlanning, feat: HandFeat): boolean =>
    feat.slots !== null && feat.slots.length > 0 && emptySlots(planning, feat).length === 0

/**
 * The runes of a group that a best placement can put on the free slots, in the order of the
 * draw: a rune is kept when it still fits once the earlier kept runes have their slots. So the
 * runes left out do not depend on the order of the taps, and an earlier rune wins a slot that 2
 * runes want. The others fit no free slot. Gives the index of each kept rune.
 */
export const placeableRunes = (group: readonly RuneType[], free: readonly RuneSlot[]): number[] => {
    const kept: number[] = []
    const types: RuneType[] = []
    group.forEach((type, index) => {
        if (largestMatching([...types, type], free) <= types.length) return
        kept.push(index)
        types.push(type)
    })
    return kept
}
