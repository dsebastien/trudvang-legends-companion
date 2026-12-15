import { RuneType } from '../enums'
import type {
    BagState,
    Campaign,
    CampaignCharacter,
    Combat,
    FeatCardId,
    FeatMode,
    HeroPlanning,
    MissTrackEffect,
    MissZone,
    PartyTest,
    PlacedRune,
    Progress,
    SlotRef,
    StatusToken
} from '../types'
import { DRAW_SIZE, pickRunes, returnAll, takeOut, type Rng } from './bag'
import { voluntaryExhaust, type HeroCard } from './hero-card'
import { atLeastChance } from './odds'
import { statusTotals } from './statuses'
import {
    emptySlots,
    fillChance,
    fitsSlot,
    freeSlots,
    handKind,
    largestMatching,
    missChance,
    placeableRunes,
    sameSlot,
    slotAt,
    type HandFeat
} from './rune-slots'
import { changeXp } from './progress'

export const newPlanning = (
    characterId: string,
    featMode: FeatMode = 'pick',
    featCards: FeatCardId[] = []
): HeroPlanning => ({
    characterId,
    onFeats: [],
    toPlace: [],
    missTrack: [],
    groups: 0,
    leftovers: [],
    stopped: false,
    featMode,
    featCards,
    extraFeats: 0
})

/**
 * The runes on the table, as the live bag keeps them: the feats first, then the Miss track, then
 * the runes to place, then the runes of the discarded cards, which stay out of the bag until the
 * combat ends.
 */
const tableRunes = (planning: HeroPlanning): RuneType[] => [
    ...[...planning.onFeats, ...planning.missTrack, ...planning.toPlace].map((rune) => rune.type),
    ...(planning.discarded ?? []).flatMap((card) => card.runes)
]

/** Starts the planning of a hero: every rune on the table goes back in the bag first. */
export const startPlanning = (
    bag: BagState,
    characterId: string
): { bag: BagState; planning: HeroPlanning; returned: RuneType[] } => {
    const result = returnAll(bag)
    return { bag: result.bag, planning: newPlanning(characterId), returned: result.returned }
}

export const MISS_TRACK_SIZE = 5

export type { MissTrackEffect, MissZone }

/** The zone of the Miss track: 3 runes or fewer positive, 4 neutral, 5 negative. */
export const missZone = (count: number): MissZone =>
    count <= 3 ? 'positive' : count === 4 ? 'neutral' : 'negative'

export const missCount = (planning: HeroPlanning): number => planning.missTrack.length

/**
 * The end of a combat: the enemies are defeated and the region is free (R p.27), or the combat is
 * over with enemies left.
 */
export type CombatEnd = 'victory' | 'over'

/** The XP that each hero in the combat gains at each end (R p.27). */
export const COMBAT_END_XP: Record<CombatEnd, number> = { victory: 1, over: 0 }

/**
 * The effect of the Miss track at the start of resolution (R p.20): the zone gives the statuses
 * that trigger, the permanent one of the dashboard included. With a full track, the Miss effect of
 * an exhausted hero card also triggers.
 */
export const missTrackEffect = (planning: HeroPlanning, exhausted: boolean): MissTrackEffect => {
    const zone = missZone(missCount(planning))
    return { zone, heroCardMiss: exhausted && zone === 'negative' }
}

const isMissTrackFull = (planning: HeroPlanning): boolean => missCount(planning) >= MISS_TRACK_SIZE

/**
 * Planning ends when the hero stops or when the Miss track is full, once every rune of the last
 * group is placed.
 */
export const isPlanningOver = (planning: HeroPlanning): boolean =>
    planning.toPlace.length === 0 && (planning.stopped || isMissTrackFull(planning))

/** True while the hero may draw or stop: no rune waits to be placed, no stop, no full track. */
const isOpen = (planning: HeroPlanning): boolean =>
    planning.toPlace.length === 0 && !planning.stopped && !isMissTrackFull(planning)

export const canDrawGroup = (bag: BagState, planning: HeroPlanning): boolean =>
    isOpen(planning) && bag.inBag.length > 0

/** "Stop drawing". It waits until every rune of the last group is placed. */
export const stopPlanning = (planning: HeroPlanning): HeroPlanning =>
    planning.stopped || planning.toPlace.length > 0 ? planning : { ...planning, stopped: true }

/** The combat a hero is in, or undefined when the hero is in no combat. */
export const combatOf = (campaign: Campaign, characterId: string): Combat | undefined =>
    campaign.combats.find((combat) =>
        combat.heroes.some((planning) => planning.characterId === characterId)
    )

/**
 * True when a hero may start or join a new combat: the hero is in no combat, in no test and in no
 * party test.
 */
export const canJoinCombat = (campaign: Campaign, character: CampaignCharacter): boolean =>
    !combatOf(campaign, character.id) && !character.test && !partyTestOf(campaign, character.id)

/** The party test a hero takes part in, or undefined. */
export const partyTestOf = (campaign: Campaign, characterId: string): PartyTest | undefined =>
    campaign.partyTests.find((test) => test.heroes.includes(characterId))

/** The number of a new combat: the lowest number that no running combat holds, from 1. */
export const nextCombatNumber = (combats: Combat[]): number => {
    let number = 1
    while (combats.some((combat) => combat.number === number)) number++
    return number
}

/** The planning of a hero in a combat of the campaign, or undefined when the hero is in none. */
export const planningOf = (campaign: Campaign, characterId: string): HeroPlanning | undefined =>
    combatOf(campaign, characterId)?.heroes.find((planning) => planning.characterId === characterId)

/** The heroes of a combat who still plan: they have not stopped and their Miss track is not full. */
export const stillPlanning = (combat: Combat): string[] =>
    combat.heroes
        .filter((planning) => !isPlanningOver(planning))
        .map((planning) => planning.characterId)

/**
 * True when the players may start resolution: every hero in the combat has stopped or has a full
 * Miss track (R p.25), and resolution has not started yet.
 */
export const canStartResolution = (combat: Combat): boolean =>
    !combat.resolution && combat.heroes.length > 0 && stillPlanning(combat).length === 0

/**
 * "Start resolution": the effect of each hero's Miss track is kept from then on, so a later
 * exhaust or refresh does not change it. It keeps the sum of the statuses that trigger too, from
 * the status tokens of each hero (R p.20): a token added later counts in the next combat. The same
 * combat when resolution cannot start.
 */
export const startResolution = (
    combat: Combat,
    isExhausted: (characterId: string) => boolean,
    statusesOf: (characterId: string) => StatusToken[] = () => []
): Combat => {
    if (!canStartResolution(combat)) return combat
    return {
        ...combat,
        resolution: combat.heroes.map((planning) => {
            const effect = missTrackEffect(planning, isExhausted(planning.characterId))
            return {
                characterId: planning.characterId,
                ...effect,
                statuses: statusTotals(statusesOf(planning.characterId), effect.zone)
            }
        })
    }
}

/** The effect of a hero's Miss track kept at the start of resolution, or undefined before it. */
export const resolutionOf = (combat: Combat, characterId: string): MissTrackEffect | undefined => {
    const effect = combat.resolution?.find((item) => item.characterId === characterId)
    if (!effect) return undefined
    const { zone, heroCardMiss, statuses, moved } = effect
    return {
        zone,
        heroCardMiss,
        ...(statuses ? { statuses } : {}),
        ...(moved ? { moved } : {})
    }
}

/**
 * Where a hero stands in a combat: still planning, done and waiting for the others, every hero
 * done and resolution ready to start, or resolution started.
 */
export type CombatPhase = 'planning' | 'waiting' | 'ready' | 'resolution'

export const combatPhase = (combat: Combat, characterId: string): CombatPhase => {
    if (combat.resolution) return 'resolution'
    const planning = combat.heroes.find((item) => item.characterId === characterId)
    if (!planning || !isPlanningOver(planning)) return 'planning'
    return canStartResolution(combat) ? 'ready' : 'waiting'
}

/** What a hero's combat panel shows about the combat the hero is in. */
export type CombatParty = {
    campaignId: string
    combatId: string
    /** The hero the panel shows. */
    characterId: string
    /** The number of the combat, kept while it runs. */
    number: number
    /** The heroes in the combat, in the order of the combat: their ids and names. */
    members: { id: string; name: string }[]
    /** The names of the heroes of the combat who still plan. */
    stillPlanning: string[]
    phase: CombatPhase
    /** The effect of the hero's Miss track, kept at the start of resolution. Undefined before. */
    resolution: MissTrackEffect | undefined
}

/** The combat of a hero as the combat panel shows it, or undefined when the hero is in none. */
export const combatParty = (campaign: Campaign, characterId: string): CombatParty | undefined => {
    const combat = combatOf(campaign, characterId)
    if (!combat) return undefined
    const nameOf = (id: string) =>
        campaign.characters.find((character) => character.id === id)?.name ?? ''
    return {
        campaignId: campaign.id,
        combatId: combat.id,
        characterId,
        number: combat.number,
        members: combat.heroes.map(({ characterId: id }) => ({ id, name: nameOf(id) })),
        stillPlanning: stillPlanning(combat).map(nameOf),
        phase: combatPhase(combat, characterId),
        resolution: resolutionOf(combat, characterId)
    }
}

const isLastGroup = (planning: HeroPlanning, rune: PlacedRune): boolean =>
    planning.groups > 0 && rune.group === planning.groups

/**
 * A rune that goes "on a feat" with no slot. With a feat card in hand, it sits on a card and stays
 * there (R p.19). With no card in hand, it is on no card yet: it may take a free slot later.
 */
const onFeat = (rune: PlacedRune, feats: readonly HandFeat[]): PlacedRune => {
    const { on: _on, stays: _stays, ...bare } = rune
    return feats.length > 0 ? { ...bare, stays: true } : bare
}

/**
 * The runes of the last group drawn that are still on the table (on the feats, on the Miss track
 * or waiting to be placed). An exhaust returns them to the bag.
 */
export const lastGroupOnTable = (planning: HeroPlanning): RuneType[] =>
    [...planning.onFeats, ...planning.missTrack, ...planning.toPlace]
        .filter((rune) => isLastGroup(planning, rune))
        .map((rune) => rune.type)

/** The whole last group drawn: the runes still on the table, then those already back in the bag. */
export const lastGroup = (planning: HeroPlanning): RuneType[] =>
    planning.groups === 0 ? [] : [...lastGroupOnTable(planning), ...planning.leftovers]

/**
 * True when the hero can exhaust the hero card in planning: the card is ready and runes of the
 * last group are still on the table. A stop does not prevent it: the rules set no time limit.
 */
export const canExhaustInPlanning = (planning: HeroPlanning, exhausted: boolean): boolean =>
    !exhausted && lastGroupOnTable(planning).length > 0

/**
 * "Exhaust hero card" in planning: the card flips and the last group drawn returns to the bag,
 * the runes on the Miss track included (R p.19). The runes of that group that already went back
 * to the bag stay there. Planning opens again, after a stop or a full Miss track too: the hero
 * may draw again or stop again. The group number is kept, so a second exhaust never returns an
 * older group.
 */
export const exhaustInPlanning = <T extends HeroCard & { bag: BagState }>(
    hero: T,
    planning: HeroPlanning
): { hero: T; planning: HeroPlanning; returned: RuneType[] } | null => {
    // An exhausted card, or no rune of the last group on the table: no exhaust.
    const result = voluntaryExhaust(hero, lastGroupOnTable(planning))
    if (!result) return null
    const older = (rune: PlacedRune) => !isLastGroup(planning, rune)
    const next: HeroPlanning = {
        ...planning,
        onFeats: planning.onFeats.filter(older),
        missTrack: planning.missTrack.filter(older),
        toPlace: [],
        leftovers: [],
        stopped: false
    }
    return {
        hero: { ...result.hero, bag: { ...result.hero.bag, drawn: tableRunes(next) } },
        planning: next,
        returned: result.returned
    }
}

/**
 * Places a group of runes drawn from the bag (3, or more when Hexes add runes), with the feat cards
 * in hand:
 * - A Dark rune goes to the Miss track by itself (R p.19).
 * - A rune that fits a free slot of a card with slot data waits for the player to place it
 *   (R p.25). When several runes want the last slots, the earlier runes of the draw win them.
 * - With slot data on every card, a rune that fits no free slot goes to the Miss track by itself.
 * - With a card with no slot data, or no card, such a rune goes "on a feat": the player may move
 *   it to the Miss track with a tap. With a card in hand, it sits on that card (see onFeat).
 * A rune for the Miss track that finds it full fits nowhere: it goes back to the bag (R p.25,
 * note).
 */
export const placeGroup = (
    bag: BagState,
    planning: HeroPlanning,
    group: RuneType[],
    feats: readonly HandFeat[] = [],
    size: number = DRAW_SIZE
): { bag: BagState; planning: HeroPlanning } => {
    const inBag = takeOut(bag.inBag, group)
    if (!isOpen(planning) || group.length === 0 || group.length > size || !inBag)
        return { bag, planning }
    const number = planning.groups + 1
    const kind = handKind(feats)
    const placeable = new Set(
        kind === 'none'
            ? []
            : placeableRunes(
                  group,
                  freeSlots(planning, feats).map((slot) => slot.accepts)
              )
    )
    const onFeats = [...planning.onFeats]
    const toPlace: PlacedRune[] = []
    const missTrack = [...planning.missTrack]
    const leftovers: RuneType[] = []
    group.forEach((type, index) => {
        const placed: PlacedRune = { type, group: number }
        if (placeable.has(index)) toPlace.push(placed)
        else if (type !== RuneType.Dark && kind !== 'known') onFeats.push(onFeat(placed, feats))
        else if (missTrack.length < MISS_TRACK_SIZE) missTrack.push(placed)
        else leftovers.push(type)
    })
    const next: HeroPlanning = {
        ...planning,
        onFeats,
        toPlace,
        missTrack,
        groups: number,
        leftovers
    }
    return {
        bag: { inBag: [...inBag, ...leftovers], drawn: tableRunes(next), mode: 'draw' },
        planning: next
    }
}

/**
 * Draws the next group of runes (or what is left in the bag) and places them: 3, or `size` when
 * Hexes add runes (WM p.5).
 */
export const drawGroup = (
    bag: BagState,
    planning: HeroPlanning,
    rng: Rng = Math.random,
    feats: readonly HandFeat[] = [],
    size: number = DRAW_SIZE
): { bag: BagState; planning: HeroPlanning; drawn: RuneType[] } => {
    if (!canDrawGroup(bag, planning)) return { bag, planning, drawn: [] }
    const { picked } = pickRunes(bag.inBag, size, rng)
    return { ...placeGroup(bag, planning, picked, feats, size), drawn: picked }
}

export type RunePlace = 'feats' | 'miss'

/**
 * Moves one rune between the feats and the Miss track, with a tap. A Dark rune fits no feat, so it
 * stays on the Miss track. A rune on a rune slot stays on the slots (see placeRune). A rune on the
 * Miss track goes back "on a feat" only when a card in hand has no slot data, or no card is known:
 * with slot data on every card, it fits no free slot. With a card in hand, it sits on that card
 * (see onFeat). Only while planning goes on: Undo takes a wrong tap back.
 */
export const moveRune = (
    bag: BagState,
    planning: HeroPlanning,
    from: RunePlace,
    index: number,
    feats: readonly HandFeat[] = []
): { bag: BagState; planning: HeroPlanning } => {
    if (isPlanningOver(planning)) return { bag, planning }
    const source = from === 'feats' ? planning.onFeats : planning.missTrack
    const rune = source[index]
    if (!rune || rune.type === RuneType.Dark || rune.on) return { bag, planning }
    if (from === 'miss' && handKind(feats) === 'known') return { bag, planning }
    const rest = source.filter((_, i) => i !== index)
    // On the Miss track, a rune is on no card.
    const { stays: _stays, ...toMiss } = rune
    const next: HeroPlanning =
        from === 'feats'
            ? { ...planning, onFeats: rest, missTrack: [...planning.missTrack, toMiss] }
            : { ...planning, onFeats: [...planning.onFeats, onFeat(rune, feats)], missTrack: rest }
    return { bag: { ...bag, drawn: tableRunes(next) }, planning: next }
}

/** A rune to place or to move: a rune waiting to be placed, or a rune on the feats. */
export type RuneSource = { from: 'toPlace' | 'feats'; index: number }

/** Where a rune may go with a tap: free rune slots, and "on a feat" with no known slot. */
export type PlaceTargets = { slots: SlotRef[]; onFeat: boolean }

const NO_TARGET: PlaceTargets = { slots: [], onFeat: false }

/**
 * The rune of a source that may move to a slot: a rune to place, a rune of the last group on a
 * slot of a card in hand with slot data, or a rune "on a feat" with no slot that went there with
 * no card in hand, of any group, while planning goes on. That rune was on no card, so R p.19 does
 * not keep it there. A rune that went "on a feat" with a card in hand sits on that card: it stays.
 * So does a rune on a slot of a card that lost its slot data (a level up, a typed name).
 */
export const movableRune = (
    planning: HeroPlanning,
    feats: readonly HandFeat[],
    source: RuneSource
): PlacedRune | undefined => {
    if (source.from === 'toPlace') return planning.toPlace[source.index]
    if (isPlanningOver(planning)) return undefined
    const rune = planning.onFeats[source.index]
    if (!rune) return undefined
    const movable = rune.on
        ? isLastGroup(planning, rune) && slotAt(feats, rune.on) !== undefined
        : !rune.stays
    return movable ? rune : undefined
}

/**
 * Where a tap may put a rune to place, or a rune of the last group on a slot of a card with slot
 * data (R p.19: an older rune stays, see movableRune). A slot is offered when it is free, the rune fits it, and every other rune to place
 * still fits a free slot after the move: so no tap strands a rune, and the runes that go to the
 * Miss track never depend on the order of the taps. "On a feat" is offered for a rune to place
 * when a card in hand has no slot data, or when the rune has no free slot left: a card can lose
 * its slot data while runes wait (a level up, a typed name), and the runes must not get stuck.
 */
export const placeTargets = (
    planning: HeroPlanning,
    feats: readonly HandFeat[],
    source: RuneSource
): PlaceTargets => {
    const rune = movableRune(planning, feats, source)
    if (!rune) return NO_TARGET
    const others = planning.toPlace
        .filter((_, index) => source.from !== 'toPlace' || index !== source.index)
        .map((item) => item.type)
    const free = freeSlots(planning, feats)
    // A rune that moves off a slot frees that slot for the other runes.
    const freed = source.from === 'feats' && rune.on ? slotAt(feats, rune.on) : undefined
    const slots = free.filter((target) => {
        if (!fitsSlot(rune.type, target.accepts)) return false
        const left = free.filter((slot) => slot !== target).map((slot) => slot.accepts)
        if (freed) left.push(freed)
        return largestMatching(others, left) === others.length
    })
    return {
        slots: slots.map(({ card, slot }) => ({ card, slot })),
        // A rune to place may also go on a feat with no slot data. It is the only way out for a
        // rune whose slots went away, after a level up or a typed name while it waited.
        onFeat: source.from === 'toPlace' && (handKind(feats) === 'mixed' || slots.length === 0)
    }
}

/**
 * A tap that places a rune on a rune slot (`to`), or "on a feat" with no known slot (`to` null),
 * among the targets that placeTargets gives. The same planning for any other tap.
 */
export const placeRune = (
    bag: BagState,
    planning: HeroPlanning,
    feats: readonly HandFeat[],
    source: RuneSource,
    to: SlotRef | null
): { bag: BagState; planning: HeroPlanning } => {
    const rune = movableRune(planning, feats, source)
    const targets = placeTargets(planning, feats, source)
    const allowed = to ? targets.slots.some((slot) => sameSlot(slot, to)) : targets.onFeat
    if (!rune || !allowed) return { bag, planning }
    const { on: _from, stays: _stays, ...bare } = rune
    const placed: PlacedRune = to
        ? { ...bare, on: { card: to.card, slot: to.slot } }
        : onFeat(bare, feats)
    const next: HeroPlanning =
        source.from === 'toPlace'
            ? {
                  ...planning,
                  onFeats: [...planning.onFeats, placed],
                  toPlace: planning.toPlace.filter((_, index) => index !== source.index)
              }
            : {
                  ...planning,
                  onFeats: planning.onFeats.map((item, index) =>
                      index === source.index ? placed : item
                  )
              }
    return { bag: { ...bag, drawn: tableRunes(next) }, planning: next }
}

export type CombatOdds = {
    /** The chance of at least 1 Dark rune in the next draw. */
    dark: number
    /**
     * The chance that the next draw fills the Miss track. With slot data on every card in hand, a
     * draw puts on the Miss track the runes that a best placement on the free slots cannot place.
     * Otherwise only Dark runes count: the other runes go to the Miss track by the choice of the
     * player.
     */
    fillsMissTrack: number
}

export const combatOdds = (
    inBag: RuneType[],
    planning: HeroPlanning,
    feats: readonly HandFeat[] = [],
    size: number = DRAW_SIZE
): CombatOdds => {
    const total = inBag.length
    const dark = inBag.filter((rune) => rune === RuneType.Dark).length
    const free = MISS_TRACK_SIZE - missCount(planning)
    const slots = freeSlots(planning, feats).map((slot) => slot.accepts)
    return {
        dark: atLeastChance(total, dark, size, 1),
        fillsMissTrack:
            free <= 0
                ? 0
                : handKind(feats) === 'known'
                  ? missChance(inBag, slots, size, free)
                  : atLeastChance(total, dark, size, free)
    }
}

/**
 * The chance that the next draw fills every empty slot of one card in hand, the card alone: the
 * other cards may want the same runes, and this chance ignores them. Null when the card needs more
 * than one draw.
 */
export const featFillChance = (
    inBag: RuneType[],
    planning: HeroPlanning,
    feat: HandFeat,
    size: number = DRAW_SIZE
): number | null => fillChance(inBag, emptySlots(planning, feat), size)

/**
 * True when a rune on the feats can go back to the bag: the Miss track is full and the rune came
 * with the last group. A rune that fits nowhere goes back to the bag (R p.25, note).
 */
export const canSendBack = (planning: HeroPlanning, rune: PlacedRune): boolean =>
    !planning.stopped &&
    rune.on === undefined &&
    missCount(planning) >= MISS_TRACK_SIZE &&
    isLastGroup(planning, rune) &&
    rune.type !== RuneType.Dark

/** Sends a rune of the last group from the feats back to the bag, once the Miss track is full. */
export const sendBackToBag = (
    bag: BagState,
    planning: HeroPlanning,
    index: number
): { bag: BagState; planning: HeroPlanning } => {
    const rune = planning.onFeats[index]
    if (!rune || !canSendBack(planning, rune)) return { bag, planning }
    const next: HeroPlanning = {
        ...planning,
        onFeats: planning.onFeats.filter((_, i) => i !== index),
        leftovers: [...planning.leftovers, rune.type]
    }
    return {
        bag: { ...bag, inBag: [...bag.inBag, rune.type], drawn: tableRunes(next) },
        planning: next
    }
}

/**
 * The end of a combat for one hero: every rune goes back in the bag (R p.27). The XP comes from
 * the end chosen: none for "Combat over", 1 when the enemies are defeated.
 */
export const endCombatForHero = <T extends { bag: BagState; progress: Progress }>(
    hero: T,
    xp = 0
): { hero: T; returned: RuneType[] } => {
    const result = returnAll(hero.bag)
    return {
        hero: { ...hero, bag: result.bag, progress: changeXp(hero.progress, xp) },
        returned: result.returned
    }
}
