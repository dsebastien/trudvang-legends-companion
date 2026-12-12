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
    PlacedRune,
    Progress
} from '../types'
import { DRAW_SIZE, pickRunes, returnAll, takeOut, type Rng } from './bag'
import { voluntaryExhaust, type HeroCard } from './hero-card'
import { atLeastChance } from './odds'
import { changeXp } from './progress'

export const newPlanning = (
    characterId: string,
    featMode: FeatMode = 'pick',
    featCards: FeatCardId[] = []
): HeroPlanning => ({
    characterId,
    onFeats: [],
    missTrack: [],
    groups: 0,
    leftovers: [],
    stopped: false,
    featMode,
    featCards,
    extraFeats: 0
})

/** The runes on the table, as the live bag keeps them: the feats first, then the Miss track. */
const tableRunes = (planning: HeroPlanning): RuneType[] =>
    [...planning.onFeats, ...planning.missTrack].map((rune) => rune.type)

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

/** Planning ends when the hero stops or when the Miss track is full. */
export const isPlanningOver = (planning: HeroPlanning): boolean =>
    planning.stopped || missCount(planning) >= MISS_TRACK_SIZE

export const canDrawGroup = (bag: BagState, planning: HeroPlanning): boolean =>
    !isPlanningOver(planning) && bag.inBag.length > 0

export const stopPlanning = (planning: HeroPlanning): HeroPlanning =>
    planning.stopped ? planning : { ...planning, stopped: true }

/** The combat a hero is in, or undefined when the hero is in no combat. */
export const combatOf = (campaign: Campaign, characterId: string): Combat | undefined =>
    campaign.combats.find((combat) =>
        combat.heroes.some((planning) => planning.characterId === characterId)
    )

/** True when a hero may start or join a new combat: the hero is in no combat and in no test. */
export const canJoinCombat = (campaign: Campaign, character: CampaignCharacter): boolean =>
    !combatOf(campaign, character.id) && !character.test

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
 * exhaust or refresh does not change it. The same combat when resolution cannot start.
 */
export const startResolution = (
    combat: Combat,
    isExhausted: (characterId: string) => boolean
): Combat => {
    if (!canStartResolution(combat)) return combat
    return {
        ...combat,
        resolution: combat.heroes.map((planning) => ({
            characterId: planning.characterId,
            ...missTrackEffect(planning, isExhausted(planning.characterId))
        }))
    }
}

/** The effect of a hero's Miss track kept at the start of resolution, or undefined before it. */
export const resolutionOf = (combat: Combat, characterId: string): MissTrackEffect | undefined => {
    const effect = combat.resolution?.find((item) => item.characterId === characterId)
    return effect ? { zone: effect.zone, heroCardMiss: effect.heroCardMiss } : undefined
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
    combatId: string
    /** The number of the combat, kept while it runs. */
    number: number
    /** The names of the heroes in the combat. */
    heroes: string[]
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
        combatId: combat.id,
        number: combat.number,
        heroes: combat.heroes.map((planning) => nameOf(planning.characterId)),
        stillPlanning: stillPlanning(combat).map(nameOf),
        phase: combatPhase(combat, characterId),
        resolution: resolutionOf(combat, characterId)
    }
}

const isLastGroup = (planning: HeroPlanning, rune: PlacedRune): boolean =>
    planning.groups > 0 && rune.group === planning.groups

/**
 * The runes of the last group drawn that are still on the table (on the feats or the Miss track).
 * An exhaust returns them to the bag.
 */
export const lastGroupOnTable = (planning: HeroPlanning): RuneType[] =>
    [...planning.onFeats, ...planning.missTrack]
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
 * Places a group of runes drawn from the bag. A Dark rune goes to the Miss track by itself;
 * any other rune goes on the feats (the app does not model feat slots). A Dark rune that finds
 * the Miss track full fits nowhere: it goes back to the bag, and planning is over.
 */
export const placeGroup = (
    bag: BagState,
    planning: HeroPlanning,
    group: RuneType[]
): { bag: BagState; planning: HeroPlanning } => {
    const inBag = takeOut(bag.inBag, group)
    if (isPlanningOver(planning) || group.length === 0 || group.length > DRAW_SIZE || !inBag)
        return { bag, planning }
    const number = planning.groups + 1
    const onFeats = [...planning.onFeats]
    const missTrack = [...planning.missTrack]
    const leftovers: RuneType[] = []
    for (const type of group) {
        const placed: PlacedRune = { type, group: number }
        if (type !== RuneType.Dark) onFeats.push(placed)
        else if (missTrack.length < MISS_TRACK_SIZE) missTrack.push(placed)
        else leftovers.push(type)
    }
    const next: HeroPlanning = { ...planning, onFeats, missTrack, groups: number, leftovers }
    return {
        bag: { inBag: [...inBag, ...leftovers], drawn: tableRunes(next), mode: 'draw' },
        planning: next
    }
}

/** Draws the next group of 3 runes (or what is left in the bag) and places them. */
export const drawGroup = (
    bag: BagState,
    planning: HeroPlanning,
    rng: Rng = Math.random
): { bag: BagState; planning: HeroPlanning; drawn: RuneType[] } => {
    if (!canDrawGroup(bag, planning)) return { bag, planning, drawn: [] }
    const { picked } = pickRunes(bag.inBag, DRAW_SIZE, rng)
    return { ...placeGroup(bag, planning, picked), drawn: picked }
}

export type RunePlace = 'feats' | 'miss'

/**
 * Moves one rune between the feats and the Miss track, with a tap. A Dark rune fits no feat,
 * so it stays on the Miss track. Only while planning goes on: Undo takes a wrong tap back.
 */
export const moveRune = (
    bag: BagState,
    planning: HeroPlanning,
    from: RunePlace,
    index: number
): { bag: BagState; planning: HeroPlanning } => {
    if (isPlanningOver(planning)) return { bag, planning }
    const source = from === 'feats' ? planning.onFeats : planning.missTrack
    const rune = source[index]
    if (!rune || rune.type === RuneType.Dark) return { bag, planning }
    const rest = source.filter((_, i) => i !== index)
    const next: HeroPlanning =
        from === 'feats'
            ? { ...planning, onFeats: rest, missTrack: [...planning.missTrack, rune] }
            : { ...planning, onFeats: [...planning.onFeats, rune], missTrack: rest }
    return { bag: { ...bag, drawn: tableRunes(next) }, planning: next }
}

export type CombatOdds = {
    /** The chance of at least 1 Dark rune in the next draw. */
    dark: number
    /**
     * The chance that the next draw fills the Miss track: at least as many Dark runes as free slots.
     * Only Dark runes count: other runes go to the Miss track by the choice of the player.
     */
    fillsMissTrack: number
}

export const combatOdds = (inBag: RuneType[], planning: HeroPlanning): CombatOdds => {
    const total = inBag.length
    const dark = inBag.filter((rune) => rune === RuneType.Dark).length
    const free = MISS_TRACK_SIZE - missCount(planning)
    return {
        dark: atLeastChance(total, dark, DRAW_SIZE, 1),
        fillsMissTrack: free > 0 ? atLeastChance(total, dark, DRAW_SIZE, free) : 0
    }
}

/**
 * True when a rune on the feats can go back to the bag: the Miss track is full and the rune came
 * with the last group. A rune that fits nowhere goes back to the bag (R p.25, note).
 */
export const canSendBack = (planning: HeroPlanning, rune: PlacedRune): boolean =>
    !planning.stopped &&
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
