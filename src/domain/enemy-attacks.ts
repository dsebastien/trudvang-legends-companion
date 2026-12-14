import type {
    AttackCardKind,
    Campaign,
    CampaignCharacter,
    Combat,
    Enemy,
    EnemyKind
} from '../types'
import { ATTACK_CARDS, canReveal } from './attack-deck'
import { enemiesOf, enemyMaxHealth, enemyViews, heroesInGame, type EnemyView } from './enemies'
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
 * per hero in the game, each attack with its own enemy attack card (R p.17).
 */
export const enemyAttackCount = (kind: EnemyKind, heroes: number): number =>
    kind.boss ? Math.max(1, heroes) : 1

/**
 * "Boss: health 10 × 3 heroes = 30, 3 attacks (R p.17)": how a Boss scales with the heroes in the
 * game. Empty for an enemy that is not a Boss.
 */
export const bossLine = (kind: EnemyKind, heroes: number): string => {
    if (!kind.boss) return ''
    const count = Math.max(1, heroes)
    const attacks = enemyAttackCount(kind, heroes)
    return `Boss: health ${kind.health} × ${count} ${count === 1 ? 'hero' : 'heroes'} = ${enemyMaxHealth(kind, heroes)}, ${attacks} ${attacks === 1 ? 'attack' : 'attacks'} (R p.17)`
}

/** The attacks an enemy still makes in this combat. A defeated enemy left the board (R p.27). */
export const attacksLeft = (enemy: Enemy, kind: EnemyKind, heroes: number): number =>
    enemy.defeated ? 0 : Math.max(0, enemyAttackCount(kind, heroes) - (enemy.attacks ?? 0))

/** The attacks left of all the enemies of a combat. */
export const enemyAttacksLeft = (views: EnemyView[], heroes: number): number =>
    views.reduce((sum, view) => sum + attacksLeft(view.enemy, view.kind, heroes), 0)

/** The enemy after one of its attacks: the card drawn for it, if any, is used. */
export const recordEnemyAttack = (enemy: Enemy): Enemy => {
    const { pending: _pending, ...rest } = enemy
    return { ...rest, attacks: (enemy.attacks ?? 0) + 1 }
}

/** The enemy with the card drawn in the app for its next attack. */
export const withPendingCard = (enemy: Enemy, card: AttackCardKind): Enemy => ({
    ...enemy,
    pending: card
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

/** One enemy attack, as the players set it up: the enemy, the defending hero and the card. */
export type EnemyAttackInput = {
    combatId: string
    enemyId: string
    characterId: string
    card: AttackCardKind
}

/**
 * Why an enemy attack cannot apply now: the combat is not in resolution, the enemy has no attack
 * left (or is gone), the hero cannot defend, or the deck no longer holds the card.
 */
export type EnemyAttackBlock = 'not-resolution' | 'no-attack' | 'defender' | 'card'

/**
 * Why the enemy attack cannot apply to the campaign as it is now, or null when it can. The
 * campaign can change while the players set the attack up, for example with an undo.
 */
export const enemyAttackBlock = (
    campaign: Pick<Campaign, 'combats' | 'enemyKinds' | 'characters' | 'attackDeck'>,
    attack: EnemyAttackInput
): EnemyAttackBlock | null => {
    const view = attackingEnemy(campaign, attack)
    if (typeof view === 'string') return view
    const combat = campaign.combats.find((item) => item.id === attack.combatId)
    const defender = campaign.characters.find((item) => item.id === attack.characterId)
    if (!combat || !defender || !canDefend(combat, defender)) return 'defender'
    // A card drawn in the app is final: it left the deck at the draw and no other card applies.
    const { pending } = view.enemy
    if (pending !== undefined) return attack.card === pending ? null : 'card'
    return canReveal(campaign.attackDeck, attack.card) ? null : 'card'
}

/** The enemy whose attack the players set up, or why it cannot attack now. */
const attackingEnemy = (
    campaign: Pick<Campaign, 'combats' | 'enemyKinds' | 'characters'>,
    target: { combatId: string; enemyId: string }
): EnemyView | 'not-resolution' | 'no-attack' => {
    const combat = campaign.combats.find((item) => item.id === target.combatId)
    if (!combat?.resolution) return 'not-resolution'
    const heroes = heroesInGame(campaign)
    const view = enemyViews(enemiesOf(combat), campaign.enemyKinds, heroes).find(
        (item) => item.enemy.id === target.enemyId
    )
    return !view || attacksLeft(view.enemy, view.kind, heroes) === 0 ? 'no-attack' : view
}

/** Why the app cannot draw a card for an enemy now: as for an attack, or a card already drawn. */
export type EnemyDrawBlock = 'not-resolution' | 'no-attack' | 'pending' | 'card'

/**
 * Why the app cannot draw this card for the next attack of an enemy, or null when it can: the
 * combat is in resolution, the enemy has an attack left and no card drawn yet, and the deck holds
 * the card.
 */
export const enemyDrawBlock = (
    campaign: Pick<Campaign, 'combats' | 'enemyKinds' | 'characters' | 'attackDeck'>,
    target: { combatId: string; enemyId: string },
    card: AttackCardKind
): EnemyDrawBlock | null => {
    const view = attackingEnemy(campaign, target)
    if (typeof view === 'string') return view
    if (view.enemy.pending !== undefined) return 'pending'
    return canReveal(campaign.attackDeck, card) ? null : 'card'
}

/** "Attack 3 + 1 = 4": the attack of the enemy with the modifier of the card. */
export const enemyAttackLine = (kind: EnemyKind, card: AttackCardKind): string => {
    const modifier = cardOf(card)?.modifier ?? null
    if (modifier === null) return 'Miss: the attack misses'
    const sign = modifier < 0 ? '−' : '+'
    return `Attack ${kind.attack} ${sign} ${Math.abs(modifier)} = ${kind.attack + modifier}`
}
