import { describe, expect, it } from 'vitest'
import { Box, RuneType } from '../enums'
import { heroesOfBoxes, heroRows, type HeroRole, type HeroRow } from './hero-stats'
import { mainRuneOf, partyCombos } from './hero-combos'

const shares = (main: RuneType) =>
    ({
        [RuneType.Wild]: 0,
        [RuneType.Earth]: 0,
        [RuneType.Fire]: 0,
        [RuneType.Water]: 0,
        [RuneType.Wind]: 0,
        [RuneType.Dark]: 5 / 15,
        [main]: 6 / 15
    }) as Record<RuneType, number>

const row = (
    name: string,
    heroClass: string | null,
    role: HeroRole,
    main: RuneType,
    overall: number
): HeroRow => ({
    name: name as unknown as HeroRow['name'],
    box: Box.Core,
    heroClass,
    stats: { shares: shares(main), role, overall } as HeroRow['stats']
})

describe('mainRuneOf', () => {
    it('takes the largest share that is not Dark', () => {
        expect(
            mainRuneOf({
                ...shares(RuneType.Water),
                [RuneType.Dark]: 0.9
            })
        ).toBe(RuneType.Water)
    })

    it('breaks a tie in the rune order of the app and counts Wild as a type', () => {
        const tie = { ...shares(RuneType.Fire), [RuneType.Earth]: 6 / 15 }
        expect(mainRuneOf(tie)).toBe(RuneType.Earth)
        expect(mainRuneOf(shares(RuneType.Wild))).toBe(RuneType.Wild)
    })
})

describe('partyCombos', () => {
    it('never puts 2 heroes of one class together', () => {
        const rows = [
            row('A', 'Bard', 'damage', RuneType.Fire, 5),
            row('B', 'Bard', 'defense', RuneType.Water, 5),
            row('C', 'Rogue', 'support', RuneType.Wind, 1)
        ]
        const combos = partyCombos(rows)
        const names = combos[2].map((party) => party.heroes.map((hero) => hero.name).join('+'))
        expect(names).toEqual(['A+C'])
        expect(combos[3]).toEqual([])
    })

    it('lets a hero with no class join any party, twice', () => {
        const rows = [
            row('M1', null, 'damage', RuneType.Fire, 1),
            row('M2', null, 'defense', RuneType.Water, 1)
        ]
        expect(partyCombos(rows)[2]).toHaveLength(1)
    })

    it('needs a damage hero and a defense or support hero', () => {
        const rows = [
            row('A', 'Bard', 'damage', RuneType.Fire, 1),
            row('B', 'Rogue', 'damage', RuneType.Water, 1),
            row('C', 'Warrior', 'support', RuneType.Wind, 1),
            row('D', 'Ranger', 'defense', RuneType.Earth, 1)
        ]
        const combos = partyCombos(rows, 50)
        const all = combos[2].map((party) => party.heroes.map((hero) => hero.name).join('+'))
        expect(all.sort()).toEqual(['A+C', 'A+D', 'B+C', 'B+D'])
        // 'A+B' (2 damage) and 'C+D' (no damage) are out.
    })

    it('ranks by rune types, then roles, then the sum of the scores', () => {
        const rows = [
            row('A', 'Bard', 'damage', RuneType.Fire, 1),
            row('B', 'Rogue', 'defense', RuneType.Fire, 9),
            row('C', 'Warrior', 'support', RuneType.Water, 1),
            row('D', 'Ranger', 'defense', RuneType.Water, 1)
        ]
        const names = partyCombos(rows)[2].map((party) =>
            party.heroes.map((hero) => hero.name).join('+')
        )
        // 2 rune types first (A+C, A+D), the higher sum of scores is equal, so row order; then 1 rune type.
        expect(names).toEqual(['A+C', 'A+D', 'A+B'])
        const roles = partyCombos([
            row('A', 'Bard', 'damage', RuneType.Fire, 1),
            row('B', 'Rogue', 'damage', RuneType.Water, 1),
            row('C', 'Warrior', 'defense', RuneType.Wind, 1),
            row('D', 'Ranger', 'support', RuneType.Earth, 1)
        ])[3].map((party) => party.roles)
        expect(roles).toEqual([...roles].sort((a, b) => b - a))
        const sums = partyCombos([
            row('A', 'Bard', 'damage', RuneType.Fire, 1),
            row('B', 'Rogue', 'defense', RuneType.Water, 3),
            row('C', 'Warrior', 'defense', RuneType.Water, 2)
        ])[2].map((party) => party.overall)
        expect(sums).toEqual([4, 3])
    })

    it('words the reason from the same counts', () => {
        const rows = [
            row('A', 'Bard', 'damage', RuneType.Fire, 5.25),
            row('B', 'Rogue', 'defense', RuneType.Water, 4.5)
        ]
        expect(partyCombos(rows)[2][0]?.reason).toBe('2 rune types, 2 roles, score 9.8')
        const one = partyCombos([
            row('A', 'Bard', 'damage', RuneType.Fire, 1),
            row('B', 'Rogue', 'defense', RuneType.Fire, 1)
        ])[2][0]
        expect(one?.reason).toBe('1 rune type, 2 roles, score 2.0')
    })

    it('rounds the sum of the scores, so parties equal within 1e-9 keep the roster order', () => {
        // 0.1 + 0.2 is 0.30000000000000004 in floating point, 0.15 + 0.15 is 0.3.
        const rows = [
            row('C', 'Bard', 'damage', RuneType.Fire, 0.15),
            row('D', 'Rogue', 'support', RuneType.Fire, 0.15),
            row('A', 'Warrior', 'damage', RuneType.Fire, 0.1),
            row('B', 'Ranger', 'support', RuneType.Fire, 0.2)
        ]
        const equal = partyCombos(rows, 50)[2].filter((party) => party.overall === 0.3)
        expect(equal.map((party) => party.heroes.map((hero) => hero.name).join('+'))).toEqual([
            'C+D',
            'A+B'
        ])
    })

    it('leaves out a hero with no data and keeps at most 5 parties per size', () => {
        const rows: HeroRow[] = [
            {
                name: 'X' as unknown as HeroRow['name'],
                box: Box.Core,
                heroClass: 'Bard',
                stats: null
            },
            row('A', 'Bard', 'damage', RuneType.Fire, 1),
            ...['Rogue', 'Warrior', 'Ranger', 'Sentinel', 'Warlock', 'Warlord'].map(
                (heroClass, i) => row(`S${i}`, heroClass, 'support', RuneType.Earth, i)
            )
        ]
        const combos = partyCombos(rows)
        expect(combos[2]).toHaveLength(5)
        expect(JSON.stringify(combos)).not.toContain('"X"')
    })

    it('uses only the heroes it is given: the box filter', () => {
        const core = heroRows('I', undefined, heroesOfBoxes([Box.Core]))
        const names = new Set<string>(core.map((hero) => hero.name))
        for (const party of partyCombos(core)[4]) {
            for (const hero of party.heroes) expect(names.has(hero.name)).toBe(true)
        }
    })

    it('puts a hero in 2 parties of a size at most, at every level', () => {
        for (const level of ['I', 'II', 'Legendary'] as const) {
            const combos = partyCombos(heroRows(level))
            for (const size of [2, 3, 4] as const) {
                expect(combos[size]).toHaveLength(5)
                const uses = new Map<string, number>()
                for (const party of combos[size]) {
                    for (const hero of party.heroes) {
                        uses.set(hero.name, (uses.get(hero.name) ?? 0) + 1)
                    }
                }
                expect(Math.max(...uses.values())).toBeLessThanOrEqual(2)
            }
        }
    })

    it('keeps the best legal party first', () => {
        const rows = heroRows('I')
        const all = partyCombos(rows, 100000, 100000)
        const varied = partyCombos(rows)
        for (const size of [2, 3, 4] as const) {
            expect(varied[size][0]).toEqual(all[size][0])
        }
    })

    it('skips a party that repeats a hero and fills with the best skipped when few pass', () => {
        const rows = [
            row('A', 'Bard', 'damage', RuneType.Fire, 9),
            row('B', 'Rogue', 'defense', RuneType.Water, 8),
            row('C', 'Warrior', 'support', RuneType.Wind, 7),
            row('D', 'Ranger', 'defense', RuneType.Earth, 1)
        ]
        const names = (list: { heroes: { name: string }[] }[]) =>
            list.map((party) => party.heroes.map((hero) => hero.name).join('+'))
        // Every legal party has A (the only damage hero): with a cap of 1 only A+B passes.
        expect(names(partyCombos(rows, 3, 1)[2])).toEqual(['A+B', 'A+C', 'A+D'])
        expect(names(partyCombos(rows, 2, 1)[2])).toEqual(['A+B', 'A+C'])
        // A cap of 2 lets A in 2 parties, then fills the third.
        expect(names(partyCombos(rows, 3, 2)[2])).toEqual(['A+B', 'A+C', 'A+D'])
    })

    it('keeps a fill party in ranking order, above a later picked party', () => {
        const rows = [
            row('A', 'Bard', 'damage', RuneType.Fire, 9),
            row('B', 'Rogue', 'defense', RuneType.Fire, 8),
            row('C', 'Warrior', 'support', RuneType.Fire, 7),
            row('D', 'Ranger', 'damage', RuneType.Fire, 3)
        ]
        const names = partyCombos(rows, 3, 1)[2].map((party) =>
            party.heroes.map((hero) => hero.name).join('+')
        )
        // A+B (17) is picked, A+C (16) and B+D (11) are skipped, C+D (10) is picked: A+C fills.
        expect(names).toEqual(['A+B', 'A+C', 'C+D'])
    })

    it('stays fast on the full roster at every level', () => {
        for (const level of ['I', 'II', 'Legendary'] as const) {
            const rows = heroRows(level)
            const start = performance.now()
            const combos = partyCombos(rows)
            expect(performance.now() - start).toBeLessThan(500)
            expect(combos[4]).toHaveLength(5)
            for (const party of combos[4]) {
                const classes = party.heroes.map((hero) => hero.heroClass).filter(Boolean)
                expect(new Set(classes).size).toBe(classes.length)
            }
        }
    })
})
