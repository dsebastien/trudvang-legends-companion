import type { FeatValues } from '../data/feats'
import { RuneType } from '../enums'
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
import { cardTypes, damageLine } from './feat-values'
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
     * One hit: the damage plus the bonus and the attack statuses, which count in each hit
     * (FAQ p.1), at least 0.
     */
    total: number
    /**
     * The damage bonus of the card, when it has one. Absent for a card with no bonus. The total
     * holds `bonus.damage`.
     */
    bonus?: AttackBonus
}

/**
 * The bonus of a card, by kind:
 * - `rune` (Gust Strike): more damage for each rune of one type on the slots of the card itself:
 *   the rune type, the runes of that type on the slots, the Wild runes on the slots (they count
 *   as that type, the owner's ruling), and the damage they add together.
 * - `token` (Weakness Strike): more damage while the hero has status tokens of one side on the
 *   status track: the side, the tokens needed, the tokens of that side the hero has when "Attack"
 *   fills the total, and the damage added (0 under the need).
 */
export type AttackBonus =
    | { kind: 'rune'; rune: RuneType; runes: number; wild: number; damage: number }
    | { kind: 'token'; side: StatusSide; atLeast: number; tokens: number; damage: number }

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
): AttackBonus | undefined => {
    const bonus = values?.tokenBonus
    if (!bonus) return undefined
    const count = tokens.filter((token) => token.side === bonus.side).length
    return {
        kind: 'token',
        ...bonus,
        tokens: count,
        damage: count >= bonus.atLeast ? bonus.damage : 0
    }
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
 * The rune bonus of a card on the hand: the runes of the bonus type and the Wild runes on the
 * slots of that card. A Wild rune fits any slot (R p.19) and the rulebook does not say whether it
 * becomes that type; the owner's ruling (2026-12-15, #181) is that it counts for the bonus of any
 * rune bonus. A house rule, not a printed one.
 */
const runeBonusOf = (
    planning: HeroPlanning,
    id: FeatCardId,
    values: FeatValues | undefined
): AttackBonus | undefined => {
    const bonus = values?.runeBonus
    if (!bonus) return undefined
    // A Dark rune never sits on a slot (R p.19), so it never counts.
    const own = planning.onFeats.filter((rune) => rune.on?.card === id)
    const runes = own.filter((rune) => rune.type === bonus.rune).length
    const wild = own.filter((rune) => rune.type === RuneType.Wild).length
    return { kind: 'rune', rune: bonus.rune, runes, wild, damage: (runes + wild) * bonus.damage }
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
        if (!card || !cardTypes(card).includes('Attack')) return []
        const values = card.values
        const damage = values?.damage
        const damageText = damageLine(values)
        if (damage === undefined || damageText === null) return []
        if (!isActive(planning, { id: view.id, slots: card.slots })) return []
        const bonus = runeBonusOf(planning, view.id, values) ?? tokenBonusOf(values, tokens)
        return [
            {
                id: view.id,
                name: card.name,
                damageText,
                cost: choiceCost(values),
                repeatCost: values?.repeatCost ?? null,
                damage,
                adjust: values?.per !== undefined,
                hits: values?.times ?? 1,
                total: Math.max(0, damage + (bonus?.damage ?? 0) + attack),
                ...(bonus && { bonus })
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
