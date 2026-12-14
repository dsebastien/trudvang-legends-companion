import { describe, expect, it } from 'vitest'
import { customCharacter } from './campaign'
import { newPlanning } from './combat'
import type { Combat, Enemy, EnemyKind } from '../types'
import {
    attacksLeft,
    bossLine,
    canAttack,
    canDefend,
    enemyAttackBlock,
    enemyDrawBlock,
    withPendingCard,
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

/** The heroes in the game of these tests: a non-Boss enemy does not depend on them. */
const HEROES = 2

/** A Boss (R p.17). */
const giant: EnemyKind = { ...draugr, id: 'giant', name: 'Frost giant', health: 10, boss: true }

describe('enemy attacks left', () => {
    it('gives a non-Boss enemy 1 attack per combat (R p.16)', () => {
        const enemy = fresh()
        expect(attacksLeft(enemy, draugr, HEROES)).toBe(1)
        const attacked = recordEnemyAttack(enemy)
        expect(attacked.attacks).toBe(1)
        expect(attacksLeft(attacked, draugr, HEROES)).toBe(0)
    })

    it('gives a defeated enemy no attack: it left the board (R p.27)', () => {
        expect(attacksLeft({ ...fresh(), defeated: true }, draugr, HEROES)).toBe(0)
    })

    it('counts the attacks left of the enemies of a combat', () => {
        const enemies = [
            fresh('e1'),
            recordEnemyAttack(fresh('e2')),
            { ...fresh('e3'), defeated: true },
            fresh('e4')
        ]
        expect(enemyAttacksLeft(enemyViews(enemies, [draugr], HEROES), HEROES)).toBe(2)
    })
})

describe('the attacks of a Boss (R p.17)', () => {
    it('attacks once per hero in the game: 3 attacks with 3 heroes', () => {
        const once = recordEnemyAttack(fresh('g', 'giant'))
        expect(attacksLeft(fresh('g', 'giant'), giant, 3)).toBe(3)
        expect(attacksLeft(once, giant, 3)).toBe(2)
        expect(attacksLeft(recordEnemyAttack(recordEnemyAttack(once)), giant, 3)).toBe(0)
        // A non-Boss enemy attacks once, whatever the number of heroes.
        expect(attacksLeft(fresh(), draugr, 3)).toBe(1)
    })

    it('counts the attacks of a Boss in the attacks left of the combat', () => {
        const enemies = [fresh('e1'), fresh('g', 'giant')]
        expect(enemyAttacksLeft(enemyViews(enemies, [draugr, giant], 3), 3)).toBe(4)
    })

    it('makes its next attack with a new card while it has attacks left', () => {
        const hero = { ...customCharacter('Ulf'), maxHealth: 9 }
        const others = [customCharacter('Briya'), customCharacter('Ari')]
        const once = recordEnemyAttack(fresh('g', 'giant'))
        const campaign = {
            combats: [
                {
                    id: 'c1',
                    number: 1,
                    heroes: [newPlanning(hero.id)],
                    resolution: [
                        { characterId: hero.id, zone: 'neutral' as const, heroCardMiss: false }
                    ],
                    enemies: [once]
                }
            ],
            enemyKinds: [giant],
            characters: [hero, ...others],
            attackDeck: fullAttackDeck()
        }
        const attack = { combatId: 'c1', enemyId: 'g', characterId: hero.id, card: 'zero' as const }
        // 3 heroes in the game, 1 attack made: 2 left.
        expect(enemyAttackBlock(campaign, attack)).toBeNull()
        // With 1 hero in the game, the Boss has made its only attack.
        expect(enemyAttackBlock({ ...campaign, characters: [hero] }, attack)).toBe('no-attack')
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

describe('a card drawn in the app for an enemy', () => {
    const hero = { ...customCharacter('Ulf'), maxHealth: 9 }
    const resolved: Combat = {
        id: 'c1',
        number: 1,
        heroes: [newPlanning(hero.id)],
        resolution: [{ characterId: hero.id, zone: 'neutral', heroCardMiss: false }],
        enemies: [fresh('e1')]
    }
    const campaign = (enemy: Enemy, deck = fullAttackDeck('draw')) => ({
        combats: [{ ...resolved, enemies: [enemy] }],
        enemyKinds: [draugr],
        characters: [hero],
        attackDeck: deck
    })
    const target = { combatId: 'c1', enemyId: 'e1' }

    it('stays on the enemy until its attack is resolved', () => {
        const drawn = withPendingCard(fresh('e1'), 'plus1')
        expect(drawn.pending).toBe('plus1')
        const resolvedAttack = recordEnemyAttack(drawn)
        expect(resolvedAttack.pending).toBeUndefined()
        expect(resolvedAttack.attacks).toBe(1)
    })

    it('can be drawn in resolution, for an enemy with an attack left and no card drawn', () => {
        expect(enemyDrawBlock(campaign(fresh('e1')), target, 'plus1')).toBeNull()
        expect(
            enemyDrawBlock(campaign(withPendingCard(fresh('e1'), 'zero')), target, 'plus1')
        ).toBe('pending')
        expect(enemyDrawBlock(campaign(recordEnemyAttack(fresh('e1'))), target, 'plus1')).toBe(
            'no-attack'
        )
        const deck = revealAttackCard(fullAttackDeck('draw'), 'plus2')
        expect(enemyDrawBlock(campaign(fresh('e1'), deck), target, 'plus2')).toBe('card')
        const { resolution: _resolution, ...planning } = resolved
        expect(
            enemyDrawBlock({ ...campaign(fresh('e1')), combats: [planning] }, target, 'plus1')
        ).toBe('not-resolution')
    })

    it('is the card of the attack: no other card, even one left in the deck', () => {
        const drawn = campaign(withPendingCard(fresh('e1'), 'plus2'))
        const attack = { ...target, characterId: hero.id }
        expect(enemyAttackBlock(drawn, { ...attack, card: 'plus2' })).toBeNull()
        expect(enemyAttackBlock(drawn, { ...attack, card: 'plus1' })).toBe('card')
        // The drawn card left the deck at the draw: the attack does not need it in the deck.
        const deck = revealAttackCard(fullAttackDeck('draw'), 'plus2')
        expect(
            enemyAttackBlock({ ...drawn, attackDeck: deck }, { ...attack, card: 'plus2' })
        ).toBeNull()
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
