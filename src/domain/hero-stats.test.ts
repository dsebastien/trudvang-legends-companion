import { describe, expect, it } from 'vitest'
import { HERO_FEATS, type FeatCard } from '../data/feats'
import { HERO_MAX_HEALTH } from '../data/health'
import { Box, CharacterName, RuneType } from '../enums'
import { DEFAULT_CHARACTERS } from '../k'
import {
    blockOf,
    damageOf,
    givesChronicle,
    heals,
    heroRows,
    OVERALL_WEIGHTS,
    overallOf,
    heroesOfBoxes,
    roleOf,
    sortRows,
    type HeroRow
} from './hero-stats'

const card = (effects: string[], values: FeatCard['values'] = {}): FeatCard => ({
    name: 'Test',
    type: 'Skill',
    slots: [],
    values: { ...values, effects }
})

const row = (name: CharacterName, level: 'I' | 'II' | 'Legendary' = 'I'): HeroRow => {
    const found = heroRows(level).find((item) => item.name === name)
    if (!found) throw new Error(`${name} has no row`)
    return found
}

const numbers = (name: CharacterName, level: 'I' | 'II' | 'Legendary' = 'I') => {
    const stats = row(name, level).stats
    if (!stats) throw new Error(`${name} has no data`)
    const { maxHealth, damage, block, fast, healing, chronicle, role } = stats
    return { maxHealth, damage, block, fast, healing, chronicle, role }
}

describe('the matcher of healing', () => {
    it.each([
        'Gain 2 health',
        'If it is Earth or Wind: gain 1 health',
        'With 2 or more negative status tokens: gain 2 health',
        '1 Chronicle point: +1 health',
        'Heal any 1 hero by 2',
        'Any 1 hero gains 3 health and may put 1 discarded feat card on top of their feat deck',
        'Boost 1 Attack (2 more damage), 1 Block (2 more block) and 1 Skill (2 more health)'
    ])('counts "%s"', (line) => {
        expect(heals(card([line]))).toBe(true)
    })

    it.each([
        'Lose 1 health',
        'Any 1 hero can lose 1 health to gain 1 positive attack token',
        'Gain 1 negative health token',
        'Each hero gains 1 positive health token',
        'Set the health of the hero to 5',
        'At 6 health or fewer: +3 damage',
        'Gain 2 Chronicle points'
    ])('leaves out "%s"', (line) => {
        expect(heals(card([line]))).toBe(false)
    })

    it('counts a card once when 2 lines match, and not a card with no lines', () => {
        expect(heals(card(['Gain 1 health', 'Heal any 1 hero by 2']))).toBe(true)
        expect(heals({ name: 'Bare', type: 'Attack', slots: [] })).toBe(false)
    })
})

describe('the matcher of Chronicle points', () => {
    it.each([
        'Gain 1 Chronicle point',
        'Gain 3 Chronicle points',
        'If all damage is blocked: gain 1 Chronicle point and 1 health',
        'If 3 or more Dark runes on your Miss track: +1 Chronicle point',
        'Give any 1 hero 2 Chronicle points',
        'Any 1 hero gains 2 Chronicle points and may reorder their status tokens',
        'You and another hero gain 1 Chronicle point',
        'A token pushed off the track pays 2 Chronicle points',
        'Any 1 hero trades 1 positive status token for 2 Chronicle points',
        'Top card of the feat deck to the discard pile: if a Block, gain 2 positive defense tokens and 1 Chronicle point',
        '1 Chronicle point per free slot on your status track'
    ])('counts "%s"', (line) => {
        expect(givesChronicle(card([line]))).toBe(true)
    })

    it.each([
        '1 Chronicle point: +3 damage',
        'Or 2 Chronicle points: any 1 hero gains 1 positive health token',
        'Pay 2 Chronicle points: gain 1 more positive Chronicle token yourself',
        'Give any 1 hero 1 positive Chronicle token',
        'Gain 1 positive Chronicle token and refresh both guards',
        'Spend 1 Chronicle point for 1 positive attack token',
        'Lose 2 Chronicle points or 2 health',
        '2 Chronicle points: gain 1 positive defense token',
        '1 Chronicle point and 1 positive status token (discarded): +2 damage',
        'Pay 1 Chronicle point and exhaust a guard: 1 positive attack token'
    ])('leaves out "%s"', (line) => {
        expect(givesChronicle(card([line]))).toBe(false)
    })
})

describe('the damage and the block of a card', () => {
    it('multiplies the damage by the times it is dealt', () => {
        expect(damageOf(card([], { damage: 2, times: 2 }))).toBe(4)
        expect(damageOf(card([], { damage: 3 }))).toBe(3)
    })

    it('counts the damage and the block of a card with 2 types', () => {
        const flare = { ...card([], { damage: 2, block: 2 }), alsoType: 'Block' as const }
        expect([damageOf(flare), blockOf(flare)]).toEqual([2, 2])
    })

    it('adds nothing for a card with no number, even in a choice', () => {
        const choice = card(['Gain 1 health'], { inChoice: true })
        expect([damageOf(choice), blockOf(choice)]).toEqual([0, 0])
        expect(damageOf(card([], { damage: 5, inChoice: true }))).toBe(5)
    })
})

describe('the stats of the heroes, pinned from their cards', () => {
    it('Yrvvi, a damage hero, at each level', () => {
        const base = { maxHealth: 10, block: 0, fast: 0, healing: 0, chronicle: 1, role: 'damage' }
        expect(numbers(CharacterName.Yrvvi, 'I')).toEqual({ ...base, damage: 6 })
        expect(numbers(CharacterName.Yrvvi, 'II')).toEqual({ ...base, damage: 7 })
        expect(numbers(CharacterName.Yrvvi, 'Legendary')).toEqual({ ...base, damage: 9 })
    })

    it('Hjalmar, a defense hero, at each level', () => {
        const base = { maxHealth: 11, fast: 1, healing: 1, chronicle: 1, role: 'defense' }
        expect(numbers(CharacterName.Hjalmar, 'I')).toEqual({ ...base, damage: 4, block: 2 })
        expect(numbers(CharacterName.Hjalmar, 'II')).toEqual({ ...base, damage: 5, block: 3 })
        expect(numbers(CharacterName.Hjalmar, 'Legendary')).toEqual({
            ...base,
            damage: 6,
            block: 4
        })
    })

    it('Njord, a support hero, at each level', () => {
        const base = { maxHealth: 9, block: 0, fast: 1, healing: 2, chronicle: 1, role: 'support' }
        expect(numbers(CharacterName.Njord, 'I')).toEqual({ ...base, damage: 2 })
        expect(numbers(CharacterName.Njord, 'II')).toEqual({ ...base, damage: 3 })
        expect(numbers(CharacterName.Njord, 'Legendary')).toEqual({ ...base, damage: 4 })
    })

    it('counts the 3 Chronicle point cards of Lydana and the 2 Attacks of Johrus together', () => {
        expect(numbers(CharacterName.Lydana).chronicle).toBe(3)
        const johrus = numbers(CharacterName.Johrus)
        expect([johrus.damage, johrus.block, johrus.fast]).toEqual([6, 2, 1])
    })

    it('shows the share of each rune type of the starting bag', () => {
        const shares = row(CharacterName.Lydana).stats?.shares
        // Lydana: 5 Dark, 3 Water, 2 Earth, 3 Wind, 2 Fire, no Wild: 15 runes.
        expect(shares?.[RuneType.Dark]).toBeCloseTo(5 / 15)
        expect(shares?.[RuneType.Water]).toBeCloseTo(3 / 15)
        expect(shares?.[RuneType.Wild]).toBe(0)
        const total = Object.values(shares ?? {}).reduce((sum, share) => sum + share, 0)
        expect(total).toBeCloseTo(1)
    })

    it('has 5 Dark runes of 15 in every starting bag', () => {
        for (const item of heroRows('I')) expect(item.stats?.shares.Dark).toBeCloseTo(5 / 15)
    })

    it('reads the max health of the catalog', () => {
        for (const item of heroRows('I'))
            expect(item.stats?.maxHealth).toBe(HERO_MAX_HEALTH[item.name])
    })

    it('has a row for every hero of the roster, in the order of the roster', () => {
        expect(heroRows('I').map((item) => item.name)).toEqual(
            DEFAULT_CHARACTERS.map((hero) => hero.name)
        )
    })
})

describe('the role and the scores', () => {
    it('scales each score from 0 to 1 over the roster with data', () => {
        for (const level of ['I', 'II', 'Legendary'] as const) {
            const scores = heroRows(level).flatMap((item) =>
                item.stats ? Object.values(item.stats.scores) : []
            )
            expect(Math.min(...scores)).toBe(0)
            expect(Math.max(...scores)).toBe(1)
        }
        const roles = ['damage', 'defense', 'support'] as const
        for (const role of roles) {
            const values = heroRows('I').map((item) => item.stats?.scores[role] ?? 0)
            expect([Math.min(...values), Math.max(...values)]).toEqual([0, 1])
        }
    })

    it('takes the largest score as the role and breaks a tie damage, defense, support', () => {
        expect(roleOf({ damage: 0.2, defense: 0.9, support: 0.5 })).toBe('defense')
        expect(roleOf({ damage: 0.2, defense: 0.4, support: 0.9 })).toBe('support')
        expect(roleOf({ damage: 0.5, defense: 0.5, support: 0.5 })).toBe('damage')
        expect(roleOf({ damage: 0.1, defense: 0.5, support: 0.5 })).toBe('defense')
    })

    it('can change the role of a hero with the level', () => {
        expect(row(CharacterName.Briya, 'I').stats?.role).toBe('defense')
        expect(row(CharacterName.Briya, 'Legendary').stats?.role).toBe('damage')
    })
})

describe('Strong at', () => {
    it('names the 2 best measures in plain words', () => {
        expect(row(CharacterName.Hjalmar).stats?.strongAt).toEqual([
            'most health',
            'many Fast cards'
        ])
        expect(row(CharacterName.Njord).stats?.strongAt).toEqual([
            'most healing',
            'many Fast cards'
        ])
        expect(row(CharacterName.Yrvvi, 'II').stats?.strongAt).toEqual(['high damage'])
    })

    it('says "most" only when at most 3 heroes share the top value', () => {
        // 3 heroes share the max health 11, 4 or more share the top block.
        expect(row(CharacterName.Didre, 'II').stats?.strongAt).toContain('most damage')
        expect(row(CharacterName.Didre).stats?.strongAt.join()).not.toContain('block')
        for (const level of ['I', 'II', 'Legendary'] as const)
            for (const item of heroRows(level)) {
                const stats = item.stats
                if (!stats) continue
                for (const phrase of stats.strongAt.filter((text) => text.startsWith('most'))) {
                    const measure = phrase.includes('health')
                        ? 'maxHealth'
                        : phrase.includes('block')
                          ? 'block'
                          : phrase.includes('damage')
                            ? 'damage'
                            : phrase.includes('healing')
                              ? 'healing'
                              : phrase.includes('Chronicle')
                                ? 'chronicle'
                                : 'fast'
                    const sharing = heroRows(level).filter(
                        (other) => other.stats?.[measure] === stats[measure]
                    )
                    expect(sharing.length).toBeLessThanOrEqual(3)
                }
            }
    })

    it('names nothing a hero shares with more than a quarter of the roster', () => {
        // About 15 heroes share a block of 2 at Level I: Ulf has no other strength.
        expect(row(CharacterName.Ulf).stats?.strongAt).toEqual([])
    })

    it('never names a measure that is 0', () => {
        for (const item of heroRows('I')) {
            const stats = item.stats
            if (stats?.block === 0) expect(stats.strongAt.join()).not.toContain('block')
            if (stats?.healing === 0) expect(stats.strongAt.join()).not.toContain('healing')
        }
    })
})

const withoutNjord = Object.fromEntries(
    Object.entries(HERO_FEATS).filter(([name]) => name !== CharacterName.Njord.toString())
)

describe('a hero with no card data', () => {
    const catalog = {
        roster: DEFAULT_CHARACTERS,
        health: HERO_MAX_HEALTH,
        feats: withoutNjord
    }

    it('shows as no data and stays out of the scales and the ranks', () => {
        const rows = heroRows('I', catalog)
        expect(rows.find((item) => item.name === CharacterName.Njord)?.stats).toBeNull()
        // Njord held the top of the support and the Fast count: Hjalmar takes them now.
        const hjalmar = rows.find((item) => item.name === CharacterName.Hjalmar)
        expect(hjalmar?.stats?.scores.support).toBe(1)
    })

    it('shows as no data for a missing max health too', () => {
        const rows = heroRows('I', { ...catalog, health: {} })
        expect(rows.every((item) => item.stats === null)).toBe(true)
    })
})

describe('the overall score and rank', () => {
    const rows = heroRows('I')
    const statsOf = (name: CharacterName) => {
        const stats = row(name).stats
        if (!stats) throw new Error(`${name} has no data`)
        return stats
    }

    it('pins the weights', () => {
        expect(OVERALL_WEIGHTS).toEqual({
            damage: 2,
            block: 2,
            health: 1,
            healing: 1,
            chronicle: 1,
            fast: 1
        })
    })

    it('sums the scaled measures with the weights', () => {
        expect(
            overallOf({ damage: 1, block: 0.5, health: 0, healing: 1, chronicle: 0, fast: 0.5 })
        ).toBe(2 + 1 + 0 + 1 + 0 + 0.5)
        expect(
            overallOf({ damage: 0, block: 0, health: 0, healing: 0, chronicle: 0, fast: 0 })
        ).toBe(0)
        expect(
            overallOf({ damage: 1, block: 1, health: 1, healing: 1, chronicle: 1, fast: 1 })
        ).toBe(8)
    })

    it('gives every hero with data a score from 0 to 8 and the top rank to the best score', () => {
        const scored = rows.flatMap((item) => (item.stats ? [item.stats] : []))
        for (const stats of scored) {
            expect(stats.overall).toBeGreaterThanOrEqual(0)
            expect(stats.overall).toBeLessThanOrEqual(8)
        }
        const best = Math.max(...scored.map((stats) => stats.overall))
        for (const stats of scored) {
            expect(stats.rank).toBe(
                1 + scored.filter((other) => other.overall > stats.overall).length
            )
            expect(stats.rank === 1).toBe(stats.overall === best)
        }
    })

    it('orders a few heroes: a damage and block hero over a pure support hero', () => {
        expect(statsOf(CharacterName.Hjalmar).overall).toBeGreaterThan(
            statsOf(CharacterName.Njord).overall
        )
        expect(statsOf(CharacterName.Hjalmar).rank).toBeLessThan(statsOf(CharacterName.Njord).rank)
    })

    it('leaves no rank to a hero with no data', () => {
        const again = heroRows('I', {
            roster: DEFAULT_CHARACTERS,
            health: HERO_MAX_HEALTH,
            feats: withoutNjord
        })
        expect(again.find((item) => item.name === CharacterName.Njord)?.stats).toBeNull()
    })

    it('sorts on the rank, 1 first when ascending, no data at the end', () => {
        const up = sortRows(rows, 'rank', 'ascending')
        expect(up[0]?.stats?.rank).toBe(1)
        const down = sortRows(rows, 'rank', 'descending')
        expect(down[0]?.stats?.rank).toBe(Math.max(...rows.map((item) => item.stats?.rank ?? 0)))
    })
})

describe('ranks and float noise', () => {
    // Hero 1 scores 2 x 1/3 + 11 health, hero 2 scores 2 x 5/6 + 8 health: the same score from
    // different measures, which two floats do not reach exactly.
    const heroes = DEFAULT_CHARACTERS.filter((hero) => hero.runes).slice(0, 3)
    const [one, two, three] = heroes
    const feat = (values: FeatCard['values']) => {
        const level = { name: 'Test', type: 'Attack' as const, slots: [], values }
        return { I: level, II: level, Legendary: level }
    }
    const feats = (damage: number, block: number) => ({
        feats: [feat({ damage, block }), feat({}), feat({}), feat({})]
    })
    const catalog = {
        roster: heroes,
        health: { [one?.name ?? '']: 11, [two?.name ?? '']: 8, [three?.name ?? '']: 9 },
        feats: {
            [one?.name ?? '']: feats(0, 1),
            [two?.name ?? '']: feats(5, 0),
            [three?.name ?? '']: feats(6, 3)
        }
    }

    it('shares a rank between two heroes with the same score from different measures', () => {
        const rows = heroRows('I', catalog)
        const [first, second] = rows.map((item) => item.stats)
        expect(first?.overall).toBe(second?.overall)
        expect(first?.rank).toBe(second?.rank)
    })
})

describe('sorting', () => {
    const rows = heroRows('I')
    const names = (sorted: HeroRow[]) => sorted.map((item) => item.name)

    it('sorts a number both ways, with ties in the order of the roster', () => {
        const high = sortRows(rows, 'damage', 'descending')
        expect(names(high).slice(0, 4)).toEqual(['Yrvvi', 'Tolgjar', 'Didre', 'Johrus'])
        const low = sortRows(rows, 'damage', 'ascending')
        expect(names(low).slice(0, 3)).toEqual(['Felerion', 'Mordhan', 'Sigge'])
    })

    it('sorts a text both ways', () => {
        expect(names(sortRows(rows, 'hero', 'ascending'))[0]).toBe('Agnarbork')
        expect(names(sortRows(rows, 'hero', 'descending'))[0]).toBe('Yrvvi')
    })

    it('sorts a share of runes', () => {
        const most = sortRows(rows, 'share-Wild', 'descending')[0]
        expect(most?.stats?.shares.Wild).toBe(
            Math.max(...rows.map((item) => item.stats?.shares.Wild ?? 0))
        )
    })

    it('sorts the box in the order of the roster and the role as damage, defense, support', () => {
        expect(sortRows(rows, 'box', 'ascending')[0]?.box).toBe('Core box')
        expect(sortRows(rows, 'role', 'ascending')[0]?.stats?.role).toBe('damage')
        expect(sortRows(rows, 'role', 'descending')[0]?.stats?.role).toBe('support')
    })

    it('keeps a hero with no data at the end both ways', () => {
        const withGap = heroRows('I', {
            roster: DEFAULT_CHARACTERS,
            health: HERO_MAX_HEALTH,
            feats: withoutNjord
        })
        expect(sortRows(withGap, 'health', 'ascending').at(-1)?.name).toBe('Njord')
        expect(sortRows(withGap, 'health', 'descending').at(-1)?.name).toBe('Njord')
    })

    describe('over a list of heroes', () => {
        const catalog = {
            roster: DEFAULT_CHARACTERS,
            health: HERO_MAX_HEALTH,
            feats: HERO_FEATS
        }
        const core = heroesOfBoxes([Box.Core])

        it('keeps the heroes of the chosen boxes, in the order of the roster', () => {
            expect(core.length).toBeGreaterThan(0)
            expect(core.length).toBeLessThan(DEFAULT_CHARACTERS.length)
            expect(core.every((hero) => hero.box === Box.Core)).toBe(true)
            expect(heroesOfBoxes(Object.values(Box))).toEqual(DEFAULT_CHARACTERS)
        })

        it('has a row for each hero of the list only', () => {
            expect(heroRows('I', catalog, core).map((item) => item.name)).toEqual(
                core.map((hero) => hero.name)
            )
        })

        it('scales the scores over the list: its lowest hero is at 0 and its highest at 1', () => {
            for (const role of ['damage', 'defense', 'support'] as const) {
                const values = heroRows('I', catalog, core).map(
                    (item) => item.stats?.scores[role] ?? 0
                )
                expect(Math.min(...values)).toBe(0)
                expect(Math.max(...values)).toBe(1)
            }
        })

        it('ranks and scores the overall over the list only, from rank 1', () => {
            const rows = heroRows('I', catalog, core)
            const ranks = rows.flatMap((item) => (item.stats ? [item.stats.rank] : []))
            const overalls = rows.flatMap((item) => (item.stats ? [item.stats.overall] : []))
            expect(Math.min(...ranks)).toBe(1)
            expect(Math.max(...ranks)).toBeLessThanOrEqual(ranks.length)
            // The best score of the list gets the full weight of every measure it tops.
            expect(Math.max(...overalls)).toBeLessThanOrEqual(
                Object.values(OVERALL_WEIGHTS).reduce((a, b) => a + b, 0)
            )
            // Each rank is 1 plus the count of heroes of the list with a higher score.
            for (const item of rows) {
                if (!item.stats) continue
                const { overall } = item.stats
                expect(item.stats.rank).toBe(1 + overalls.filter((other) => other > overall).length)
            }
            // The overall of a hero differs from its overall among the whole roster.
            const whole = heroRows('I')
            const differs = rows.some(
                (item) =>
                    item.stats?.overall !== whole.find((w) => w.name === item.name)?.stats?.overall
            )
            expect(differs).toBe(true)
        })

        it('gives the whole roster when no list is given', () => {
            expect(heroRows('I', catalog)).toEqual(heroRows('I'))
        })
    })
})
