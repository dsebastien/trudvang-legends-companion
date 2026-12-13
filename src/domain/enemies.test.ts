import { describe, expect, it } from 'vitest'
import type { Combat, Enemy, EnemyKind } from '../types'
import {
    abilityLine,
    areAllEnemiesDefeated,
    attackDamage,
    defeatEnemy,
    enemiesFor,
    enemiesLeftIn,
    enemyKindFrom,
    enemyViews,
    healthLeft,
    hitEnemy,
    isEnemyDefeated,
    isEnemyKindInUse,
    MAX_ENEMIES_IN_COMBAT,
    MAX_ENEMY_STAT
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
        expect(attackDamage(fresh(), draugr, 6)).toBe(4)
        const hit = hitEnemy(fresh(), draugr, 6)
        expect(hit.damage).toBe(4)
        expect(healthLeft(hit, draugr)).toBe(1)
        expect(isEnemyDefeated(hit, draugr)).toBe(false)
    })

    it('deals no damage when the total does not pass the defense', () => {
        expect(attackDamage(fresh(), draugr, 2)).toBe(0)
        expect(attackDamage(fresh(), draugr, 1)).toBe(0)
        expect(hitEnemy(fresh(), draugr, 1).damage).toBe(0)
    })

    it('drops the damage above the health left, and the enemy is defeated', () => {
        const once = hitEnemy(fresh(), draugr, 6)
        // 4 more damage on 1 health left: 1 counts, 3 are lost.
        expect(attackDamage(once, draugr, 6)).toBe(1)
        const twice = hitEnemy(once, draugr, 6)
        expect(twice.damage).toBe(5)
        expect(healthLeft(twice, draugr)).toBe(0)
        expect(isEnemyDefeated(twice, draugr)).toBe(true)
        // A defeated enemy takes no more damage.
        expect(attackDamage(twice, draugr, 9)).toBe(0)
    })

    it('defeats an enemy at once, whatever its health', () => {
        const out = defeatEnemy(fresh())
        expect(isEnemyDefeated(out, draugr)).toBe(true)
        expect(attackDamage(out, draugr, 9)).toBe(0)
    })

    it('counts an enemy as defeated when its kind now has less health than its damage', () => {
        const hit = hitEnemy(fresh(), draugr, 6)
        expect(isEnemyDefeated(hit, { ...draugr, health: 4 })).toBe(true)
        expect(healthLeft(hit, { ...draugr, health: 4 })).toBe(0)
    })
})

describe('the enemies the combat panel shows', () => {
    it('numbers the enemies of a kind with several, and shows each one with its health left', () => {
        const views = enemyViews(
            [fresh('draugr', 'a'), hitEnemy(fresh('draugr', 'b'), draugr, 4), fresh('troll', 'c')],
            [draugr, troll]
        )
        expect(views.map((view) => [view.label, view.healthLeft, view.maxHealth])).toEqual([
            ['Draugr 1', 5, 5],
            ['Draugr 2', 3, 5],
            ['Troll', 9, 9]
        ])
    })

    it('leaves out an enemy whose kind is unknown', () => {
        expect(enemyViews([fresh('wolf')], [draugr])).toEqual([])
    })

    it('knows when the last enemy of a combat falls', () => {
        const first = defeatEnemy(fresh('draugr', 'a'))
        const second = fresh('troll', 'b')
        expect(areAllEnemiesDefeated([first, second], [draugr, troll])).toBe(false)
        expect(areAllEnemiesDefeated([first, hitEnemy(second, troll, 9)], [draugr, troll])).toBe(
            true
        )
        // A combat with no enemy has no last enemy.
        expect(areAllEnemiesDefeated([], [draugr])).toBe(false)
    })

    it('counts the enemies still standing in a combat, or none for a combat with no enemy', () => {
        const campaign = {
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
