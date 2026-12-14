import type { CharacterName } from '../enums'
import type { FeatCard } from '../data/feats'
import type {
    Campaign,
    CampaignCharacter,
    DiscardedFeat,
    FeatCardId,
    FeatDeck,
    FeatLevel,
    FeatSlot,
    HeroPlanning,
    PlacedRune,
    Progress
} from '../types'
import type { Rng } from './bag'
import { planningOf } from './combat'
import { FEAT_SLOTS, featCard, featName, ultimateCard } from './progress'
import type { HandFeat } from './rune-slots'

/** The feat cards each hero draws at planning: 4 for every hero (R p.25). */
export const FEAT_HAND_SIZE = 4

/** Every feat card of the hero: the 8 feats, and the Ultimate feat once taken (R p.32). */
export const heroFeatCards = (progress: Progress): FeatCardId[] =>
    progress.ultimate === null ? [...FEAT_SLOTS] : [...FEAT_SLOTS, 'ultimate']

/** The feat deck at the start of an adventure: every card in the deck pile (R p.10). */
export const fullFeatDeck = (progress: Progress): FeatDeck => ({
    deck: heroFeatCards(progress),
    discard: []
})

/** True when every card of the hero is in the deck pile. */
export const isFullFeatDeck = (featDeck: FeatDeck, progress: Progress): boolean => {
    const cards = heroFeatCards(progress)
    return (
        featDeck.discard.length === 0 &&
        featDeck.deck.length === cards.length &&
        cards.every((card) => featDeck.deck.includes(card))
    )
}

/** Takes up to `count` cards out of a pile at random. */
const sample = (pile: FeatCardId[], count: number, rng: Rng): FeatCardId[] => {
    const left = [...pile]
    const picked: FeatCardId[] = []
    while (picked.length < count && left.length > 0) {
        const index = Math.min(left.length - 1, Math.floor(rng() * left.length))
        picked.push(...left.splice(index, 1))
    }
    return picked
}

/**
 * Chooses the cards of a draw at random, outside the reducer. While the deck pile holds enough
 * cards, they come from it. Otherwise the whole deck pile comes first, and the rest from the
 * discard pile, which becomes the new deck (R p.25).
 */
export const chooseFeats = (
    featDeck: FeatDeck,
    count: number,
    rng: Rng = Math.random
): FeatCardId[] =>
    featDeck.deck.length >= count
        ? sample(featDeck.deck, count, rng)
        : [...featDeck.deck, ...sample(featDeck.discard, count - featDeck.deck.length, rng)]

/** Removes each card once. Null when a card is not in the pile. */
const takeCards = (pile: FeatCardId[], cards: FeatCardId[]): FeatCardId[] | null => {
    const left = [...pile]
    for (const card of cards) {
        const index = left.indexOf(card)
        if (index === -1) return null
        left.splice(index, 1)
    }
    return left
}

/**
 * Draws the chosen cards. They come from the deck pile; when it holds fewer cards than the draw,
 * every card of the deck pile is drawn, the discard pile becomes the deck and the rest comes from
 * it (R p.25). Null when the rules cannot draw these cards.
 */
export const drawFeats = (featDeck: FeatDeck, cards: FeatCardId[]): FeatDeck | null => {
    if (cards.length <= featDeck.deck.length) {
        const deck = takeCards(featDeck.deck, cards)
        return deck ? { deck, discard: featDeck.discard } : null
    }
    const rest = takeCards(cards, featDeck.deck)
    const deck = rest ? takeCards(featDeck.discard, rest) : null
    return deck ? { deck, discard: [] } : null
}

/** The cards drawn in a combat go to the discard pile at its end (R p.27). */
export const discardFeats = (featDeck: FeatDeck, cards: FeatCardId[]): FeatDeck =>
    cards.length === 0 ? featDeck : { ...featDeck, discard: [...featDeck.discard, ...cards] }

/**
 * Keeps the piles true to the cards of the hero: a card the hero does not have leaves them, a
 * card in both piles or twice stays once (the deck pile first), and a card in no pile and not in
 * hand goes to the deck pile. So the Ultimate feat joins the deck when the hero takes it
 * (R p.32). A deck that is right stays the same object.
 */
export const syncFeatDeck = (
    featDeck: FeatDeck,
    progress: Progress,
    inHand: FeatCardId[]
): FeatDeck => {
    const cards = heroFeatCards(progress)
    const seen = new Set<FeatCardId>(inHand)
    const keep = (pile: FeatCardId[]) =>
        pile.filter((card) => {
            if (!cards.includes(card) || seen.has(card)) return false
            seen.add(card)
            return true
        })
    const kept = keep(featDeck.deck)
    const discard = keep(featDeck.discard)
    const missing = cards.filter((card) => !seen.has(card))
    return missing.length === 0 &&
        kept.length === featDeck.deck.length &&
        discard.length === featDeck.discard.length
        ? featDeck
        : { deck: [...kept, ...missing], discard }
}

/**
 * The cards of a planning that came from the simulated deck: the cards drawn in the app. Picked
 * cards are physical cards: they never touch the simulated deck.
 */
export const drawnFeatCards = (planning: HeroPlanning | undefined): FeatCardId[] =>
    planning?.featMode === 'draw' ? planning.featCards : []

/**
 * The feat deck of a hero true to its cards (see syncFeatDeck): the cards drawn in the combat of
 * the hero stay out of both piles. The same hero when the deck is right.
 */
export const withTrueFeatDeck = (
    campaign: Campaign,
    hero: CampaignCharacter
): CampaignCharacter => {
    const featDeck = syncFeatDeck(
        hero.featDeck,
        hero.progress,
        drawnFeatCards(planningOf(campaign, hero.id))
    )
    return featDeck === hero.featDeck ? hero : { ...hero, featDeck }
}

/** The cards the players may pick: 4, plus 1 for each extra feat. */
export const pickLimit = (planning: HeroPlanning): number => FEAT_HAND_SIZE + planning.extraFeats

/** The cards of the combat that count against the pick limit: the cards in hand and the discarded ones. */
const cardsTaken = (planning: HeroPlanning): number =>
    planning.featCards.length + (planning.discarded?.length ?? 0)

/**
 * "Discard" on a card in hand, for an effect that discards a feat card, drawn, active or
 * activated (WM p.5). The card leaves the hand: in draw mode it goes to the discard pile of the
 * deck, in pick mode it just leaves. The runes on its rune slots leave the slots but stay out of
 * the bag until the combat ends, as the runes of the other cards do (R p.27). A rune "on a feat"
 * with no slot stays where it is. Null when the card is not in hand, or while runes wait to be
 * placed: they keep their free slots.
 */
export const discardFeatCard = (
    planning: HeroPlanning,
    featDeck: FeatDeck,
    card: FeatCardId
): { planning: HeroPlanning; featDeck: FeatDeck } | null => {
    if (!planning.featCards.includes(card) || planning.toPlace.length > 0) return null
    const onCard = (rune: PlacedRune) => rune.on?.card === card
    const level = planning.featLevels?.[card as FeatSlot]
    const discarded: DiscardedFeat = {
        card,
        runes: planning.onFeats.filter(onCard).map((rune) => rune.type),
        ...(level ? { level } : {})
    }
    const next: HeroPlanning = {
        ...planning,
        featCards: planning.featCards.filter((item) => item !== card),
        onFeats: planning.onFeats.filter((rune) => !onCard(rune)),
        discarded: [...(planning.discarded ?? []), discarded]
    }
    if (planning.featLevels) {
        const { [card as FeatSlot]: _dropped, ...featLevels } = planning.featLevels
        next.featLevels = featLevels
    }
    return {
        planning: next,
        featDeck: planning.featMode === 'draw' ? discardFeats(featDeck, [card]) : featDeck
    }
}

/** True while 1 more pick makes sense: the limit is below the number of cards of the hero. */
export const canPickMore = (planning: HeroPlanning, progress: Progress): boolean =>
    pickLimit(planning) < heroFeatCards(progress).length

/**
 * A tap on a feat card when the players pick their physical cards: it picks the card, or unpicks
 * a picked one. A card beyond the limit, a card discarded in this combat, or a card the hero does
 * not have, is not picked. A card
 * that holds a rune, or any card while runes wait to be placed, is not unpicked.
 */
export const togglePickedFeat = (
    planning: HeroPlanning,
    card: FeatCardId,
    progress: Progress
): HeroPlanning => {
    if (planning.featMode !== 'pick') return planning
    if (planning.featCards.includes(card)) {
        // A card that holds a rune keeps it (R p.19), and runes to place keep their free slots.
        const holds = planning.onFeats.some((rune) => rune.on?.card === card)
        if (holds || planning.toPlace.length > 0) return planning
        const kept = { ...planning, featCards: planning.featCards.filter((item) => item !== card) }
        if (!planning.featLevels) return kept
        const { [card as FeatSlot]: _dropped, ...featLevels } = planning.featLevels
        return { ...kept, featLevels }
    }
    // A discarded card is in the discard pile: it is not picked again in this combat.
    const discarded = planning.discarded?.some((item) => item.card === card) ?? false
    if (
        discarded ||
        !heroFeatCards(progress).includes(card) ||
        cardsTaken(planning) >= pickLimit(planning)
    )
        return planning
    return withHandLevels({ ...planning, featCards: [...planning.featCards, card] }, progress, [
        card
    ])
}

/** The level of each feat card, as the planning keeps it from the moment the card joined the hand. */
export const levelsOfCards = (
    cards: readonly FeatCardId[],
    progress: Progress
): Partial<Record<FeatSlot, FeatLevel>> => {
    const levels: Partial<Record<FeatSlot, FeatLevel>> = {}
    for (const card of cards) {
        const feat = card === 'ultimate' ? undefined : progress.feats.find((f) => f.slot === card)
        if (feat) levels[feat.slot] = feat.level
    }
    return levels
}

/** The planning with the cards given joined to its stored levels (at their current level). */
export const withHandLevels = (
    planning: HeroPlanning,
    progress: Progress,
    cards: readonly FeatCardId[]
): HeroPlanning => {
    const levels = levelsOfCards(cards, progress)
    return Object.keys(levels).length === 0
        ? planning
        : { ...planning, featLevels: { ...planning.featLevels, ...levels } }
}

/** The cards in hand with their rune slots from the catalog, at their level, for the placement of runes. */
export const handFeats = (
    planning: HeroPlanning,
    progress: Progress,
    template: CharacterName | null
): HandFeat[] =>
    planning.featCards.map((id) => ({
        id,
        slots:
            featCardView(id, progress, template, planning.featLevels?.[id as FeatSlot]).card
                ?.slots ?? null
    }))

/** A feat card as the app shows it. */
export type FeatCardView = {
    id: FeatCardId
    name: string
    level: FeatLevel | 'Ultimate'
    /** The type and rune slots from the catalog, or null when the catalog does not have the card. */
    card: FeatCard | null
}

/**
 * The card of a feat card id. `level` is the level the card had when it joined the hand: it
 * wins over the current level of the feat, which a level up in a combat may have changed.
 */
export const featCardView = (
    id: FeatCardId,
    progress: Progress,
    template: CharacterName | null,
    level?: FeatLevel
): FeatCardView => {
    const current = id === 'ultimate' ? undefined : progress.feats.find((item) => item.slot === id)
    const feat = current && level ? { ...current, level } : current
    if (!feat) {
        const card = ultimateCard(progress, template)
        return {
            id,
            name: progress.ultimate ?? 'Ultimate feat',
            level: 'Ultimate',
            card
        }
    }
    return {
        id,
        name: featName(feat, progress, template),
        level: feat.level,
        card: featCard(feat, progress, template)
    }
}
