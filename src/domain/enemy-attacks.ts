import type { AttackCardKind, CampaignCharacter, Combat, Enemy, EnemyKind } from '../types'
import { ATTACK_CARDS } from './attack-deck'
import type { EnemyView } from './enemies'
import { isDefeated, type HeroTracks } from './health'

/**
 * True when the hero can defend an enemy attack of this combat: a hero of the combat who is not
 * defeated. A hero at 0 health is out of the combat (R p.27).
 */
export const canDefend = (
    combat: Combat,
    character: Pick<CampaignCharacter, 'id'> & HeroTracks
): boolean =>
    combat.heroes.some((planning) => planning.characterId === character.id) &&
    !isDefeated(character)

/** A hero attack on an enemy follows the same rule: a defeated hero no longer attacks (R p.27). */
export const canAttack = canDefend

/** The highest defense the players can type for a defending hero. */
export const MAX_HERO_DEFENSE = 99

/** True for a defense the app takes: a whole number from 0 to 99. */
export const isValidDefense = (value: number): boolean =>
    Number.isInteger(value) && value >= 0 && value <= MAX_HERO_DEFENSE

/**
 * The attacks of an enemy in one combat: 1 for a non-Boss enemy (R p.16). A Boss attacks once
 * for now too.
 */
export const enemyAttackCount = (_kind: EnemyKind): number => 1

/** The attacks an enemy still makes in this combat. A defeated enemy left the board (R p.27). */
export const attacksLeft = (enemy: Enemy, kind: EnemyKind): number =>
    enemy.defeated ? 0 : Math.max(0, enemyAttackCount(kind) - (enemy.attacks ?? 0))

/** The attacks left of all the enemies of a combat. */
export const enemyAttacksLeft = (views: EnemyView[]): number =>
    views.reduce((sum, view) => sum + attacksLeft(view.enemy, view.kind), 0)

/** The enemy after one of its attacks. */
export const recordEnemyAttack = (enemy: Enemy): Enemy => ({
    ...enemy,
    attacks: (enemy.attacks ?? 0) + 1
})

const cardOf = (kind: AttackCardKind) => ATTACK_CARDS.find((card) => card.kind === kind)

/**
 * The health a defending hero loses: the attack of the enemy plus the modifier of the card minus
 * the defense of the hero, at least 0 (R p.27). A Miss deals nothing (R p.17).
 */
export const healthLoss = (kind: EnemyKind, card: AttackCardKind, defense: number): number => {
    const modifier = cardOf(card)?.modifier ?? null
    return modifier === null ? 0 : Math.max(0, kind.attack + modifier - defense)
}

/** The ability that a card triggers: its slot, and the words of that slot ('' for none). */
export type TriggeredAbility = { slot: 1 | 2; words: string }

/**
 * The ability of the enemy that the card triggers (R p.17), or null for a card with no trigger.
 * Empty words: the enemy has no ability in that slot, so the modifier alone applies.
 */
export const triggeredAbility = (
    kind: EnemyKind,
    card: AttackCardKind
): TriggeredAbility | null => {
    const slot = cardOf(card)?.ability ?? null
    if (slot === null) return null
    return { slot, words: slot === 1 ? kind.ability1 : kind.ability2 }
}

/** "Attack 3 + 1 = 4": the attack of the enemy with the modifier of the card. */
export const enemyAttackLine = (kind: EnemyKind, card: AttackCardKind): string => {
    const modifier = cardOf(card)?.modifier ?? null
    if (modifier === null) return 'Miss: the attack misses'
    const sign = modifier < 0 ? '−' : '+'
    return `Attack ${kind.attack} ${sign} ${Math.abs(modifier)} = ${kind.attack + modifier}`
}
