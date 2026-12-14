import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import type {
    EnemyKind,
    FeatCardId,
    FeatLevel,
    FeatSlot,
    HeroPlanning,
    Progress,
    StatusTotals
} from '../types'
import { attackPrefills } from './attack-prefill'
import { attackDamage } from './enemies'
import { newPlanning } from './combat'
import { featCardView, type FeatCardView } from './feat-deck'
import { emptyProgress } from './progress'

const { Maelling, Volgr } = CharacterName

const statuses = (attack: number): StatusTotals => ({
    health: 0,
    chronicle: 0,
    attack,
    defense: 0
})

/** The hand of a hero: each card at the level it had when it joined the hand. */
const handOf = (
    progress: Progress,
    hero: CharacterName,
    cards: [FeatCardId, FeatLevel?][]
): FeatCardView[] => cards.map(([id, level]) => featCardView(id, progress, hero, level))

/** A planning with a rune on every slot of the cards given: those cards are active. */
const withActive = (hand: FeatCardView[], active: FeatCardId[]): HeroPlanning => ({
    ...newPlanning(
        'hero',
        'pick',
        hand.map((view) => view.id)
    ),
    onFeats: hand
        .filter((view) => active.includes(view.id))
        .flatMap((view) =>
            (view.card?.slots ?? []).map((slot, index) => ({
                type: slot[0],
                group: 1,
                on: { card: view.id, slot: index }
            }))
        )
})

const leveled = (slot: FeatSlot, level: FeatLevel): Progress => {
    const progress = emptyProgress()
    return {
        ...progress,
        feats: progress.feats.map((feat) => (feat.slot === slot ? { ...feat, level } : feat))
    }
}

describe('attackPrefills', () => {
    it('offers each active Attack card: its damage at its hand level plus the attack statuses', () => {
        // Quick Shot was Level II when it joined the hand; the feat is Legendary now.
        const progress = leveled('class-0', 'Legendary')
        const hand = handOf(progress, Maelling, [['class-0', 'II'], ['class-2'], ['hero-2']])
        // Quick Shot II and Dodge are active; Crippling Shot has empty slots.
        const planning = withActive(hand, ['class-0', 'class-2'])
        // Quick Shot II deals 4, and Deal +1 attack triggered: 5.
        expect(attackPrefills(planning, hand, statuses(1))).toEqual({
            statuses: 1,
            cards: [
                {
                    id: 'class-0',
                    name: 'Quick Shot II',
                    damageText: '4 damage',
                    cost: null,
                    damage: 4,
                    adjust: false,
                    hits: 1,
                    total: 5
                }
            ]
        })
    })

    it('fills the base number of a card that counts its damage', () => {
        const progress = leveled('hero-1', 'II')
        const hand = handOf(progress, Volgr, [['hero-1']])
        // Sacrifice II: 3 damage per health lost, and Deal -1 attack triggered: 2.
        expect(attackPrefills(withActive(hand, ['hero-1']), hand, statuses(-1))).toEqual({
            statuses: -1,
            cards: [
                {
                    id: 'hero-1',
                    name: 'Sacrifice II',
                    damageText: '3 damage per health lost, up to 3',
                    cost: null,
                    damage: 3,
                    adjust: true,
                    hits: 1,
                    total: 2
                }
            ]
        })
    })

    it('keeps an Ultimate card whose damage is one option, with the cost of that option', () => {
        const ranger = { ...emptyProgress(), ultimate: 'Charged Shot' }
        const hand = handOf(ranger, Maelling, [['ultimate']])
        // The damage option costs 2 Chronicle points or 3 Earth runes: Fast, 6 damage. The app
        // charges nothing; Deal +1 attack: 7.
        expect(attackPrefills(withActive(hand, ['ultimate']), hand, statuses(1)).cards).toEqual([
            {
                id: 'ultimate',
                name: 'Ultimate Charged Shot',
                damageText: '6 damage',
                cost: '2 Chronicle points or 3 Earth runes',
                damage: 6,
                adjust: false,
                hits: 1,
                total: 7
            }
        ])
    })

    it('fills one hit of a card that hits several times, the statuses in each hit', () => {
        const ranger = { ...emptyProgress(), ultimate: 'Multi-Shot' }
        const hand = handOf(ranger, Maelling, [['ultimate']])
        // Multi-Shot: 2 damage, 3 times. Deal +1 attack counts in each hit: 3 per hit.
        const [multiShot] = attackPrefills(withActive(hand, ['ultimate']), hand, statuses(1)).cards
        expect(multiShot).toEqual({
            id: 'ultimate',
            name: 'Ultimate Multi-Shot',
            damageText: '2 damage, 3 times',
            cost: '2 Chronicle points or 3 Earth runes',
            damage: 2,
            adjust: false,
            hits: 3,
            total: 3
        })
        // Against defense 2, each hit of 3 deals 1 (R p.27).
        const draugr: EnemyKind = {
            id: 'draugr',
            name: 'Draugr',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: '',
            ability2: '',
            boss: false,
            elite: false
        }
        const enemy = { id: 'one', kindId: 'draugr', damage: 0, defeated: false }
        expect(attackDamage(enemy, draugr, multiShot?.total ?? 0, 1)).toBe(1)
        // Before Start resolution, no status has triggered: 2 per hit.
        expect(
            attackPrefills(withActive(hand, ['ultimate']), hand, undefined).cards[0]?.total
        ).toBe(2)
    })

    it('never fills a total under 0', () => {
        const hand = handOf(emptyProgress(), Maelling, [['class-0']])
        // Quick Shot deals 3; attack statuses of -4 leave 0.
        expect(
            attackPrefills(withActive(hand, ['class-0']), hand, statuses(-4)).cards[0]?.total
        ).toBe(0)
    })

    it('offers no card with no damage in the catalog, no catalog data, or empty slots', () => {
        const typed: Progress = {
            ...emptyProgress(),
            feats: emptyProgress().feats.map((feat) =>
                feat.slot === 'hero-2' ? { ...feat, customName: 'Iron Wall' } : feat
            )
        }
        // Shield Bash is an active Attack with no fixed damage; Iron Wall is not in the catalog,
        // so it has no slot to fill; Sacrifice has empty slots.
        const hand = handOf(typed, Volgr, [['hero-0'], ['hero-2'], ['hero-1']])
        expect(hand[1]?.card).toBeNull()
        const planning = withActive(hand, ['hero-0', 'hero-2'])
        expect(attackPrefills(planning, hand, statuses(2))).toEqual({ statuses: 2, cards: [] })
    })
})
