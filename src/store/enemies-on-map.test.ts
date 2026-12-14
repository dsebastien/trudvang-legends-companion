import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import type { AppData, AttackCardKind, Campaign, Enemy, EnemyKind } from '../types'
import { cardsLeft } from '../domain/attack-deck'
import { MAX_ENEMIES_ON_MAP } from '../domain/enemies'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { formatOneLink, withoutIds } from '../test/share-links'
import { exportFile, loadAppData, parseImport, saveAppData, STORAGE_KEY } from './storage'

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

const standing = (id: string, damage: number, kindId = draugr.id): Enemy => ({
    id,
    kindId,
    damage,
    defeated: false
})

/** A campaign of 2 heroes with a Draugr kind and these enemies on the map. */
const withMap = (enemiesOnMap: unknown[]): Campaign => {
    const [first] = DEFAULT_CHARACTERS
    if (!first) throw new Error('The roster is empty')
    const campaign = createCampaign('Winter', [
        characterFromTemplate(first),
        customCharacter('Ulf')
    ])
    return { ...campaign, enemyKinds: [draugr], enemiesOnMap: enemiesOnMap as Enemy[] }
}

const campaignOf = (state: AppData): Campaign => {
    const campaign = state.campaigns[0]
    if (!campaign) throw new Error('No campaign')
    return campaign
}

const importOne = (campaign: unknown): Campaign => {
    const [imported] = parseImport(JSON.stringify({ campaigns: [campaign] }), [])
    if (!imported) throw new Error('No campaign imported')
    return imported
}

describe('enemies still on the map in the saved data', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('keeps the enemies on the map through a save, a load, a JSON export and a share link', async () => {
        const campaign = withMap([standing('a', 3), standing('b', 0)])
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        saveAppData(state)
        expect(campaignOf(loadAppData()).enemiesOnMap).toEqual([standing('a', 3), standing('b', 0)])
        const [imported] = parseImport(JSON.stringify(exportFile(state.campaigns)), [])
        expect(imported?.enemiesOnMap).toEqual([standing('a', 3), standing('b', 0)])
        const opened = parseShared(await decodeShare(await encodeShare(campaignOf(state))), [])
        // A share link gives fresh ids (ADR 0003).
        expect(withoutIds(opened).enemiesOnMap).toEqual(withoutIds(campaignOf(state)).enemiesOnMap)
        expect(opened.enemiesOnMap.map((enemy) => enemy.damage)).toEqual([3, 0])
    })

    it('loads an old save, an old export file and an old share link with an empty map', async () => {
        const { enemiesOnMap: _map, ...old } = withMap([standing('a', 3)])
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
        expect(campaignOf(loadAppData()).enemiesOnMap).toEqual([])
        expect(importOne(old).enemiesOnMap).toEqual([])
        const opened = parseShared(await decodeShare(await formatOneLink(old as Campaign)), [])
        expect(opened.enemiesOnMap).toEqual([])
    })

    it('drops an enemy on the map that is not valid, defeated, or at the health of its kind', () => {
        const imported = importOne(
            withMap([
                standing('a', 2),
                standing('b', 0, 'gone'),
                { id: 'c', kindId: draugr.id, damage: -1, defeated: false },
                { id: 'd', kindId: draugr.id, damage: 1, defeated: true },
                // Health 5: the damage of a defeated enemy (R p.12).
                standing('e', 5),
                'Draugr',
                { ...standing('a', 1), attacks: 1, pending: 'plus1' }
            ])
        )
        // The attack count and the drawn card belong to a combat: an enemy on the map has none.
        expect(imported.enemiesOnMap.map(({ kindId, damage }) => [kindId, damage])).toEqual([
            [draugr.id, 2],
            [draugr.id, 1]
        ])
        expect(imported.enemiesOnMap[1]).toEqual({
            id: imported.enemiesOnMap[1]?.id,
            kindId: draugr.id,
            damage: 1,
            defeated: false
        })
        expect(imported.enemiesOnMap[1]?.id).not.toBe('a')
    })
})

const undo = (state: AppData, id: string) =>
    reducer(state, { type: 'campaign/undo', campaignId: id })

const mapOf = (state: AppData) => campaignOf(state).enemiesOnMap

const enemiesIn = (state: AppData, combatId = 'c1'): Enemy[] =>
    campaignOf(state).combats.find((combat) => combat.id === combatId)?.enemies ?? []

/**
 * Lydana and Ulf in resolution against 3 Draugr (health 5, defense 2): Draugr 1 took 3 damage
 * and attacked Lydana, Draugr 2 is defeated, Draugr 3 holds a +1 card drawn in the app.
 */
const fought = () => {
    const campaign = withMap([])
    const id = campaign.id
    const [hero, other] = campaign.characters
    if (!hero || !other) throw new Error('No heroes')
    let state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    state = reducer(state, {
        type: 'combat/start',
        campaignId: id,
        combatId: 'c1',
        characterId: hero.id,
        others: [other.id],
        enemies: [{ kindId: draugr.id, count: 3 }]
    })
    const [first, second, third] = enemiesIn(state)
    if (!first || !second || !third) throw new Error('No enemies')
    const ids = { campaignId: id, combatId: 'c1' }
    state = reducer(state, {
        type: 'enemy/attack',
        ...ids,
        enemyId: first.id,
        characterId: hero.id,
        total: 5
    })
    state = reducer(state, { type: 'enemy/defeat', ...ids, enemyId: second.id })
    for (const characterId of [hero.id, other.id])
        state = reducer(state, { type: 'combat/stop', campaignId: id, characterId })
    state = reducer(state, { type: 'combat/resolve', ...ids })
    const card: AttackCardKind = 'zero'
    state = reducer(state, {
        type: 'enemy/attack-hero',
        ...ids,
        enemyId: first.id,
        characterId: hero.id,
        card,
        defense: 0
    })
    state = reducer(state, { type: 'attack-deck/mode', campaignId: id, mode: 'draw' })
    state = reducer(state, { type: 'enemy/draw-card', ...ids, enemyId: third.id, card: 'plus1' })
    return { state, id, hero, other, first, third }
}

const combatOver = (state: AppData, id: string, combatId = 'c1') =>
    reducer(state, { type: 'combat/end', campaignId: id, combatId, end: 'over' })

describe('enemies still on the map in the reducer', () => {
    it('"Combat over" moves the survivors to the map with their damage, as one undo step', () => {
        const { state, id, first, third } = fought()
        const over = combatOver(state, id)
        expect(campaignOf(over).combats).toEqual([])
        // Draugr 1 keeps its 3 damage but not its attack: it attacks again in its next combat.
        expect(mapOf(over)).toEqual([standing(first.id, 3), standing(third.id, 0)])
        const undone = undo(over, id)
        expect(mapOf(undone)).toEqual([])
        expect(enemiesIn(undone)).toEqual(enemiesIn(state))
    })

    it('adds the survivors after the enemies already on the map', () => {
        const { state, id, first, third } = fought()
        const seeded = {
            campaigns: state.campaigns.map((campaign) => ({
                ...campaign,
                enemiesOnMap: [standing('old', 1)]
            }))
        }
        expect(mapOf(combatOver(seeded, id)).map((enemy) => enemy.id)).toEqual([
            'old',
            first.id,
            third.id
        ])
    })

    it('"Enemies defeated" puts no enemy on the map', () => {
        const { state, id, first, third } = fought()
        let won = state
        for (const enemy of [first, third])
            won = reducer(won, {
                type: 'enemy/defeat',
                campaignId: id,
                combatId: 'c1',
                enemyId: enemy.id
            })
        won = reducer(won, { type: 'combat/end', campaignId: id, combatId: 'c1', end: 'victory' })
        expect(campaignOf(won).combats).toEqual([])
        expect(mapOf(won)).toEqual([])
    })

    it('"Start combat" takes the picked enemies off the map with their damage, and new ones', () => {
        const { state, id, hero, first, third } = fought()
        const over = combatOver(state, id)
        const started = reducer(over, {
            type: 'combat/start',
            campaignId: id,
            combatId: 'c2',
            characterId: hero.id,
            fromMap: [first.id],
            enemies: [{ kindId: draugr.id, count: 1 }]
        })
        const enemies = enemiesIn(started, 'c2')
        expect(enemies.map((enemy) => [enemy.damage, enemy.defeated])).toEqual([
            [3, false],
            [0, false]
        ])
        expect(enemies[0]?.id).toBe(first.id)
        expect(mapOf(started)).toEqual([standing(third.id, 0)])
        // One undo puts the enemy back on the map.
        const undone = undo(started, id)
        expect(campaignOf(undone).combats).toEqual([])
        expect(mapOf(undone)).toEqual(mapOf(over))
    })

    it('marks the enemies taken from the map, and "Remove" sends such an enemy back', () => {
        const { state, id, hero, first, third } = fought()
        const over = combatOver(state, id)
        const started = reducer(over, {
            type: 'combat/start',
            campaignId: id,
            combatId: 'c2',
            characterId: hero.id,
            fromMap: [first.id],
            enemies: [{ kindId: draugr.id, count: 1 }]
        })
        const [taken, fresh] = enemiesIn(started, 'c2')
        if (!taken || !fresh) throw new Error('No enemies')
        expect(taken.fromMap).toBe(true)
        expect(fresh.fromMap).toBeUndefined()
        const remove = (data: AppData, enemyId: string) =>
            reducer(data, { type: 'enemy/remove', campaignId: id, combatId: 'c2', enemyId })
        // Back on the map with its damage, as the newest enemy there.
        const back = remove(started, taken.id)
        expect(enemiesIn(back, 'c2')).toEqual([fresh])
        expect(mapOf(back)).toEqual([standing(third.id, 0), standing(first.id, 3)])
        // One undo takes it back into the combat and off the map.
        const undone = undo(back, id)
        expect(enemiesIn(undone, 'c2')).toEqual([taken, fresh])
        expect(mapOf(undone)).toEqual(mapOf(started))
        // A new enemy just leaves the combat: the map does not change.
        const gone = remove(started, fresh.id)
        expect(enemiesIn(gone, 'c2')).toEqual([taken])
        expect(mapOf(gone)).toBe(mapOf(started))
        expect(mapOf(undo(gone, id))).toBe(mapOf(started))
    })

    it('keeps the mark of an enemy taken from the map through a save, and loads old saves without it', () => {
        const { state, id, hero, first } = fought()
        const started = reducer(combatOver(state, id), {
            type: 'combat/start',
            campaignId: id,
            combatId: 'c2',
            characterId: hero.id,
            fromMap: [first.id]
        })
        saveAppData(started)
        expect(enemiesIn(loadAppData(), 'c2')[0]?.fromMap).toBe(true)
        // A mark that is not true is dropped; a save from before the mark has none.
        const raw = JSON.parse(JSON.stringify(campaignOf(started))) as {
            combats: { enemies: Record<string, unknown>[] }[]
        }
        const enemy = raw.combats[0]?.enemies[0]
        if (!enemy) throw new Error('No enemy')
        enemy['fromMap'] = 'yes'
        expect(importOne(raw).combats[0]?.enemies?.[0]?.fromMap).toBeUndefined()
        delete enemy['fromMap']
        expect(importOne(raw).combats[0]?.enemies?.[0]).toEqual(standing(first.id, 3))
    })

    it('ignores an enemy id that is not on the map', () => {
        const { state, id, hero } = fought()
        const over = combatOver(state, id)
        const started = reducer(over, {
            type: 'combat/start',
            campaignId: id,
            combatId: 'c2',
            characterId: hero.id,
            fromMap: ['nope']
        })
        expect(enemiesIn(started, 'c2')).toEqual([])
        expect(mapOf(started)).toBe(mapOf(over))
    })

    it('removes an enemy from the map as one undo step', () => {
        const { state, id, first, third } = fought()
        const over = combatOver(state, id)
        const removed = reducer(over, {
            type: 'enemy/remove-from-map',
            campaignId: id,
            enemyId: first.id
        })
        expect(mapOf(removed)).toEqual([standing(third.id, 0)])
        expect(campaignOf(removed).undo.at(-1)?.kind).toBe('enemy-map-remove')
        expect(mapOf(undo(removed, id))).toEqual(mapOf(over))
        expect(reducer(over, { type: 'enemy/remove-from-map', campaignId: id, enemyId: 'x' })).toBe(
            over
        )
    })

    it('"End adventure" empties the map, in its single undo step (R p.9, p.33)', () => {
        const { state, id, first, third } = fought()
        const over = combatOver(state, id)
        // Draugr 1 with 3 damage and Draugr 3 with none stay on the map after the combat.
        expect(mapOf(over)).toEqual([standing(first.id, 3), standing(third.id, 0)])
        const ended = reducer(over, { type: 'campaign/end-adventure', campaignId: id })
        expect(mapOf(ended)).toEqual([])
        // The rest of the end is in the same step: the deck is full again (12 cards).
        expect(campaignOf(ended).attackDeck.revealed).toEqual([])
        const undone = undo(ended, id)
        expect(mapOf(undone)).toEqual([standing(first.id, 3), standing(third.id, 0)])
        expect(campaignOf(undone).attackDeck).toEqual(campaignOf(over).attackDeck)
        expect(campaignOf(undone).undo).toEqual(campaignOf(over).undo)
    })

    it('"End adventure" empties the map even when nothing else changes', () => {
        const campaign = withMap([standing('a', 2)])
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        const ended = reducer(state, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(mapOf(ended)).toEqual([])
        expect(mapOf(undo(ended, campaign.id))).toEqual([standing('a', 2)])
    })

    it('keeps a kind that an enemy on the map uses', () => {
        const { state, id } = fought()
        const over = combatOver(state, id)
        expect(
            kindsAfter(
                reducer(over, { type: 'enemy-kind/remove', campaignId: id, kindId: draugr.id })
            )
        ).toEqual(['Draugr'])
    })

    it('drops off the map an enemy that a lower health defeats, in the undo step of the edit', () => {
        const { state, id, third } = fought()
        const over = combatOver(state, id)
        const { id: _id, ...stats } = draugr
        const edited = reducer(over, {
            type: 'enemy-kind/edit',
            campaignId: id,
            kindId: draugr.id,
            kind: { ...stats, health: 3 }
        })
        expect(mapOf(edited)).toEqual([standing(third.id, 0)])
        expect(mapOf(undo(edited, id))).toEqual(mapOf(over))
    })

    it('undoes a step of the map after a reload', () => {
        const { state, id, first } = fought()
        const over = combatOver(state, id)
        const removed = reducer(over, {
            type: 'enemy/remove-from-map',
            campaignId: id,
            enemyId: first.id
        })
        saveAppData(removed)
        expect(mapOf(undo(loadAppData(), id))).toEqual(mapOf(over))
    })

    it('keeps the removal step when the hero that owns it leaves the party', () => {
        const { state, id, hero, other, first } = fought()
        const over = combatOver(state, id)
        const selected = reducer(over, {
            type: 'character/select',
            campaignId: id,
            characterId: other.id
        })
        const removed = reducer(selected, {
            type: 'enemy/remove-from-map',
            campaignId: id,
            enemyId: first.id
        })
        expect(campaignOf(removed).undo.at(-1)?.characterId).toBe(other.id)
        const left = reducer(removed, {
            type: 'character/remove',
            campaignId: id,
            characterId: other.id
        })
        const undone = undo(left, id)
        expect(mapOf(undone)).toEqual(mapOf(over))
        expect(campaignOf(undone).characters.map((item) => item.id)).toEqual([hero.id])
    })
})

const kindsAfter = (state: AppData) => campaignOf(state).enemyKinds.map((kind) => kind.name)

describe('enemies still on the map on load', () => {
    it('gives a map enemy a new id when an enemy of a combat already uses its id', () => {
        const campaign = withMap([standing('a', 2), standing('b', 1)])
        const [hero] = campaign.characters
        if (!hero) throw new Error('No hero')
        const started = reducer(
            { campaigns: [campaign] },
            {
                type: 'combat/start',
                campaignId: campaign.id,
                combatId: 'c1',
                characterId: hero.id,
                enemies: [{ kindId: draugr.id, count: 1 }]
            }
        )
        const saved = campaignOf(started)
        const [fighting] = saved.combats[0]?.enemies ?? []
        if (!fighting) throw new Error('No enemy in the combat')
        const imported = importOne({
            ...saved,
            enemiesOnMap: [standing(fighting.id, 2), standing('b', 1)]
        })
        expect(imported.combats[0]?.enemies?.[0]?.id).toBe(fighting.id)
        expect(imported.enemiesOnMap.map((enemy) => enemy.damage)).toEqual([2, 1])
        expect(imported.enemiesOnMap[0]?.id).not.toBe(fighting.id)
        expect(imported.enemiesOnMap[1]?.id).toBe('b')
    })

    it('keeps the 100 newest enemies on the map, as the app does', () => {
        const list = Array.from({ length: MAX_ENEMIES_ON_MAP + 2 }, (_, index) =>
            standing(`m${index}`, 0)
        )
        const imported = importOne(withMap(list))
        expect(imported.enemiesOnMap).toHaveLength(MAX_ENEMIES_ON_MAP)
        expect(imported.enemiesOnMap[0]?.id).toBe('m2')
        expect(imported.enemiesOnMap.at(-1)?.id).toBe(`m${MAX_ENEMIES_ON_MAP + 1}`)
    })
})

describe('a card drawn for an enemy that survives', () => {
    it('stays revealed after "Combat over": 11 cards left, and the enemy on the map has none', () => {
        const campaign = withMap([])
        const id = campaign.id
        const [hero] = campaign.characters
        if (!hero) throw new Error('No hero')
        let state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        state = reducer(state, {
            type: 'combat/start',
            campaignId: id,
            combatId: 'c1',
            characterId: hero.id,
            enemies: [{ kindId: draugr.id, count: 1 }]
        })
        const [enemy] = campaignOf(state).combats[0]?.enemies ?? []
        if (!enemy) throw new Error('No enemy')
        state = reducer(state, { type: 'combat/stop', campaignId: id, characterId: hero.id })
        state = reducer(state, { type: 'combat/resolve', campaignId: id, combatId: 'c1' })
        state = reducer(state, { type: 'attack-deck/mode', campaignId: id, mode: 'draw' })
        state = reducer(state, {
            type: 'enemy/draw-card',
            campaignId: id,
            combatId: 'c1',
            enemyId: enemy.id,
            card: 'plus2'
        })
        const over = reducer(state, {
            type: 'combat/end',
            campaignId: id,
            combatId: 'c1',
            end: 'over'
        })
        const deck = campaignOf(over).attackDeck
        // 12 cards, 1 drawn: the card left the deck at the draw and stays out until a shuffle.
        expect(Object.values(cardsLeft(deck)).reduce((sum, count) => sum + count, 0)).toBe(11)
        expect(deck.revealed).toEqual(['plus2'])
        expect(campaignOf(over).enemiesOnMap).toEqual([standing(enemy.id, 0)])
    })
})

describe('a Boss still on the map', () => {
    it('leaves the map when a hero leaves and its damage reaches its new health (R p.17)', () => {
        const giant: EnemyKind = {
            ...draugr,
            id: 'giant',
            name: 'Frost giant',
            health: 10,
            boss: true
        }
        // 2 heroes: health 20. 12 damage stands; with 1 hero (health 10), it is defeated.
        const campaign = {
            ...withMap([standing('g', 12, giant.id), standing('d', 1)]),
            enemyKinds: [draugr, giant]
        }
        const [, ulf] = campaign.characters
        if (!ulf) throw new Error('No second hero')
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        expect(importOne(campaign).enemiesOnMap.map((enemy) => enemy.id)).toEqual(['g', 'd'])
        const left = reducer(state, {
            type: 'character/remove',
            campaignId: campaign.id,
            characterId: ulf.id
        })
        expect(mapOf(left)).toEqual([standing('d', 1)])
    })
})
