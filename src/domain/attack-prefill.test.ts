import { describe, expect, it } from 'vitest'
import { CLASS_FEATS, HERO_FEATS, type FeatCard } from '../data/feats'
import { CharacterName, RuneType } from '../enums'
import type {
    CampaignCharacter,
    Combat,
    EnemyKind,
    FeatCardId,
    FeatLevel,
    FeatSlot,
    HeroPlanning,
    Progress,
    StatusToken,
    StatusTotals
} from '../types'
import { attackPrefills, heroAttackPrefills } from './attack-prefill'
import { attackDamage } from './enemies'
import { newPlanning } from './combat'
import { featCardView, type FeatCardView } from './feat-deck'
import { emptyProgress } from './progress'

const {
    Agnarbork,
    Dora,
    Didre,
    Dorvid,
    Einar,
    Nanna,
    Hjalmar,
    Hjordis,
    Johrus,
    Maelling,
    Mell,
    Snorri,
    Tolgjar,
    Ulf,
    Valvoja,
    Volgr,
    Waldkarl,
    Yrvvi
} = CharacterName
const { Fire, Wild, Wind } = RuneType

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

/** A planning with the runes given on the slots of 1 card, in slot order. */
const withRunes = (hand: FeatCardView[], card: FeatCardId, runes: RuneType[]): HeroPlanning => ({
    ...newPlanning(
        'hero',
        'pick',
        hand.map((view) => view.id)
    ),
    onFeats: runes.map((type, slot) => ({ type, group: 1, on: { card, slot } }))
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
                    repeatCost: null,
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
                    repeatCost: null,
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
                repeatCost: null,
                damage: 6,
                adjust: false,
                hits: 1,
                total: 7
            }
        ])
    })

    it('fills the free option of Discharge, not the option paid with every Chronicle point', () => {
        const hand = handOf(emptyProgress(), CharacterName.Iona, [['hero-3']])
        // Discharge: 2 damage, or every Chronicle point for 5 damage. A card has 1 damage number,
        // so "Attack" offers the 2 damage; the players type 5 when they pay.
        expect(attackPrefills(withActive(hand, ['hero-3']), hand, statuses(0)).cards).toEqual([
            {
                id: 'hero-3',
                name: 'Discharge',
                damageText: '2 damage',
                cost: null,
                repeatCost: null,
                damage: 2,
                adjust: false,
                hits: 1,
                total: 2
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
            repeatCost: null,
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

    it('fills the damage of Demonic Flare, a card of 2 types, when it is used as an Attack', () => {
        const levels: [FeatLevel, string, number][] = [
            ['I', 'Demonic Flare', 2],
            ['II', 'Demonic Flare II', 3],
            ['Legendary', 'Legendary Demonic Flare', 4]
        ]
        for (const [level, name, damage] of levels) {
            const hand = handOf(leveled('hero-0', level), Johrus, [['hero-0']])
            const planning = withActive(hand, ['hero-0'])
            expect(attackPrefills(planning, hand, statuses(1)).cards).toEqual([
                {
                    id: 'hero-0',
                    name,
                    damageText: `${damage} damage`,
                    cost: null,
                    repeatCost: null,
                    damage,
                    adjust: false,
                    hits: 1,
                    total: damage + 1
                }
            ])
            // Not active: no prefill, as for any Attack card.
            expect(attackPrefills(withActive(hand, []), hand, statuses(1)).cards).toEqual([])
        }
    })

    it('fills the damage of Embattle, whose other option is a token, with no cost', () => {
        const hand = handOf(emptyProgress(), Didre, [['hero-2']])
        expect(attackPrefills(withActive(hand, ['hero-2']), hand, statuses(0)).cards).toEqual([
            {
                id: 'hero-2',
                name: 'Embattle',
                damageText: '3 damage',
                cost: null,
                repeatCost: null,
                damage: 3,
                adjust: false,
                hits: 1,
                total: 3
            }
        ])
    })

    it('fills the damage of Weak Spot, whose other option is a paid defeat, with no cost', () => {
        const hand = handOf(emptyProgress(), Einar, [['hero-1']])
        expect(attackPrefills(withActive(hand, ['hero-1']), hand, statuses(0)).cards).toEqual([
            {
                id: 'hero-1',
                name: 'Weak Spot',
                damageText: '3 damage',
                cost: null,
                repeatCost: null,
                damage: 3,
                adjust: false,
                hits: 1,
                total: 3
            }
        ])
    })

    it('fills the damage of Razor Strike and skips Wild Hit, a Skill that deals damage', () => {
        const hand = handOf(emptyProgress(), Hjordis, [['hero-2'], ['hero-3']])
        const cards = attackPrefills(
            withActive(hand, ['hero-2', 'hero-3']),
            hand,
            statuses(0)
        ).cards
        expect(cards.map((card) => [card.name, card.damage])).toEqual([['Razor Strike', 3]])
    })

    it('fills the base damage of Thirst Strike, not the paid extra', () => {
        const hand = handOf(emptyProgress(), Nanna, [['hero-1']])
        expect(attackPrefills(withActive(hand, ['hero-1']), hand, statuses(0)).cards).toEqual([
            {
                id: 'hero-1',
                name: 'Thirst Strike',
                damageText: '3 damage',
                cost: null,
                repeatCost: null,
                damage: 3,
                adjust: false,
                hits: 1,
                total: 3
            }
        ])
    })

    it('fills the damage of Combined Speed, whose Fast is an effect line, with no cost', () => {
        const hand = handOf(emptyProgress(), Ulf, [['hero-1']])
        const [card] = attackPrefills(withActive(hand, ['hero-1']), hand, statuses(0)).cards
        expect(card).toMatchObject({ name: 'Combined Speed', damage: 3, cost: null, total: 3 })
    })

    it('offers no prefill for a card of the Block type alone', () => {
        const hand = handOf(emptyProgress(), Dorvid, [['hero-3']])
        expect(attackPrefills(withActive(hand, ['hero-3']), hand, undefined).cards).toEqual([])
    })

    it('shows the repeat cost of Frenzy Strike at each level: 1 use fills the total', () => {
        const levels: [FeatLevel, string, number][] = [
            ['I', 'Frenzy Strike', 1],
            ['II', 'Frenzy Strike II', 2],
            ['Legendary', 'Legendary Frenzy Strike', 3]
        ]
        for (const [level, name, damage] of levels) {
            const hand = handOf(leveled('hero-3', level), Snorri, [['hero-3']])
            // Deal +1 attack counts in each use: each extra use is one more attack.
            expect(attackPrefills(withActive(hand, ['hero-3']), hand, statuses(1)).cards).toEqual([
                {
                    id: 'hero-3',
                    name,
                    damageText: `${damage} damage`,
                    cost: null,
                    repeatCost: '1 Chronicle point',
                    damage,
                    adjust: false,
                    hits: 1,
                    total: damage + 1
                }
            ])
        }
    })

    it('fills the base damage of Squeal Attack at each level, not the bonus of Sheik', () => {
        const levels: [FeatLevel, string, number][] = [
            ['I', 'Squeal Attack', 3],
            ['II', 'Squeal Attack II', 4],
            ['Legendary', 'Legendary Squeal Attack', 5]
        ]
        for (const [level, name, damage] of levels) {
            const hand = handOf(leveled('hero-1', level), Dora, [['hero-1']])
            expect(attackPrefills(withActive(hand, ['hero-1']), hand, statuses(0)).cards).toEqual([
                {
                    id: 'hero-1',
                    name,
                    damageText: `${damage} damage`,
                    cost: null,
                    repeatCost: null,
                    damage,
                    adjust: false,
                    hits: 1,
                    total: damage
                }
            ])
        }
    })

    it('fills the damage of Hysterical Attack with no cost: its paid option is not offered', () => {
        const levels: [FeatLevel, string, number][] = [
            ['I', 'Hysterical Attack', 3],
            ['II', 'Hysterical Attack II', 4],
            ['Legendary', 'Legendary Hysterical Attack', 6]
        ]
        for (const [level, name, damage] of levels) {
            const hand = handOf(leveled('hero-1', level), Tolgjar, [['hero-1']])
            expect(attackPrefills(withActive(hand, ['hero-1']), hand, statuses(-1)).cards).toEqual([
                {
                    id: 'hero-1',
                    name,
                    damageText: `${damage} damage`,
                    cost: null,
                    repeatCost: null,
                    damage,
                    adjust: false,
                    hits: 1,
                    total: damage - 1
                }
            ])
        }
    })

    it('fills the damage of Interruptive Strike at each level, as for any Attack card', () => {
        const levels: [FeatLevel, string, number][] = [
            ['I', 'Interruptive Strike', 4],
            ['II', 'Interruptive Strike II', 5],
            ['Legendary', 'Legendary Interruptive Strike', 6]
        ]
        for (const [level, name, damage] of levels) {
            const hand = handOf(leveled('hero-3', level), Hjalmar, [['hero-3']])
            expect(attackPrefills(withActive(hand, ['hero-3']), hand, statuses(0)).cards).toEqual([
                {
                    id: 'hero-3',
                    name,
                    damageText: `${damage} damage`,
                    cost: null,
                    repeatCost: null,
                    damage,
                    adjust: false,
                    hits: 1,
                    total: damage
                }
            ])
        }
    })

    it('fills the base damage of Swirl Strike at each level, not its paid damage to the others', () => {
        const levels: [FeatLevel, string, number][] = [
            ['I', 'Swirl Strike', 2],
            ['II', 'Swirl Strike II', 3],
            ['Legendary', 'Legendary Swirl Strike', 4]
        ]
        for (const [level, name, damage] of levels) {
            const hand = handOf(leveled('hero-2', level), Waldkarl, [['hero-2']])
            expect(attackPrefills(withActive(hand, ['hero-2']), hand, statuses(0)).cards).toEqual([
                {
                    id: 'hero-2',
                    name,
                    damageText: `${damage} damage`,
                    cost: null,
                    repeatCost: null,
                    damage,
                    adjust: false,
                    hits: 1,
                    total: damage
                }
            ])
        }
    })

    it('fills the base damage of Mold Strike at each level, not its health loss', () => {
        const levels: [FeatLevel, string, number][] = [
            ['I', 'Mold Strike', 4],
            ['II', 'Mold Strike II', 5],
            ['Legendary', 'Legendary Mold Strike', 6]
        ]
        for (const [level, name, damage] of levels) {
            const hand = handOf(leveled('hero-3', level), Valvoja, [['hero-3']])
            expect(attackPrefills(withActive(hand, ['hero-3']), hand, statuses(0)).cards).toEqual([
                {
                    id: 'hero-3',
                    name,
                    damageText: `${damage} damage`,
                    cost: null,
                    repeatCost: null,
                    damage,
                    adjust: false,
                    hits: 1,
                    total: damage
                }
            ])
        }
    })

    it('gives a repeat cost to no other card of the catalog', () => {
        const cards: FeatCard[] = [
            ...Object.values(HERO_FEATS).flatMap((hero) => hero.feats),
            ...Object.values(CLASS_FEATS).flatMap((cls) => cls?.feats ?? [])
        ]
            .flatMap((feat) => (feat ? [feat.I, feat.II, feat.Legendary] : []))
            .concat(
                Object.values(CLASS_FEATS).flatMap((cls) =>
                    (cls?.ultimates ?? []).filter((card): card is FeatCard => card !== null)
                )
            )
        const hand: FeatCardView[] = cards.map((card) => ({
            id: 'hero-0',
            name: card.name,
            level: 'I',
            card
        }))
        // Each card alone, every slot filled. Dodge and Shield Bash can be used again at Level II
        // and Legendary, but Dodge is a Block card and Shield Bash has no fixed damage: no prefill.
        const repeated = hand.flatMap((view) =>
            attackPrefills(withActive([view], ['hero-0']), [view], undefined)
                .cards.filter((prefill) => prefill.repeatCost !== null)
                .map((prefill) => prefill.name)
        )
        expect(repeated).toEqual(['Frenzy Strike', 'Frenzy Strike II', 'Legendary Frenzy Strike'])
    })

    it('fills the base damage of Corruptive Strike and Wipe Strike, not the paid bonus', () => {
        const levels: [FeatSlot, FeatLevel, string, number][] = [
            ['hero-2', 'I', 'Corruptive Strike', 3],
            ['hero-2', 'II', 'Corruptive Strike II', 3],
            ['hero-2', 'Legendary', 'Legendary Corruptive Strike', 4],
            ['hero-3', 'I', 'Wipe Strike', 3],
            ['hero-3', 'II', 'Wipe Strike II', 4],
            ['hero-3', 'Legendary', 'Legendary Wipe Strike', 5]
        ]
        for (const [slot, level, name, damage] of levels) {
            const hand = handOf(leveled(slot, level), Yrvvi, [[slot]])
            const cards = attackPrefills(withActive(hand, [slot]), hand, statuses(0)).cards
            expect(cards).toEqual([
                {
                    id: slot,
                    name,
                    damageText: `${damage} damage`,
                    cost: null,
                    repeatCost: null,
                    damage,
                    adjust: false,
                    hits: 1,
                    total: damage
                }
            ])
        }
    })

    it('gives a repeat cost to no other card of the catalog', () => {
        const cards: FeatCard[] = [
            ...Object.values(HERO_FEATS).flatMap((hero) => hero.feats),
            ...Object.values(CLASS_FEATS).flatMap((cls) => cls?.feats ?? [])
        ]
            .flatMap((feat) => (feat ? [feat.I, feat.II, feat.Legendary] : []))
            .concat(
                Object.values(CLASS_FEATS).flatMap((cls) =>
                    (cls?.ultimates ?? []).filter((card): card is FeatCard => card !== null)
                )
            )
        const hand: FeatCardView[] = cards.map((card) => ({
            id: 'hero-0',
            name: card.name,
            level: 'I',
            card
        }))
        // Each card alone, every slot filled. Dodge and Shield Bash can be used again at Level II
        // and Legendary, but Dodge is a Block card and Shield Bash has no fixed damage: no prefill.
        const repeated = hand.flatMap((view) =>
            attackPrefills(withActive([view], ['hero-0']), [view], undefined)
                .cards.filter((prefill) => prefill.repeatCost !== null)
                .map((prefill) => prefill.name)
        )
        expect(repeated).toEqual(['Frenzy Strike', 'Frenzy Strike II', 'Legendary Frenzy Strike'])
    })

    it('adds the bonus of Gust Strike for each Wind or Wild rune on its slots', () => {
        const hand = handOf(emptyProgress(), Mell, [['hero-3']])
        const cases: [RuneType[], number, number][] = [
            [[Fire, Fire], 0, 0],
            [[Wind, Fire], 1, 0],
            [[Wind, Wind], 2, 0],
            [[Wild, Fire], 0, 1],
            [[Wild, Wild], 0, 2],
            [[Wind, Wild], 1, 1]
        ]
        for (const [runes, winds, wilds] of cases)
            // Gust Strike deals 2, +1 per Wind or Wild rune, and Deal +1 attack triggered.
            expect(
                attackPrefills(withRunes(hand, 'hero-3', runes), hand, statuses(1)).cards
            ).toEqual([
                {
                    id: 'hero-3',
                    name: 'Gust Strike',
                    damageText: '2 damage',
                    cost: null,
                    repeatCost: null,
                    bonus: {
                        kind: 'rune',
                        rune: Wind,
                        runes: winds,
                        wild: wilds,
                        damage: winds + wilds
                    },
                    damage: 2,
                    adjust: false,
                    hits: 1,
                    total: 2 + winds + wilds + 1
                }
            ])
    })

    it('adds +2 per Wind or Wild rune on Legendary Gust Strike: 3 runes on its 3 slots', () => {
        const hand = handOf(leveled('hero-3', 'Legendary'), Mell, [['hero-3']])
        const [gust] = attackPrefills(
            withRunes(hand, 'hero-3', [Wind, Wild, Wind]),
            hand,
            undefined
        ).cards
        // 3 damage, +2 for each of the 3 runes (2 Wind, 1 Wild): 9.
        expect(gust).toMatchObject({
            name: 'Legendary Gust Strike',
            damage: 3,
            bonus: { kind: 'rune', rune: Wind, runes: 2, wild: 1, damage: 6 },
            total: 9
        })
        // Gust Strike II keeps +1 per rune: 3 + 2.
        const two = handOf(leveled('hero-3', 'II'), Mell, [['hero-3']])
        expect(
            attackPrefills(withRunes(two, 'hero-3', [Wild, Wind]), two, undefined).cards[0]?.total
        ).toBe(5)
    })

    it('counts no rune of another card for Gust Strike', () => {
        const hand = handOf(emptyProgress(), Mell, [['hero-3'], ['class-0']])
        // Crush, active too, holds a Wind and a Wild rune: they are not on Gust Strike.
        const planning: HeroPlanning = {
            ...withRunes(hand, 'hero-3', [Fire, Wind]),
            onFeats: [
                ...withRunes(hand, 'hero-3', [Fire, Wind]).onFeats,
                ...withRunes(hand, 'class-0', [Wild, Wind]).onFeats
            ]
        }
        expect(
            attackPrefills(planning, hand, undefined).cards.map((card) => [card.name, card.total])
        ).toEqual([
            ['Gust Strike', 3],
            ['Crush', 4]
        ])
    })

    it('gives a rune bonus to no other card of the catalog', () => {
        const cards: FeatCard[] = [
            ...Object.values(HERO_FEATS).flatMap((hero) => hero.feats),
            ...Object.values(CLASS_FEATS).flatMap((cls) => cls?.feats ?? [])
        ]
            .flatMap((feat) => (feat ? [feat.I, feat.II, feat.Legendary] : []))
            .concat(
                Object.values(CLASS_FEATS).flatMap((cls) =>
                    (cls?.ultimates ?? []).filter((card): card is FeatCard => card !== null)
                )
            )
        expect(cards.filter((card) => card.values?.runeBonus).map((card) => card.name)).toEqual([
            'Gust Strike',
            'Gust Strike II',
            'Legendary Gust Strike'
        ])
    })

    it('adds the Weakness Strike bonus with 2 or more negative status tokens, at each level', () => {
        const levels: [FeatLevel, string, number, number][] = [
            ['I', 'Weakness Strike', 3, 2],
            ['II', 'Weakness Strike II', 4, 2],
            ['Legendary', 'Legendary Weakness Strike', 5, 3]
        ]
        const healthDown: StatusToken = { aspect: 'health', side: 'negative' }
        const defenseDown: StatusToken = { aspect: 'defense', side: 'negative' }
        const attackUp: StatusToken = { aspect: 'attack', side: 'positive' }
        for (const [level, name, damage, bonus] of levels) {
            const hand = handOf(leveled('hero-1', level), Agnarbork, [['hero-1']])
            const planning = withActive(hand, ['hero-1'])
            const prefill = (tokens: number, added: number) => ({
                id: 'hero-1',
                name,
                damageText: `${damage} damage`,
                cost: null,
                repeatCost: null,
                bonus: { kind: 'token', side: 'negative', atLeast: 2, tokens, damage: added },
                damage,
                adjust: false,
                hits: 1,
                // Deal +1 attack triggered.
                total: damage + added + 1
            })
            // 1 negative token: no bonus. The positive token does not count.
            expect(
                attackPrefills(planning, hand, statuses(1), [healthDown, attackUp]).cards
            ).toEqual([prefill(1, 0)])
            // 2 negative tokens: the bonus of the card.
            expect(
                attackPrefills(planning, hand, statuses(1), [healthDown, defenseDown]).cards
            ).toEqual([prefill(2, bonus)])
            // 3, a full track: the same bonus.
            expect(
                attackPrefills(planning, hand, statuses(1), [healthDown, defenseDown, healthDown])
                    .cards
            ).toEqual([prefill(3, bonus)])
        }
    })

    it('gives a status token bonus to no other card of the catalog', () => {
        const cards: FeatCard[] = [
            ...Object.values(HERO_FEATS).flatMap((hero) => hero.feats),
            ...Object.values(CLASS_FEATS).flatMap((cls) => cls?.feats ?? [])
        ]
            .flatMap((feat) => (feat ? [feat.I, feat.II, feat.Legendary] : []))
            .concat(
                Object.values(CLASS_FEATS).flatMap((cls) =>
                    (cls?.ultimates ?? []).filter((card): card is FeatCard => card !== null)
                )
            )
        const views: FeatCardView[] = cards.map((card) => ({
            id: 'hero-0',
            name: card.name,
            level: 'I',
            card
        }))
        const withBonus = views.flatMap((view) =>
            attackPrefills(withActive([view], ['hero-0']), [view], undefined)
                .cards.filter((prefill) => prefill.bonus?.kind === 'token')
                .map((prefill) => prefill.name)
        )
        expect(withBonus).toEqual([
            'Weakness Strike',
            'Weakness Strike II',
            'Legendary Weakness Strike'
        ])
    })

    it('has no bonus field for a card with no bonus, and one kind of bonus otherwise', () => {
        const plain = handOf(emptyProgress(), Maelling, [['class-0']])
        const [crush] = attackPrefills(withActive(plain, ['class-0']), plain, undefined).cards
        expect(crush && 'bonus' in crush).toBe(false)
        const gust = handOf(leveled('hero-3', 'I'), Mell, [['hero-3']])
        const [rune] = attackPrefills(withActive(gust, ['hero-3']), gust, undefined).cards
        expect(rune?.bonus?.kind).toBe('rune')
        const weakness = handOf(leveled('hero-1', 'I'), Agnarbork, [['hero-1']])
        const [token] = attackPrefills(withActive(weakness, ['hero-1']), weakness, undefined).cards
        expect(token?.bonus?.kind).toBe('token')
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

describe('heroAttackPrefills', () => {
    const hero = (
        id: string,
        template: CharacterName,
        progress: Progress,
        statusTokens: StatusToken[] = []
    ) => ({ id, template, progress, statuses: statusTokens }) as CampaignCharacter

    it('offers the active Attack cards of the hero asked, at hand level, with that hero statuses', () => {
        // Volgr has Crush active and attack statuses +1; Maelling has Quick Shot II active and -1.
        const volgrHand = handOf(emptyProgress(), Volgr, [['class-0']])
        const maellingHand = handOf(leveled('class-0', 'Legendary'), Maelling, [['class-0', 'II']])
        const combat: Combat = {
            id: 'region',
            number: 1,
            heroes: [
                { ...withActive(volgrHand, ['class-0']), characterId: 'volgr' },
                {
                    ...withActive(maellingHand, ['class-0']),
                    characterId: 'maelling',
                    featLevels: { 'class-0': 'II' }
                }
            ],
            resolution: [
                {
                    characterId: 'volgr',
                    zone: 'positive',
                    heroCardMiss: false,
                    statuses: statuses(1)
                },
                {
                    characterId: 'maelling',
                    zone: 'negative',
                    heroCardMiss: false,
                    statuses: statuses(-1)
                }
            ]
        }
        const volgr = hero('volgr', Volgr, emptyProgress())
        const maelling = hero('maelling', Maelling, leveled('class-0', 'Legendary'))
        expect(heroAttackPrefills(combat, volgr)).toEqual(
            attackPrefills(combat.heroes[0] ?? withActive([], []), volgrHand, statuses(1))
        )
        expect(heroAttackPrefills(combat, volgr).cards.map((card) => card.name)).toEqual(['Crush'])
        // Quick Shot II deals 4, minus 1: 3.
        expect(heroAttackPrefills(combat, maelling)).toEqual({
            statuses: -1,
            cards: [expect.objectContaining({ name: 'Quick Shot II', total: 3 })]
        })
        // Before Start resolution, no status counts.
        const { resolution: _resolution, ...planning } = combat
        expect(heroAttackPrefills(planning, maelling).statuses).toBe(0)
    })

    it('counts the negative status tokens on the dashboard of the hero for Weakness Strike', () => {
        const hand = handOf(emptyProgress(), Agnarbork, [['hero-1']])
        const combat: Combat = {
            id: 'region',
            number: 1,
            heroes: [{ ...withActive(hand, ['hero-1']), characterId: 'agnarbork' }]
        }
        const negative: StatusToken[] = [
            { aspect: 'attack', side: 'negative' },
            { aspect: 'health', side: 'negative' }
        ]
        // Before Start resolution: no attack status, but the tokens on the track count. The
        // negative attack token has not triggered: only the bonus moves the total.
        expect(
            heroAttackPrefills(combat, hero('agnarbork', Agnarbork, emptyProgress(), negative))
                .cards[0]?.total
        ).toBe(5)
        expect(
            heroAttackPrefills(
                combat,
                hero('agnarbork', Agnarbork, emptyProgress(), negative.slice(1))
            ).cards[0]?.total
        ).toBe(3)
    })

    it('offers nothing for a hero who is not in the combat', () => {
        const combat: Combat = { id: 'region', number: 1, heroes: [] }
        expect(heroAttackPrefills(combat, hero('ulf', Volgr, emptyProgress()))).toEqual({
            statuses: 0,
            cards: []
        })
    })
})
