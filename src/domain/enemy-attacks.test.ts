import { describe, expect, it } from 'vitest'
import { customCharacter } from './campaign'
import { newPlanning } from './combat'
import type { Combat, Enemy, EnemyKind } from '../types'
import {
    attacksLeft,
    canAttack,
    canDefend,
    enemyAttackBlock,
    enemyAttackLine,
    enemyAttacksLeft,
    healthLoss,
    isValidDefense,
    MAX_HERO_DEFENSE,
    recordEnemyAttack,
    triggeredAbility
} from './enemy-attacks'
import { enemyViews } from './enemies'
import { fullAttackDeck, revealAttackCard } from './attack-deck'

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

const fresh = (id = 'e1', kindId = 'draugr'): Enemy => ({ id, kindId, damage: 0, defeated: false })

describe('enemy attacks left', () => {
    it('gives a non-Boss enemy 1 attack per combat (R p.16)', () => {
        const enemy = fresh()
        expect(attacksLeft(enemy, draugr)).toBe(1)
        const attacked = recordEnemyAttack(enemy)
        expect(attacked.attacks).toBe(1)
        expect(attacksLeft(attacked, draugr)).toBe(0)
    })

    it('gives a defeated enemy no attack: it left the board (R p.27)', () => {
        expect(attacksLeft({ ...fresh(), defeated: true }, draugr)).toBe(0)
    })

    it('counts the attacks left of the enemies of a combat', () => {
        const enemies = [
            fresh('e1'),
            recordEnemyAttack(fresh('e2')),
            { ...fresh('e3'), defeated: true },
            fresh('e4')
        ]
        expect(enemyAttacksLeft(enemyViews(enemies, [draugr]))).toBe(2)
    })
})

describe('health loss of an enemy attack', () => {
    it('is the attack plus the modifier minus the defense of the hero (R p.27)', () => {
        // Attack 3, +1 card, defense 2: 2 health lost.
        expect(healthLoss(draugr, 'plus1', 2)).toBe(2)
        // Attack 3, -2 card, defense 0: 1 health lost.
        expect(healthLoss(draugr, 'minus2Ability2', 0)).toBe(1)
        // Attack 3, +3 card, defense 1: 5 health lost.
        expect(healthLoss(draugr, 'plus3', 1)).toBe(5)
    })

    it('is at least 0 when the defense stops the attack', () => {
        expect(healthLoss(draugr, 'zero', 3)).toBe(0)
        expect(healthLoss(draugr, 'minus1Ability1', 7)).toBe(0)
    })

    it('is 0 for a Miss: the attack misses the heroes (R p.17)', () => {
        expect(healthLoss(draugr, 'miss', 0)).toBe(0)
    })
})

describe('triggered ability', () => {
    it('names the words of the ability the card triggers (R p.17)', () => {
        expect(triggeredAbility(draugr, 'zeroAbility1')).toEqual({ slot: 1, words: 'Poison' })
    })

    it('says the slot is empty when the enemy has no ability there: the modifier only', () => {
        expect(triggeredAbility(draugr, 'minus2Ability2')).toEqual({ slot: 2, words: '' })
    })

    it('is null for a card with no ability trigger', () => {
        expect(triggeredAbility(draugr, 'plus2')).toBeNull()
        expect(triggeredAbility(draugr, 'miss')).toBeNull()
    })
})

describe('enemy attack line', () => {
    it('shows the sum of the attack before the defense', () => {
        expect(enemyAttackLine(draugr, 'plus1')).toBe('Attack 3 + 1 = 4')
        expect(enemyAttackLine(draugr, 'minus2Ability2')).toBe('Attack 3 − 2 = 1')
        expect(enemyAttackLine(draugr, 'zero')).toBe('Attack 3 + 0 = 3')
        expect(enemyAttackLine(draugr, 'miss')).toBe('Miss: the attack misses')
    })
})

describe('heroes who fight on', () => {
    const hero = { ...customCharacter('Ulf'), maxHealth: 9 }
    const combat: Combat = { id: 'c1', number: 1, heroes: [newPlanning(hero.id)] }

    it('lets a hero of the combat who is not defeated defend and attack', () => {
        expect(canDefend(combat, hero)).toBe(true)
        expect(canAttack(combat, hero)).toBe(true)
    })

    it('keeps out a hero at 0 health (R p.27) and a hero of another combat', () => {
        const defeated = { ...hero, health: 0 }
        expect(canDefend(combat, defeated)).toBe(false)
        expect(canAttack(combat, defeated)).toBe(false)
        const other = { ...combat, heroes: [] }
        expect(canDefend(other, hero)).toBe(false)
        expect(canAttack(other, hero)).toBe(false)
    })
})

describe('why an enemy attack cannot apply', () => {
    const hero = { ...customCharacter('Ulf'), maxHealth: 9 }
    const resolved: Combat = {
        id: 'c1',
        number: 1,
        heroes: [newPlanning(hero.id)],
        resolution: [{ characterId: hero.id, zone: 'neutral', heroCardMiss: false }],
        enemies: [fresh('e1')]
    }
    const campaign = {
        combats: [resolved],
        enemyKinds: [draugr],
        characters: [hero],
        attackDeck: fullAttackDeck()
    }
    const attack = { combatId: 'c1', enemyId: 'e1', characterId: hero.id, card: 'plus2' as const }

    it('applies in resolution, with an attack left, a standing defender and the card left', () => {
        expect(enemyAttackBlock(campaign, attack)).toBeNull()
    })

    it('names the card when the deck no longer holds it, for example after an undo', () => {
        const deck = revealAttackCard(fullAttackDeck(), 'plus2')
        expect(enemyAttackBlock({ ...campaign, attackDeck: deck }, attack)).toBe('card')
    })

    it('names the other reasons: no resolution, no attack left, a defender who cannot defend', () => {
        const { resolution: _resolution, ...planning } = resolved
        expect(enemyAttackBlock({ ...campaign, combats: [planning] }, attack)).toBe(
            'not-resolution'
        )
        const spent = { ...resolved, enemies: [recordEnemyAttack(fresh('e1'))] }
        expect(enemyAttackBlock({ ...campaign, combats: [spent] }, attack)).toBe('no-attack')
        const down = { ...hero, health: 0 }
        expect(enemyAttackBlock({ ...campaign, characters: [down] }, attack)).toBe('defender')
    })
})

describe('defense of the hero', () => {
    it('takes a whole number from 0 to 99', () => {
        expect(MAX_HERO_DEFENSE).toBe(99)
        expect(isValidDefense(0)).toBe(true)
        expect(isValidDefense(4)).toBe(true)
        expect(isValidDefense(99)).toBe(true)
        expect(isValidDefense(-1)).toBe(false)
        expect(isValidDefense(1.5)).toBe(false)
        expect(isValidDefense(100)).toBe(false)
    })
})
