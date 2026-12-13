import type { Campaign, Combat, Enemy, EnemyKind } from '../types'

/** The highest health, attack or defense the players can type for an enemy kind. */
export const MAX_ENEMY_STAT = 99
/** The most enemy kinds a campaign keeps. */
export const MAX_ENEMY_KINDS = 50
/** The most enemies in one combat. */
export const MAX_ENEMIES_IN_COMBAT = 20
export const MAX_ENEMY_NAME = 60
/** The short words of an ability: a reminder, never the card text. */
export const MAX_ABILITY_TEXT = 40

/** What the players type for an enemy kind. */
export type EnemyKindInput = Omit<EnemyKind, 'id'>

const isStat = (value: unknown, min: number): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= MAX_ENEMY_STAT

const words = (value: unknown, max: number): string =>
    typeof value === 'string' ? value.trim().slice(0, max) : ''

/**
 * The enemy kind the players typed, trimmed, or null when it has no name, a health under 1, or
 * a stat that is not a whole number from 0 to 99.
 */
export const enemyKindFrom = (input: Partial<Record<keyof EnemyKindInput, unknown>>) => {
    const name = words(input.name, MAX_ENEMY_NAME)
    if (name === '') return null
    const { health, attack, defense } = input
    if (!isStat(health, 1) || !isStat(attack, 0) || !isStat(defense, 0)) return null
    const kind: EnemyKindInput = {
        name,
        health,
        attack,
        defense,
        ability1: words(input.ability1, MAX_ABILITY_TEXT),
        ability2: words(input.ability2, MAX_ABILITY_TEXT),
        boss: input.boss === true,
        elite: input.elite === true
    }
    return kind
}

/** "Ability 1: Poison · Ability 2: Fear", or an empty line when the kind has no ability. */
export const abilityLine = (kind: Pick<EnemyKind, 'ability1' | 'ability2'>): string =>
    [kind.ability1 && `Ability 1: ${kind.ability1}`, kind.ability2 && `Ability 2: ${kind.ability2}`]
        .filter(Boolean)
        .join(' · ')

/** The enemies of a combat: none in a combat with no enemy, or saved before enemies. */
export const enemiesOf = (combat: Combat): Enemy[] => combat.enemies ?? []

/** True when an enemy of a combat is of this kind: the kind cannot be removed then. */
export const isEnemyKindInUse = (combats: Combat[], kindId: string): boolean =>
    combats.some((combat) => enemiesOf(combat).some((enemy) => enemy.kindId === kindId))

/** A kind and the number of its enemies in the region, picked at the start of a combat. */
export type EnemyPick = { kindId: string; count: number }

/**
 * The enemies of the region, at full health (R p.16), in the order of the picks. A pick of an
 * unknown kind, or with a count that is not a whole number above 0, adds none. The list stops
 * at 20 enemies.
 */
export const enemiesFor = (
    picks: EnemyPick[],
    kinds: EnemyKind[],
    makeId: () => string
): Enemy[] => {
    const enemies: Enemy[] = []
    for (const { kindId, count } of picks) {
        if (!kinds.some((kind) => kind.id === kindId)) continue
        if (!Number.isInteger(count) || count < 1) continue
        for (let index = 0; index < count && enemies.length < MAX_ENEMIES_IN_COMBAT; index++)
            enemies.push({ id: makeId(), kindId, damage: 0, defeated: false })
    }
    return enemies
}

/** The maximum health of an enemy: the health of its kind (R p.16). */
export const enemyMaxHealth = (kind: EnemyKind): number => kind.health

/** The health left of an enemy: its maximum health minus the damage, at least 0 (R p.12). */
export const healthLeft = (enemy: Enemy, kind: EnemyKind): number =>
    enemy.defeated ? 0 : Math.max(0, enemyMaxHealth(kind) - enemy.damage)

/** An enemy is defeated when its damage reaches its health, or when an effect defeats it (R p.12). */
export const isEnemyDefeated = (enemy: Enemy, kind: EnemyKind): boolean =>
    healthLeft(enemy, kind) === 0

/**
 * The damage of a hero attack: the attack total minus the defense of the enemy, at least 0
 * (R p.27). The damage above the health left is lost (R p.12).
 */
export const attackDamage = (enemy: Enemy, kind: EnemyKind, total: number): number =>
    Math.min(Math.max(0, total - kind.defense), healthLeft(enemy, kind))

/** The enemy after a hero attack with this attack total. */
export const hitEnemy = (enemy: Enemy, kind: EnemyKind, total: number): Enemy => {
    const damage = attackDamage(enemy, kind, total)
    return damage === 0 ? enemy : { ...enemy, damage: enemy.damage + damage }
}

/** The enemy after an effect that defeats it at once. */
export const defeatEnemy = (enemy: Enemy): Enemy =>
    enemy.defeated ? enemy : { ...enemy, defeated: true }

/** An enemy as the combat panel shows it. */
export type EnemyView = {
    enemy: Enemy
    kind: EnemyKind
    /** The name of the kind, with a number when the combat has several enemies of that kind. */
    label: string
    maxHealth: number
    healthLeft: number
    defeated: boolean
}

/** The enemies of a combat with their kind. An enemy whose kind is unknown is left out. */
export const enemyViews = (enemies: Enemy[], kinds: EnemyKind[]): EnemyView[] => {
    const known = enemies.flatMap((enemy) => {
        const kind = kinds.find((item) => item.id === enemy.kindId)
        return kind ? [{ enemy, kind }] : []
    })
    return known.map(({ enemy, kind }, index) => {
        const same = known.filter((item) => item.kind.id === kind.id)
        const number = known.slice(0, index).filter((item) => item.kind.id === kind.id).length + 1
        return {
            enemy,
            kind,
            label: same.length > 1 ? `${kind.name} ${number}` : kind.name,
            maxHealth: enemyMaxHealth(kind),
            healthLeft: healthLeft(enemy, kind),
            defeated: isEnemyDefeated(enemy, kind)
        }
    })
}

/** True when the combat has enemies and the last one has fallen: the region is free (R p.27). */
export const areAllEnemiesDefeated = (enemies: Enemy[], kinds: EnemyKind[]): boolean => {
    const views = enemyViews(enemies, kinds)
    return views.length > 0 && views.every((view) => view.defeated)
}

/**
 * The enemies of a combat still standing, or undefined when the combat has no enemy in the app:
 * the players then end it at the table, as before enemies.
 */
export const enemiesLeftIn = (
    campaign: Pick<Campaign, 'combats' | 'enemyKinds'>,
    combatId: string
): number | undefined => {
    const combat = campaign.combats.find((item) => item.id === combatId)
    const views = combat ? enemyViews(enemiesOf(combat), campaign.enemyKinds) : []
    return views.length === 0 ? undefined : views.filter((view) => !view.defeated).length
}
