import type { Campaign, Combat, Enemy, EnemyKind } from '../types'

/** The highest health, attack or defense the players can type for an enemy kind. */
export const MAX_ENEMY_STAT = 99
/** The most enemy kinds a campaign keeps. */
export const MAX_ENEMY_KINDS = 50
/** The most enemies in one combat. */
export const MAX_ENEMIES_IN_COMBAT = 20
/** The most enemies still on the map: the newest stay. */
export const MAX_ENEMIES_ON_MAP = 100
export const MAX_ENEMY_NAME = 60
/** The words of an ability, its name and effect: a reminder in the players' own words, never the card text. */
export const MAX_ABILITY_TEXT = 80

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

/**
 * True when an enemy of a combat, or an enemy still on the map, is of this kind: the kind cannot
 * be removed then.
 */
export const isEnemyKindInUse = (combats: Combat[], kindId: string, onMap: Enemy[] = []): boolean =>
    onMap.some((enemy) => enemy.kindId === kindId) ||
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

/**
 * The heroes in the game: the heroes of the campaign (R p.17). A Boss scales with them. A
 * campaign with no hero yet counts as 1, so a Boss keeps the health of its kind.
 */
export const heroesInGame = (campaign: { characters: readonly unknown[] }): number =>
    Math.max(1, campaign.characters.length)

/**
 * The maximum health of an enemy: the health of its kind (R p.16). A Boss has that health
 * multiplied by the number of heroes in the game: health 10 with 3 heroes is 30 (R p.17).
 */
export const enemyMaxHealth = (kind: EnemyKind, heroes: number): number =>
    kind.boss ? kind.health * heroes : kind.health

/**
 * The attacks of an enemy in one combat: 1 for a non-Boss enemy (R p.16). A Boss attacks once
 * per hero in the game, each attack with its own enemy attack card (R p.17).
 */
export const enemyAttackCount = (kind: EnemyKind, heroes: number): number =>
    kind.boss ? heroes : 1

/** The attacks an enemy still makes in this combat. A defeated enemy left the board (R p.27). */
export const attacksLeft = (enemy: Enemy, kind: EnemyKind, heroes: number): number =>
    enemy.defeated ? 0 : Math.max(0, enemyAttackCount(kind, heroes) - (enemy.attacks ?? 0))

/**
 * The enemy without the card drawn for its next attack when it makes no more attack: it is
 * defeated, or a hero left and a Boss has made all its attacks. The card was revealed, so it
 * stays with the revealed cards of the deck until the next shuffle, as at the table.
 */
export const withoutSpentCard = (enemy: Enemy, kind: EnemyKind, heroes: number): Enemy => {
    if (enemy.pending === undefined || attacksLeft(enemy, kind, heroes) > 0) return enemy
    const { pending: _pending, ...rest } = enemy
    return rest
}

/**
 * "Boss: health 10 × 3 heroes = 30, 3 attacks (R p.17)": how a Boss scales with the heroes in the
 * game. Empty for an enemy that is not a Boss.
 */
export const bossLine = (kind: EnemyKind, heroes: number): string => {
    if (!kind.boss) return ''
    const attacks = enemyAttackCount(kind, heroes)
    return `Boss: health ${kind.health} × ${heroes} ${heroes === 1 ? 'hero' : 'heroes'} = ${enemyMaxHealth(kind, heroes)}, ${attacks} ${attacks === 1 ? 'attack' : 'attacks'} (R p.17)`
}

/**
 * The health left of an enemy: its maximum health minus the damage, at least 0 (R p.12). A
 * defeated enemy has none, whatever the health of its kind now.
 */
export const healthLeft = (enemy: Enemy, kind: EnemyKind, heroes: number): number =>
    enemy.defeated ? 0 : Math.max(0, enemyMaxHealth(kind, heroes) - enemy.damage)

/**
 * An enemy is defeated when its damage reaches its health or an effect defeats it (R p.12). It
 * leaves the board (R p.27), so it stays defeated for good: the flag is stored, never derived from
 * the health of its kind now.
 */
export const isEnemyDefeated = (enemy: Enemy): boolean => enemy.defeated

/**
 * The enemy once its damage is checked against its maximum health: when the damage reaches that
 * health, the enemy is defeated and its damage stops at that health (R p.12). Unchanged
 * otherwise.
 */
export const settleEnemy = (enemy: Enemy, kind: EnemyKind, heroes: number): Enemy => {
    const max = enemyMaxHealth(kind, heroes)
    if (enemy.defeated || enemy.damage < max) return enemy
    return { ...enemy, damage: max, defeated: true }
}

/**
 * The damage of a hero attack: the attack total minus the defense of the enemy, at least 0
 * (R p.27). The damage above the health left is lost (R p.12).
 */
export const attackDamage = (
    enemy: Enemy,
    kind: EnemyKind,
    total: number,
    heroes: number
): number => Math.min(Math.max(0, total - kind.defense), healthLeft(enemy, kind, heroes))

/** The enemy after a hero attack with this attack total. */
export const hitEnemy = (enemy: Enemy, kind: EnemyKind, total: number, heroes: number): Enemy => {
    const damage = attackDamage(enemy, kind, total, heroes)
    return damage === 0
        ? enemy
        : settleEnemy({ ...enemy, damage: enemy.damage + damage }, kind, heroes)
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

/**
 * The enemies of a combat with their kind, for a game with this number of heroes. An enemy whose
 * kind is unknown is left out.
 */
export const enemyViews = (enemies: Enemy[], kinds: EnemyKind[], heroes: number): EnemyView[] => {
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
            maxHealth: enemyMaxHealth(kind, heroes),
            healthLeft: healthLeft(enemy, kind, heroes),
            defeated: isEnemyDefeated(enemy)
        }
    })
}

/** The enemies of a combat with their kind, for the heroes of the campaign. */
export const enemyViewsOf = (
    campaign: Pick<Campaign, 'enemyKinds' | 'characters'>,
    combat: Combat
): EnemyView[] => enemyViews(enemiesOf(combat), campaign.enemyKinds, heroesInGame(campaign))

/** True when the combat has enemies and the last one has fallen: the region is free (R p.27). */
export const areAllEnemiesDefeated = (
    enemies: Enemy[],
    kinds: EnemyKind[],
    heroes: number
): boolean => {
    const views = enemyViews(enemies, kinds, heroes)
    return views.length > 0 && views.every((view) => view.defeated)
}

/**
 * The line under the heading of a combat that names its enemies: the standing ones grouped by kind
 * with a count, in order of first appearance ("vs Draugr \u00d72, Draugr chief"). "All enemies
 * defeated" when none is left, undefined when the combat has no enemy in the app. The app keeps no
 * region name for a combat, so the line shows none.
 */
export const enemiesLine = (views: EnemyView[]): string | undefined => {
    if (views.length === 0) return undefined
    const counts = new Map<string, { name: string; count: number }>()
    for (const view of views) {
        if (view.defeated) continue
        const group = counts.get(view.kind.name)
        if (group) group.count += 1
        else counts.set(view.kind.name, { name: view.kind.name, count: 1 })
    }
    if (counts.size === 0) return 'All enemies defeated'
    const names = [...counts.values()].map((g) =>
        g.count > 1 ? `${g.name} \u00d7${g.count}` : g.name
    )
    return `vs ${names.join(', ')}`
}

/**
 * The enemies of a combat still standing, or undefined when the combat has no enemy in the app:
 * the players then end it at the table, as before enemies.
 */
export const enemiesLeftIn = (
    campaign: Pick<Campaign, 'combats' | 'enemyKinds' | 'characters'>,
    combatId: string
): number | undefined => {
    const combat = campaign.combats.find((item) => item.id === combatId)
    const views = combat ? enemyViewsOf(campaign, combat) : []
    return views.length === 0 ? undefined : views.filter((view) => !view.defeated).length
}

/** An enemy that an edit of its kind defeats: its label in its combat and its damage. */
export type DefeatedByEdit = { label: string; damage: number }

/** The standing enemies of a list that the edited kind defeats, with their label and damage. */
const defeatedIn = (
    enemies: Enemy[],
    kinds: EnemyKind[],
    edited: EnemyKind,
    heroes: number,
    suffix = ''
): DefeatedByEdit[] =>
    enemyViews(enemies, kinds, heroes)
        .filter(
            (view) =>
                view.kind.id === edited.id &&
                !view.defeated &&
                settleEnemy(view.enemy, edited, heroes) !== view.enemy
        )
        .map((view) => ({ label: `${view.label}${suffix}`, damage: view.enemy.damage }))

/**
 * The standing enemies of running combats, and the enemies still on the map, that the edited kind
 * defeats: its new health is at or below their damage (R p.12). The players see them before they
 * save the edit.
 */
export const defeatedByKindEdit = (
    campaign: Pick<Campaign, 'combats' | 'enemyKinds' | 'characters'> &
        Partial<Pick<Campaign, 'enemiesOnMap'>>,
    edited: EnemyKind
): DefeatedByEdit[] => {
    const heroes = heroesInGame(campaign)
    return [
        ...campaign.combats.flatMap((combat) =>
            defeatedIn(enemiesOf(combat), campaign.enemyKinds, edited, heroes)
        ),
        ...defeatedIn(
            campaign.enemiesOnMap ?? [],
            campaign.enemyKinds,
            edited,
            heroes,
            ' on the map'
        )
    ]
}

/**
 * The combats with each enemy settled by `settle`. The same list when no enemy changes, and the
 * same combat for a combat whose enemies stay as they are.
 */
const settleCombats = (combats: Combat[], settle: (enemy: Enemy) => Enemy): Combat[] => {
    const next = combats.map((combat) => {
        const enemies = enemiesOf(combat)
        const settled = enemies.map(settle)
        return settled.every((enemy, index) => enemy === enemies[index])
            ? combat
            : { ...combat, enemies: settled }
    })
    return next.some((combat, index) => combat !== combats[index]) ? next : combats
}

/**
 * The combats after an edit of a kind: each enemy of that kind whose damage reaches the new
 * health is defeated (R p.12). The same list when the edit defeats nobody.
 */
export const combatsAfterKindEdit = (
    combats: Combat[],
    edited: EnemyKind,
    heroes: number
): Combat[] =>
    settleCombats(combats, (enemy) =>
        enemy.kindId === edited.id
            ? withoutSpentCard(settleEnemy(enemy, edited, heroes), edited, heroes)
            : enemy
    )

/**
 * The combats once the number of heroes in the game changed: a Boss whose damage reaches its new
 * health is defeated (R p.12, p.17). The same list when nobody falls.
 */
export const combatsAfterHeroCount = (
    combats: Combat[],
    kinds: EnemyKind[],
    heroes: number
): Combat[] =>
    settleCombats(combats, (enemy) => {
        const kind = kinds.find((item) => item.id === enemy.kindId)
        return kind ? withoutSpentCard(settleEnemy(enemy, kind, heroes), kind, heroes) : enemy
    })

/**
 * The enemies of a combat that survive it, for the map: the standing ones, with their damage
 * (R p.27). They have made no attack and hold no drawn card in their next combat (R p.16).
 */
export const survivorsOf = (enemies: Enemy[]): Enemy[] =>
    enemies
        .filter((enemy) => !enemy.defeated)
        .map(({ id, kindId, damage }) => ({ id, kindId, damage, defeated: false }))

/** The enemies on the map with the survivors of a combat after them; the newest 100 stay. */
export const withSurvivors = (onMap: Enemy[], survivors: Enemy[]): Enemy[] =>
    survivors.length === 0 ? onMap : [...onMap, ...survivors].slice(-MAX_ENEMIES_ON_MAP)

/**
 * The enemies of a new combat: the enemies on the map that the players picked, with their damage,
 * in the order of the map, then the new enemies of the picks. The list stops at 20 enemies; the
 * picked enemies past that stay on the map.
 */
export const takeFromMap = (
    onMap: Enemy[],
    pickedIds: string[],
    picks: EnemyPick[],
    kinds: EnemyKind[],
    makeId: () => string
): { enemies: Enemy[]; onMap: Enemy[] } => {
    const taken = onMap
        .filter(
            (enemy) =>
                pickedIds.includes(enemy.id) && kinds.some((kind) => kind.id === enemy.kindId)
        )
        .slice(0, MAX_ENEMIES_IN_COMBAT)
    const fresh = enemiesFor(picks, kinds, makeId).slice(0, MAX_ENEMIES_IN_COMBAT - taken.length)
    return {
        // Marked, so that "Remove" can send them back to the map.
        enemies: [...taken.map((enemy): Enemy => ({ ...enemy, fromMap: true })), ...fresh],
        onMap: taken.length === 0 ? onMap : onMap.filter((enemy) => !taken.includes(enemy))
    }
}

/**
 * The enemies on the map after an edit of a kind: an enemy of that kind whose damage reaches the
 * new health is defeated and leaves the map (R p.12). The same list when the edit defeats nobody.
 */
export const mapAfterKindEdit = (onMap: Enemy[], edited: EnemyKind, heroes: number): Enemy[] => {
    const next = onMap.filter(
        (enemy) => enemy.kindId !== edited.id || !settleEnemy(enemy, edited, heroes).defeated
    )
    return next.length === onMap.length ? onMap : next
}

/**
 * The enemies on the map once the number of heroes in the game changed: a Boss whose damage
 * reaches its new health is defeated and leaves the map (R p.12, p.17). The same list when nobody
 * falls.
 */
export const mapAfterHeroCount = (onMap: Enemy[], kinds: EnemyKind[], heroes: number): Enemy[] => {
    const next = onMap.filter((enemy) => {
        const kind = kinds.find((item) => item.id === enemy.kindId)
        return !kind || !settleEnemy(enemy, kind, heroes).defeated
    })
    return next.length === onMap.length ? onMap : next
}
