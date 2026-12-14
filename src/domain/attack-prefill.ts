import type { FeatValues } from '../data/feats'
import type { RuneType } from '../enums'
import type {
    CampaignCharacter,
    Combat,
    FeatCardId,
    FeatSlot,
    HeroPlanning,
    StatusSide,
    StatusToken,
    StatusTotals
} from '../types'
import { featCardView, type FeatCardView } from './feat-deck'
import { damageLine } from './feat-values'
import { isActive } from './rune-slots'

/** The attack total that an active Attack card of the hand fills in "Attack" on an enemy. */
export type AttackPrefill = {
    id: FeatCardId
    /** The name of the card at its level in the hand: "Quick Shot II". */
    name: string
    /** The damage of the card with its unit: "4 damage", "3 damage per health lost, up to 3". */
    damageText: string
    /**
     * The cost of the damage option of an Ultimate card, where the damage is one option of a
     * choice: "2 Chronicle points or 3 Earth runes". The app charges nothing. Null otherwise.
     */
    cost: string | null
    /**
     * The cost of each extra use of a card that can be used again for a cost (Frenzy Strike):
     * "1 Chronicle point". Each extra use is one more attack; the app charges nothing. Null
     * otherwise.
     */
    repeatCost: string | null
    /**
     * The bonus of a card that deals more damage for each rune of one type on its own slots (Gust
     * Strike): the rune type, the runes of that type on the slots, and the damage they add. A Wild
     * rune on a slot is not a rune of that type. Null for a card with no such bonus.
     */
    runeBonus: { rune: RuneType; runes: number; damage: number } | null
    /** The number of the card: the base number when the damage counts or repeats. */
    damage: number
    /** True when the damage counts something ("per health lost"): the players adjust the total. */
    adjust: boolean
    /**
     * The hits of the card: 1, or N for a card that deals its damage N times. Each hit is one
     * attack: the defense comes off each hit (R p.27).
     */
    hits: number
    /**
     * One hit: the damage plus the rune bonus and the attack statuses, which count in each hit
     * (FAQ p.1), at least 0.
     */
    total: number
    /**
     * The bonus of a card that deals more damage while the hero has status tokens of one side on
     * the status track (Weakness Strike): the side, the tokens needed, the tokens of that side the
     * hero has when "Attack" fills the total, and the damage added (0 under the need). Absent for
     * a card with no such bonus.
     */
    tokenBonus?: TokenBonusPrefill
}

/** The status token bonus of a prefill: see `AttackPrefill.tokenBonus`. */
export type TokenBonusPrefill = {
    side: StatusSide
    atLeast: number
    tokens: number
    damage: number
}

/** What "Attack" offers: the attack statuses in each total, and the cards. */
export type AttackPrefills = {
    /** The attack statuses that triggered at "Start resolution": 0 before it. */
    statuses: number
    cards: AttackPrefill[]
}

/**
 * The status token bonus of a card: the tokens of the bonus side on the status track of the hero,
 * and the damage of the card when there are enough of them. Undefined for a card with no bonus.
 */
const tokenBonusOf = (
    values: FeatValues | undefined,
    tokens: readonly StatusToken[]
): TokenBonusPrefill | undefined => {
    const bonus = values?.tokenBonus
    if (!bonus) return undefined
    const count = tokens.filter((token) => token.side === bonus.side).length
    return { ...bonus, tokens: count, damage: count >= bonus.atLeast ? bonus.damage : 0 }
}

/**
 * The cost of the option that holds the damage, from the effect line "Or <cost>: <effect>" of a
 * card whose numbers belong to a choice. Null for a card with no choice.
 */
const choiceCost = (values: FeatValues | undefined): string | null => {
    if (!values?.inChoice) return null
    const line = values.effects?.find((effect) => effect.startsWith('Or ') && effect.includes(': '))
    if (!line) return null
    return line.slice('Or '.length, line.indexOf(': ')).replace(', or ', ' or ')
}

/**
 * The rune bonus of a card on the hand: the runes of the bonus type on the slots of that card. A
 * Wild rune fits any slot (R p.19) but stays a Wild rune: it adds no bonus.
 */
const runeBonusOf = (
    planning: HeroPlanning,
    id: FeatCardId,
    values: FeatValues | undefined
): AttackPrefill['runeBonus'] => {
    const bonus = values?.runeBonus
    if (!bonus) return null
    const runes = planning.onFeats.filter(
        (rune) => rune.on?.card === id && rune.type === bonus.rune
    ).length
    return { rune: bonus.rune, runes, damage: runes * bonus.damage }
}

/**
 * The active Attack cards of the hand (every slot filled, R p.19) that have a damage in the feat
 * catalog, at the level each card has in the hand, with the attack statuses that triggered at
 * "Start resolution" (R p.20): each Attack of the hero gets them. An Ultimate card whose damage is
 * one option of a choice stays, with the cost of that option. A card that hits several times fills
 * one hit. A card that can be used again for a cost fills one use, with the cost of each extra use.
 * A card with a bonus per rune of one type on its slots adds the bonus of the runes it holds.
 * `statuses` is undefined before resolution, or in a combat saved before status tokens. A card
 * with no catalog data offers none. `tokens` are the status tokens on the track of the hero now:
 * a card with a status token bonus adds it when the hero has enough tokens of its side.
 */
export const attackPrefills = (
    planning: HeroPlanning,
    hand: readonly FeatCardView[],
    statuses: StatusTotals | undefined,
    tokens: readonly StatusToken[] = []
): AttackPrefills => {
    const attack = statuses?.attack ?? 0
    const cards = hand.flatMap((view): AttackPrefill[] => {
        const card = view.card
        if (card?.type !== 'Attack') return []
        const values = card.values
        const damage = values?.damage
        const damageText = damageLine(values)
        if (damage === undefined || damageText === null) return []
        if (!isActive(planning, { id: view.id, slots: card.slots })) return []
        const runeBonus = runeBonusOf(planning, view.id, values)
        const tokenBonus = tokenBonusOf(values, tokens)
        return [
            {
                id: view.id,
                name: card.name,
                damageText,
                cost: choiceCost(values),
                repeatCost: values?.repeatCost ?? null,
                runeBonus,
                damage,
                adjust: values?.per !== undefined,
                hits: values?.times ?? 1,
                total: Math.max(
                    0,
                    damage + (runeBonus?.damage ?? 0) + (tokenBonus?.damage ?? 0) + attack
                ),
                ...(tokenBonus && { tokenBonus })
            }
        ]
    })
    return { statuses: attack, cards }
}

/**
 * The prefills of one hero of a combat: the hand of the hero, each card at the level it had when
 * it joined the hand, the attack statuses of that hero at "Start resolution", and the status
 * tokens on the track of that hero now. Any hero of the combat may attack, not only the active
 * one. None for a hero who is not in the combat.
 */
export const heroAttackPrefills = (
    combat: Combat,
    hero: Pick<CampaignCharacter, 'id' | 'progress' | 'template' | 'statuses'>
): AttackPrefills => {
    const planning = combat.heroes.find((item) => item.characterId === hero.id)
    if (!planning) return { statuses: 0, cards: [] }
    const hand = planning.featCards.map((card) =>
        featCardView(card, hero.progress, hero.template, planning.featLevels?.[card as FeatSlot])
    )
    const effect = combat.resolution?.find((item) => item.characterId === hero.id)
    return attackPrefills(planning, hand, effect?.statuses, hero.statuses)
}
