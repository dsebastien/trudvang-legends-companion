import { describe, expect, it } from 'vitest'
import type { Combat, Enemy, EnemyKind } from '../types'
import {
    abilityLine,
    combatsAfterHeroCount,
    combatsAfterKindEdit,
    defeatedByKindEdit,
    settleEnemy,
    areAllEnemiesDefeated,
    attackDamage,
    bossLine,
    defeatEnemy,
    enemiesFor,
    enemiesLine,
    enemiesLeftIn,
    enemyKindFrom,
    MAX_ABILITY_TEXT,
    enemyMaxHealth,
    enemyViews,
    heroesInGame,
    healthLeft,
    hitEnemy,
    isEnemyDefeated,
    isEnemyKindInUse,
    MAX_ENEMIES_IN_COMBAT,
    MAX_ENEMIES_ON_MAP,
    MAX_ENEMY_STAT,
    mapAfterHeroCount,
    mapAfterKindEdit,
    survivorsOf,
    takeFromMap,
    withSurvivors
} from './enemies'

const draugr: EnemyKind = {
    id: 'draugr',
    name: 'Draugr',
    health: 5,
    attack: 3,
    defense: 2,
    ability1: 'Poison',
    ability2: '',
    boss: false,
    elite: false
}

const troll: EnemyKind = { ...draugr, id: 'troll', name: 'Troll', health: 9, defense: 0 }

const fresh = (kindId = 'draugr', id = 'e1'): Enemy => ({ id, kindId, damage: 0, defeated: false })

/** The heroes in the game of these tests: a non-Boss enemy does not depend on them. */
const HEROES = 2

/** A Boss with health 10, as in the example of R p.17. */
const giant: EnemyKind = { ...draugr, id: 'giant', name: 'Frost giant', health: 10, boss: true }

describe('enemy kinds', () => {
    it('trims the typed words and keeps the stats', () => {
        expect(
            enemyKindFrom({
                ...draugr,
                name: '  Draugr chief ',
                ability1: ' Poison ',
                ability2: ' Fear',
                elite: true
            })
        ).toEqual({
            name: 'Draugr chief',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: 'Poison',
            ability2: 'Fear',
            boss: false,
            elite: true
        })
    })

    it('refuses a kind with no name, no health, or a stat out of range', () => {
        expect(enemyKindFrom({ ...draugr, name: '   ' })).toBeNull()
        expect(enemyKindFrom({ ...draugr, health: 0 })).toBeNull()
        expect(enemyKindFrom({ ...draugr, health: 2.5 })).toBeNull()
        expect(enemyKindFrom({ ...draugr, attack: -1 })).toBeNull()
        expect(enemyKindFrom({ ...draugr, defense: MAX_ENEMY_STAT + 1 })).toBeNull()
        expect(enemyKindFrom({ ...draugr, attack: 0, defense: 0 })).not.toBeNull()
    })

    it('keeps 80 characters of an ability and cuts the 81st', () => {
        const eighty = 'a'.repeat(80)
        expect(MAX_ABILITY_TEXT).toBe(80)
        expect(enemyKindFrom({ ...draugr, ability1: eighty, ability2: eighty })).toMatchObject({
            ability1: eighty,
            ability2: eighty
        })
        expect(enemyKindFrom({ ...draugr, ability1: `${eighty}b` })?.ability1).toBe(eighty)
    })

    it('shows the words of each ability the kind has', () => {
        expect(abilityLine(draugr)).toBe('Ability 1: Poison')
        expect(abilityLine({ ability1: '', ability2: 'Fear' })).toBe('Ability 2: Fear')
        expect(abilityLine({ ability1: 'Poison', ability2: 'Fear' })).toBe(
            'Ability 1: Poison · Ability 2: Fear'
        )
        expect(abilityLine({ ability1: '', ability2: '' })).toBe('')
    })

    it('knows a kind that an enemy of a combat uses', () => {
        const combat: Combat = { id: 'c1', number: 1, heroes: [], enemies: [fresh('troll')] }
        expect(isEnemyKindInUse([combat], 'troll')).toBe(true)
        expect(isEnemyKindInUse([combat], 'draugr')).toBe(false)
        expect(isEnemyKindInUse([{ id: 'c2', number: 2, heroes: [] }], 'troll')).toBe(false)
    })

    it('knows a kind that an enemy still on the map uses', () => {
        expect(isEnemyKindInUse([], 'troll', [fresh('troll')])).toBe(true)
        expect(isEnemyKindInUse([], 'draugr', [fresh('troll')])).toBe(false)
    })
})

describe('enemies of a combat', () => {
    it('makes the enemies of each kind picked, in the order of the picks', () => {
        let n = 0
        const enemies = enemiesFor(
            [
                { kindId: 'troll', count: 1 },
                { kindId: 'draugr', count: 2 }
            ],
            [draugr, troll],
            () => `e${++n}`
        )
        expect(enemies).toEqual([
            { id: 'e1', kindId: 'troll', damage: 0, defeated: false },
            { id: 'e2', kindId: 'draugr', damage: 0, defeated: false },
            { id: 'e3', kindId: 'draugr', damage: 0, defeated: false }
        ])
    })

    it('ignores an unknown kind and a count that is not a whole positive number', () => {
        const enemies = enemiesFor(
            [
                { kindId: 'wolf', count: 2 },
                { kindId: 'draugr', count: 0 },
                { kindId: 'troll', count: 1.5 },
                { kindId: 'troll', count: -1 }
            ],
            [draugr, troll],
            () => 'x'
        )
        expect(enemies).toEqual([])
    })

    it('stops at the most enemies a combat can hold', () => {
        const enemies = enemiesFor([{ kindId: 'draugr', count: 50 }], [draugr], () => 'x')
        expect(enemies).toHaveLength(MAX_ENEMIES_IN_COMBAT)
    })
})

describe('hero attacks on an enemy (R p.12, p.27)', () => {
    it('deals the attack total minus the defense of the enemy', () => {
        // Attack total 6 against defense 2: 4 damage.
        expect(attackDamage(fresh(), draugr, 6, HEROES)).toBe(4)
        const hit = hitEnemy(fresh(), draugr, 6, HEROES)
        expect(hit.damage).toBe(4)
        expect(healthLeft(hit, draugr, HEROES)).toBe(1)
        expect(isEnemyDefeated(hit)).toBe(false)
    })

    it('deals no damage when the total does not pass the defense', () => {
        expect(attackDamage(fresh(), draugr, 2, HEROES)).toBe(0)
        expect(attackDamage(fresh(), draugr, 1, HEROES)).toBe(0)
        expect(hitEnemy(fresh(), draugr, 1, HEROES).damage).toBe(0)
    })

    it('drops the damage above the health left, and the enemy is defeated', () => {
        const once = hitEnemy(fresh(), draugr, 6, HEROES)
        // 4 more damage on 1 health left: 1 counts, 3 are lost.
        expect(attackDamage(once, draugr, 6, HEROES)).toBe(1)
        const twice = hitEnemy(once, draugr, 6, HEROES)
        expect(twice).toEqual({ id: 'e1', kindId: 'draugr', damage: 5, defeated: true })
        expect(healthLeft(twice, draugr, HEROES)).toBe(0)
        expect(isEnemyDefeated(twice)).toBe(true)
        // A defeated enemy takes no more damage.
        expect(attackDamage(twice, draugr, 9, HEROES)).toBe(0)
    })

    it('defeats an enemy at once, whatever its health', () => {
        const out = defeatEnemy(fresh())
        expect(isEnemyDefeated(out)).toBe(true)
        expect(attackDamage(out, draugr, 9, HEROES)).toBe(0)
    })

    it('keeps a defeated enemy defeated when its kind gets more health (R p.27)', () => {
        // Health 5 with 5 damage: defeated. An edit to health 9 does not bring it back.
        const fallen = hitEnemy(fresh(), draugr, 7, HEROES)
        expect(fallen.damage).toBe(5)
        expect(isEnemyDefeated(fallen)).toBe(true)
        expect(healthLeft(fallen, { ...draugr, health: 9 }, HEROES)).toBe(0)
        expect(attackDamage(fallen, { ...draugr, health: 9 }, 9, HEROES)).toBe(0)
    })

    it('settles an enemy whose damage reaches the health of its kind: defeated, damage capped', () => {
        const hit = hitEnemy(fresh(), draugr, 6, HEROES)
        expect(hit.damage).toBe(4)
        // Health 4 with 4 damage, then health 3: defeated, with 3 damage.
        expect(settleEnemy(hit, { ...draugr, health: 4 }, HEROES)).toEqual({
            ...hit,
            damage: 4,
            defeated: true
        })
        expect(settleEnemy(hit, { ...draugr, health: 3 }, HEROES)).toEqual({
            ...hit,
            damage: 3,
            defeated: true
        })
        // Health 5 with 4 damage: it stands, unchanged.
        expect(settleEnemy(hit, draugr, HEROES)).toBe(hit)
    })
})

describe('an edit of an enemy kind', () => {
    const combatWith = (enemies: Enemy[]): Combat => ({
        id: 'c1',
        number: 1,
        heroes: [],
        enemies
    })

    it('names the standing enemies that a lower health defeats, with their damage', () => {
        const hit = { ...fresh('draugr', 'a'), damage: 4 }
        const light = { ...fresh('draugr', 'b'), damage: 1 }
        const fallen = defeatEnemy({ ...fresh('draugr', 'c'), damage: 4 })
        const campaign = {
            characters: [],
            enemyKinds: [draugr, troll],
            combats: [combatWith([hit, light, fallen, { ...fresh('troll', 'd'), damage: 8 }])]
        }
        // Health 4 to 3: Draugr 1 with 4 damage falls; Draugr 2 (1 damage) and the fallen one do not count.
        expect(defeatedByKindEdit(campaign, { ...draugr, health: 3 })).toEqual([
            { label: 'Draugr 1', damage: 4 }
        ])
        expect(defeatedByKindEdit(campaign, { ...draugr, health: 4 })).toEqual([
            { label: 'Draugr 1', damage: 4 }
        ])
        expect(defeatedByKindEdit(campaign, { ...draugr, health: 9 })).toEqual([])
    })

    it('defeats those enemies in the combats, and leaves the others as they are', () => {
        const hit = { ...fresh('draugr', 'a'), damage: 4 }
        const troll4 = { ...fresh('troll', 'b'), damage: 4 }
        const combats = [combatWith([hit, troll4])]
        const [after] = combatsAfterKindEdit(combats, { ...draugr, health: 3 }, HEROES)
        expect(after?.enemies).toEqual([{ ...hit, damage: 3, defeated: true }, troll4])
        // An edit that defeats nobody keeps the combats as they are.
        expect(combatsAfterKindEdit(combats, { ...draugr, health: 9 }, HEROES)).toBe(combats)
    })
})

describe('the enemies the combat panel shows', () => {
    it('numbers the enemies of a kind with several, and shows each one with its health left', () => {
        const views = enemyViews(
            [
                fresh('draugr', 'a'),
                hitEnemy(fresh('draugr', 'b'), draugr, 4, HEROES),
                fresh('troll', 'c')
            ],
            [draugr, troll],
            HEROES
        )
        expect(views.map((view) => [view.label, view.healthLeft, view.maxHealth])).toEqual([
            ['Draugr 1', 5, 5],
            ['Draugr 2', 3, 5],
            ['Troll', 9, 9]
        ])
    })

    it('leaves out an enemy whose kind is unknown', () => {
        expect(enemyViews([fresh('wolf')], [draugr], HEROES)).toEqual([])
    })

    it('knows when the last enemy of a combat falls', () => {
        const first = defeatEnemy(fresh('draugr', 'a'))
        const second = fresh('troll', 'b')
        expect(areAllEnemiesDefeated([first, second], [draugr, troll], HEROES)).toBe(false)
        expect(
            areAllEnemiesDefeated(
                [first, hitEnemy(second, troll, 9, HEROES)],
                [draugr, troll],
                HEROES
            )
        ).toBe(true)
        // A combat with no enemy has no last enemy.
        expect(areAllEnemiesDefeated([], [draugr], HEROES)).toBe(false)
    })

    it('counts the enemies still standing in a combat, or none for a combat with no enemy', () => {
        const campaign = {
            characters: [],
            enemyKinds: [draugr],
            combats: [
                {
                    id: 'c1',
                    number: 1,
                    heroes: [],
                    enemies: [fresh('draugr', 'a'), defeatEnemy(fresh('draugr', 'b'))]
                },
                { id: 'c2', number: 2, heroes: [] }
            ]
        }
        expect(enemiesLeftIn(campaign, 'c1')).toBe(1)
        expect(enemiesLeftIn(campaign, 'c2')).toBeUndefined()
        expect(enemiesLeftIn(campaign, 'nope')).toBeUndefined()
    })
})

describe('a Boss (R p.17)', () => {
    it('has its health multiplied by the number of heroes in the game', () => {
        // R p.17: health 10 with 3 heroes in the game is a maximum health of 30.
        expect(enemyMaxHealth(giant, 3)).toBe(30)
        expect(enemyMaxHealth(giant, 1)).toBe(10)
        // A non-Boss enemy keeps the health of its kind.
        expect(enemyMaxHealth(draugr, 3)).toBe(5)
    })

    it('starts a combat at full health, and takes damage up to that health', () => {
        const [view] = enemyViews([fresh('giant')], [giant], 3)
        expect([view?.maxHealth, view?.healthLeft]).toEqual([30, 30])
        // Attack total 14 against defense 2: 12 damage, 18 health left of 30.
        const hit = hitEnemy(fresh('giant'), giant, 14, 3)
        expect(hit.damage).toBe(12)
        expect(isEnemyDefeated(hit)).toBe(false)
        expect(healthLeft(hit, giant, 3)).toBe(18)
        // 22 more on 18 health left: 18 count, the rest is lost, and the Boss is defeated.
        expect(attackDamage(hit, giant, 22, 3)).toBe(18)
        expect(hitEnemy(hit, giant, 22, 3)).toMatchObject({ damage: 30, defeated: true })
    })

    it('counts the heroes of the campaign as the heroes in the game', () => {
        expect(heroesInGame({ characters: [{}, {}, {}] })).toBe(3)
        // A campaign with no hero yet: a Boss keeps the health of its kind.
        expect(enemyMaxHealth(giant, heroesInGame({ characters: [] }))).toBe(10)
    })

    it('drops the card drawn for an attack it no longer makes, when a hero leaves', () => {
        // 3 heroes: 3 attacks, 2 made, a +1 drawn for the third. With 2 heroes: 2 attacks, none left.
        const drawn: Enemy = { ...fresh('giant', 'g'), attacks: 2, pending: 'plus1' }
        const combats: Combat[] = [{ id: 'c1', number: 1, heroes: [], enemies: [drawn] }]
        expect(combatsAfterHeroCount(combats, [giant], 3)).toBe(combats)
        const [after] = combatsAfterHeroCount(combats, [giant], 2)
        expect(after?.enemies).toEqual([{ ...fresh('giant', 'g'), attacks: 2 }])
    })

    it('drops the card drawn for a Boss that a lower number of heroes defeats', () => {
        const drawn: Enemy = { ...fresh('giant', 'g'), damage: 25, pending: 'zero' }
        const combats: Combat[] = [{ id: 'c1', number: 1, heroes: [], enemies: [drawn] }]
        const [after] = combatsAfterHeroCount(combats, [giant], 2)
        expect(after?.enemies).toEqual([{ ...fresh('giant', 'g'), damage: 20, defeated: true }])
    })

    it('is defeated when a lower number of heroes brings its health to its damage', () => {
        // 25 damage of 30 with 3 heroes; with 2 heroes its health is 20: defeated at 20.
        const hit = { ...fresh('giant', 'g'), damage: 25 }
        const combats: Combat[] = [{ id: 'c1', number: 1, heroes: [], enemies: [hit] }]
        expect(combatsAfterHeroCount(combats, [giant], 3)).toBe(combats)
        const [after] = combatsAfterHeroCount(combats, [giant], 2)
        expect(after?.enemies).toEqual([{ ...hit, damage: 20, defeated: true }])
    })
})

describe('the line of a Boss in the combat panel', () => {
    it('shows how its health and its attacks scale with the heroes in the game', () => {
        expect(bossLine(giant, 3)).toBe('Boss: health 10 × 3 heroes = 30, 3 attacks (R p.17)')
        expect(bossLine(giant, 1)).toBe('Boss: health 10 × 1 hero = 10, 1 attack (R p.17)')
    })

    it('is empty for an enemy that is not a Boss', () => {
        expect(bossLine(draugr, 3)).toBe('')
    })
})

describe('enemies still on the map (R p.27)', () => {
    it('keeps the standing enemies of a combat with their damage, and no attack or card', () => {
        const hit: Enemy = { ...fresh('draugr', 'a'), damage: 3, attacks: 1, pending: 'plus1' }
        const fallen = defeatEnemy(fresh('draugr', 'b'))
        const troll2: Enemy = { ...fresh('troll', 'c'), damage: 2 }
        // The attack count would leave the enemy with no attack in its next combat (R p.16).
        expect(survivorsOf([hit, fallen, troll2])).toEqual([
            { id: 'a', kindId: 'draugr', damage: 3, defeated: false },
            { id: 'c', kindId: 'troll', damage: 2, defeated: false }
        ])
        expect(survivorsOf([fallen])).toEqual([])
    })

    it('adds the survivors after the enemies already on the map', () => {
        const old = fresh('troll', 'o')
        const onMap = [old]
        expect(withSurvivors(onMap, [fresh('draugr', 'n')])).toEqual([old, fresh('draugr', 'n')])
        expect(withSurvivors(onMap, [])).toBe(onMap)
    })

    it('keeps the newest enemies when the map holds too many', () => {
        const onMap = Array.from({ length: MAX_ENEMIES_ON_MAP }, (_, index) =>
            fresh('draugr', `o${index}`)
        )
        const next = withSurvivors(onMap, [fresh('troll', 'n')])
        expect(next).toHaveLength(MAX_ENEMIES_ON_MAP)
        expect(next[0]?.id).toBe('o1')
        expect(next.at(-1)?.id).toBe('n')
    })

    it('takes the picked enemies off the map, with their damage, before the new ones', () => {
        const a = { ...fresh('draugr', 'a'), damage: 3 }
        const b = { ...fresh('troll', 'b'), damage: 5 }
        const c = fresh('draugr', 'c')
        let n = 0
        const result = takeFromMap(
            [a, b, c],
            ['c', 'a'],
            [{ kindId: 'troll', count: 1 }],
            [draugr, troll],
            () => `e${++n}`
        )
        // The enemies taken from the map are marked: "Remove" sends them back there.
        expect(result.enemies).toEqual([
            { ...a, fromMap: true },
            { ...c, fromMap: true },
            { id: 'e1', kindId: 'troll', damage: 0, defeated: false }
        ])
        expect(result.onMap).toEqual([b])
    })

    it('leaves the map as it is when no enemy of it is picked', () => {
        const onMap = [fresh('draugr', 'a')]
        const result = takeFromMap(onMap, ['nope'], [], [draugr], () => 'x')
        expect(result.enemies).toEqual([])
        expect(result.onMap).toBe(onMap)
    })

    it('stops at the most enemies of a combat: the picked enemies past it stay on the map', () => {
        const onMap = Array.from({ length: MAX_ENEMIES_IN_COMBAT + 2 }, (_, index) =>
            fresh('draugr', `m${index}`)
        )
        const result = takeFromMap(
            onMap,
            onMap.map((enemy) => enemy.id),
            [{ kindId: 'troll', count: 3 }],
            [draugr, troll],
            () => 'x'
        )
        expect(result.enemies).toHaveLength(MAX_ENEMIES_IN_COMBAT)
        expect(result.enemies.every((enemy) => enemy.kindId === 'draugr')).toBe(true)
        expect(result.onMap.map((enemy) => enemy.id)).toEqual(['m20', 'm21'])
    })

    it('drops off the map the enemies that a lower health of their kind defeats (R p.12)', () => {
        const hit = { ...fresh('draugr', 'a'), damage: 4 }
        const light = { ...fresh('draugr', 'b'), damage: 1 }
        const onMap = [hit, light, { ...fresh('troll', 'c'), damage: 4 }]
        expect(
            mapAfterKindEdit(onMap, { ...draugr, health: 4 }, 1).map((enemy) => enemy.id)
        ).toEqual(['b', 'c'])
        expect(mapAfterKindEdit(onMap, { ...draugr, health: 9 }, 1)).toBe(onMap)
    })

    it('drops off the map a Boss that one hero less defeats (R p.12, p.17)', () => {
        const boss = { ...fresh('giant', 'g'), damage: 20 }
        const onMap = [boss, { ...fresh('draugr', 'd'), damage: 4 }]
        // Health 10 with 2 heroes is 20: 20 damage defeats it. With 3 heroes it is 30.
        expect(mapAfterHeroCount(onMap, [draugr, giant], 2).map((enemy) => enemy.id)).toEqual(['d'])
        expect(mapAfterHeroCount(onMap, [draugr, giant], 3)).toBe(onMap)
    })

    it('checks a Boss on the map against its health for the heroes in the game (R p.17)', () => {
        const onMap = [{ ...fresh('giant', 'g'), damage: 15 }]
        // 2 heroes: health 7 is 14, at or below 15 damage; health 8 is 16, above it.
        expect(mapAfterKindEdit(onMap, { ...giant, health: 7 }, 2)).toEqual([])
        expect(mapAfterKindEdit(onMap, { ...giant, health: 8 }, 2)).toBe(onMap)
    })

    it('names the enemies on the map that an edit defeats', () => {
        const campaign = {
            enemyKinds: [draugr],
            combats: [],
            characters: [],
            enemiesOnMap: [{ ...fresh('draugr', 'a'), damage: 4 }, fresh('draugr', 'b')]
        }
        expect(defeatedByKindEdit(campaign, { ...draugr, health: 3 })).toEqual([
            { label: 'Draugr 1 on the map', damage: 4 }
        ])
    })
})

describe('enemiesLine', () => {
    const chief: EnemyKind = { ...draugr, id: 'chief', name: 'Draugr chief', elite: true }
    const kinds = [draugr, chief]
    const line = (enemies: Enemy[]) => enemiesLine(enemyViews(enemies, kinds, HEROES))

    it('groups the enemies by kind with counts', () => {
        expect(line([fresh('draugr', 'a'), fresh('draugr', 'b'), fresh('chief', 'c')])).toBe(
            'vs Draugr \u00d72, Draugr chief'
        )
    })

    it('groups a kind whose enemies are not side by side, in order of first appearance', () => {
        expect(line([fresh('chief', 'a'), fresh('draugr', 'b'), fresh('chief', 'c')])).toBe(
            'vs Draugr chief \u00d72, Draugr'
        )
    })

    it('leaves the defeated enemies out', () => {
        const down = { ...fresh('draugr', 'a'), defeated: true }
        expect(line([down, { ...down, id: 'b' }, fresh('chief', 'c')])).toBe('vs Draugr chief')
    })

    it('says so when every enemy is defeated', () => {
        const down = { ...fresh('draugr', 'a'), defeated: true }
        expect(line([down])).toBe('All enemies defeated')
    })

    it('has no line without an enemy', () => {
        expect(line([])).toBeUndefined()
    })

    it('groups kinds that share a name', () => {
        const twin: EnemyKind = { ...draugr, id: 'twin' }
        expect(
            enemiesLine(
                enemyViews([fresh('draugr', 'a'), fresh('twin', 'b')], [draugr, twin], HEROES)
            )
        ).toBe('vs Draugr \u00d72')
    })

    it('lists four kinds or more in one line', () => {
        const more = ['Wolf', 'Troll', 'Wraith', 'Bandit'].map((name): EnemyKind => ({
            ...draugr,
            id: name,
            name
        }))
        const all = [draugr, ...more]
        expect(
            enemiesLine(
                enemyViews(
                    all.map((kind) => fresh(kind.id, kind.id)),
                    all,
                    HEROES
                )
            )
        ).toBe('vs Draugr, Wolf, Troll, Wraith, Bandit')
    })
})
