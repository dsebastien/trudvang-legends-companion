import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import type { EnemyKindInput } from '../domain/enemies'
import type { AppData, Campaign, Enemy } from '../types'
import { reducer, type Action } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { formatOneLink, withoutIds } from '../test/share-links'
import { exportFile, loadAppData, parseImport, saveAppData, STORAGE_KEY } from './storage'

const draugr: EnemyKindInput = {
    name: 'Draugr',
    health: 5,
    attack: 3,
    defense: 2,
    ability1: 'Poison',
    ability2: '',
    boss: false,
    elite: false
}

const setup = () => {
    const [first] = DEFAULT_CHARACTERS
    if (!first) throw new Error('The roster is empty')
    const hero = characterFromTemplate(first)
    const other = customCharacter('Ulf')
    const campaign = createCampaign('Winter', [hero, other])
    const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    return { state, id: campaign.id, hero, other }
}

const campaignOf = (state: AppData): Campaign => {
    const campaign = state.campaigns[0]
    if (!campaign) throw new Error('No campaign')
    return campaign
}

const kindsOf = (state: AppData) => campaignOf(state).enemyKinds

const kindId = (state: AppData, index = 0): string => {
    const kind = kindsOf(state)[index]
    if (!kind) throw new Error('No enemy kind')
    return kind.id
}

const undo = (state: AppData, id: string) =>
    reducer(state, { type: 'campaign/undo', campaignId: id })

const addKind = (state: AppData, id: string, kind: EnemyKindInput = draugr) =>
    reducer(state, { type: 'enemy-kind/add', campaignId: id, kind })

/** A campaign with a Draugr kind and a Troll kind, and a combat of the first hero against 2 Draugr. */
const inCombat = () => {
    const base = setup()
    const kinds = addKind(addKind(base.state, base.id), base.id, {
        ...draugr,
        name: 'Troll',
        health: 9,
        defense: 0
    })
    const state = reducer(kinds, {
        type: 'combat/start',
        campaignId: base.id,
        combatId: 'c1',
        characterId: base.hero.id,
        others: [base.other.id],
        enemies: [{ kindId: kindId(kinds), count: 2 }]
    })
    return { ...base, state }
}

const enemiesOf = (state: AppData): Enemy[] => campaignOf(state).combats[0]?.enemies ?? []

const enemyId = (state: AppData, index = 0): string => {
    const enemy = enemiesOf(state)[index]
    if (!enemy) throw new Error('No enemy')
    return enemy.id
}

const attack = (state: AppData, id: string, total: number, index = 0) =>
    reducer(state, {
        type: 'enemy/attack',
        campaignId: id,
        combatId: 'c1',
        enemyId: enemyId(state, index),
        characterId: campaignOf(state).combats[0]?.heroes[0]?.characterId ?? '',
        total
    })

const defeat = (state: AppData, id: string, index = 0) =>
    reducer(state, {
        type: 'enemy/defeat',
        campaignId: id,
        combatId: 'c1',
        enemyId: enemyId(state, index)
    })

const lastKinds = (state: AppData) => campaignOf(state).undo.map((entry) => entry.kind)

describe('enemy kinds in the reducer', () => {
    it('adds a kind the players typed, trimmed, as one undo step', () => {
        const { state, id } = setup()
        const next = addKind(state, id, { ...draugr, name: '  Draugr  ' })
        expect(kindsOf(next)).toEqual([{ ...draugr, id: kindId(next) }])
        expect(lastKinds(next)).toEqual(['enemy-kind-add'])
        const undone = undo(next, id)
        expect(kindsOf(undone)).toEqual([])
        expect(campaignOf(undone).activeCharacterId).toBe(campaignOf(state).activeCharacterId)
    })

    it('refuses a kind with no name or no health', () => {
        const { state, id } = setup()
        expect(addKind(state, id, { ...draugr, name: ' ' })).toBe(state)
        expect(addKind(state, id, { ...draugr, health: 0 })).toBe(state)
    })

    it('edits a kind, and an undo brings the old stats back', () => {
        const { state, id } = setup()
        const added = addKind(state, id)
        const action: Action = {
            type: 'enemy-kind/edit',
            campaignId: id,
            kindId: kindId(added),
            kind: { ...draugr, health: 7, boss: true }
        }
        const edited = reducer(added, action)
        expect(kindsOf(edited)[0]).toMatchObject({ health: 7, boss: true })
        expect(lastKinds(edited)).toEqual(['enemy-kind-add', 'enemy-kind-edit'])
        expect(kindsOf(undo(edited, id))[0]).toMatchObject({ health: 5, boss: false })
        // The same stats again change nothing.
        expect(reducer(edited, action)).toBe(edited)
    })

    it('removes a kind that no enemy uses, and keeps a kind in use', () => {
        const { state, id } = inCombat()
        const troll = kindId(state, 1)
        const draugrId = kindId(state, 0)
        const removed = reducer(state, { type: 'enemy-kind/remove', campaignId: id, kindId: troll })
        expect(kindsOf(removed).map((kind) => kind.name)).toEqual(['Draugr'])
        expect(lastKinds(removed).at(-1)).toBe('enemy-kind-remove')
        expect(kindsOf(undo(removed, id)).map((kind) => kind.name)).toEqual(['Draugr', 'Troll'])
        expect(
            reducer(state, { type: 'enemy-kind/remove', campaignId: id, kindId: draugrId })
        ).toBe(state)
    })

    it('keeps the undo of a kind when the hero that owns the step leaves', () => {
        const { state, id, hero, other } = setup()
        const added = addKind(state, id)
        expect(campaignOf(added).undo[0]?.characterId).toBe(hero.id)
        const removed = reducer(added, {
            type: 'character/remove',
            campaignId: id,
            characterId: hero.id
        })
        const undone = undo(removed, id)
        expect(kindsOf(undone)).toEqual([])
        expect(campaignOf(undone).characters.map((item) => item.id)).toEqual([other.id])
    })
})

describe('enemies in a combat', () => {
    it('starts a combat with the enemies picked, at full health', () => {
        const { state } = inCombat()
        const enemies = enemiesOf(state)
        expect(enemies).toHaveLength(2)
        expect(enemies.every((enemy) => enemy.kindId === kindId(state))).toBe(true)
        expect(enemies.every((enemy) => enemy.damage === 0 && !enemy.defeated)).toBe(true)
        expect(new Set(enemies.map((enemy) => enemy.id)).size).toBe(2)
    })

    it('starts a combat with no enemy when none is picked, or the kind is unknown', () => {
        const { state, id, hero } = setup()
        const next = reducer(state, {
            type: 'combat/start',
            campaignId: id,
            combatId: 'c1',
            characterId: hero.id,
            enemies: [{ kindId: 'nope', count: 2 }]
        })
        expect(campaignOf(next).combats[0]?.enemies).toBeUndefined()
    })

    it('applies a hero attack: the total minus the defense, as one undo step', () => {
        const { state, id } = inCombat()
        // Attack total 6 against defense 2: 4 damage.
        const hit = attack(state, id, 6)
        expect(enemiesOf(hit)[0]?.damage).toBe(4)
        expect(enemiesOf(hit)[1]?.damage).toBe(0)
        expect(lastKinds(hit).at(-1)).toBe('enemy-damage')
        expect(enemiesOf(undo(hit, id))[0]?.damage).toBe(0)
    })

    it('keeps the step of a hero attack under the attacker, not the active hero', () => {
        const { state, id, hero, other } = inCombat()
        expect(campaignOf(state).activeCharacterId).toBe(hero.id)
        // Ulf attacks while the first hero is active. The step only changes the enemy, in a group:
        // its label, "Undo attack on an enemy", names no hero.
        const hit = reducer(state, {
            type: 'enemy/attack',
            campaignId: id,
            combatId: 'c1',
            enemyId: enemyId(state),
            characterId: other.id,
            total: 6
        })
        expect(enemiesOf(hit)[0]?.damage).toBe(4)
        expect(campaignOf(hit).undo.at(-1)).toMatchObject({
            kind: 'enemy-damage',
            characterId: other.id
        })
        expect(campaignOf(hit).undo.at(-1)?.group).toBeDefined()
        expect(enemiesOf(undo(hit, id))[0]?.damage).toBe(0)
        // "Defeat" has no attacker: its step stays under the active hero.
        expect(campaignOf(defeat(state, id)).undo.at(-1)?.characterId).toBe(hero.id)
    })

    it('drops the damage above the health left', () => {
        const { state, id } = inCombat()
        const twice = attack(attack(state, id, 6), id, 9)
        expect(enemiesOf(twice)[0]?.damage).toBe(5)
        // A defeated enemy takes no more attacks.
        expect(attack(twice, id, 9)).toBe(twice)
    })

    it('changes nothing for a total that does not pass the defense, or is not a whole number', () => {
        const { state, id } = inCombat()
        expect(attack(state, id, 2)).toBe(state)
        expect(attack(state, id, 3.5)).toBe(state)
        expect(attack(state, id, Number.NaN)).toBe(state)
    })

    it('defeats an enemy at once, as one undo step', () => {
        const { state, id } = inCombat()
        const out = defeat(state, id, 1)
        expect(enemiesOf(out)[1]?.defeated).toBe(true)
        expect(lastKinds(out).at(-1)).toBe('enemy-defeat')
        expect(defeat(out, id, 1)).toBe(out)
        expect(enemiesOf(undo(out, id))[1]?.defeated).toBe(false)
    })

    it('removes an enemy from the combat at once, as one undo step', () => {
        const { state, id } = inCombat()
        const [first, second] = enemiesOf(state)
        const remove = (data: AppData, enemy = second?.id ?? '') =>
            reducer(data, { type: 'enemy/remove', campaignId: id, combatId: 'c1', enemyId: enemy })
        const out = remove(state)
        // Gone from the combat: not defeated, and not back on the map.
        expect(enemiesOf(out)).toEqual([first])
        expect(campaignOf(out).enemiesOnMap).toEqual([])
        expect(lastKinds(out).at(-1)).toBe('enemy-remove')
        expect(remove(out)).toBe(out)
        expect(enemiesOf(undo(out, id))).toEqual([first, second])
        // The last enemy gone: a combat with no enemy in the app, ended at the table.
        const none = remove(out, first?.id)
        expect(campaignOf(none).combats[0]?.enemies).toBeUndefined()
        // As any combat with no enemy, it ends with "Enemies defeated".
        const won = reducer(none, {
            type: 'combat/end',
            campaignId: id,
            combatId: 'c1',
            end: 'victory'
        })
        expect(campaignOf(won).combats).toEqual([])
        // A defeated enemy stays: it counts for the end of the combat.
        const fallen = defeat(state, id, 1)
        expect(remove(fallen)).toBe(fallen)
    })

    it('ends with "Enemies defeated" only once the last enemy has fallen', () => {
        const { state, id, hero } = inCombat()
        const win = (data: AppData) =>
            reducer(data, { type: 'combat/end', campaignId: id, combatId: 'c1', end: 'victory' })
        expect(win(state)).toBe(state)
        const oneLeft = defeat(state, id, 0)
        expect(win(oneLeft)).toBe(oneLeft)
        const won = win(attack(oneLeft, id, 7, 1))
        expect(campaignOf(won).combats).toEqual([])
        const xp = campaignOf(won).characters.find((item) => item.id === hero.id)?.progress.xp
        expect(xp).toBe(1)
        // "Combat over" ends a combat with enemies left.
        const over = reducer(state, {
            type: 'combat/end',
            campaignId: id,
            combatId: 'c1',
            end: 'over'
        })
        expect(campaignOf(over).combats).toEqual([])
    })

    it('ends a combat with no enemy as before', () => {
        const { state, id, hero } = setup()
        const started = reducer(state, {
            type: 'combat/start',
            campaignId: id,
            combatId: 'c1',
            characterId: hero.id
        })
        const won = reducer(started, {
            type: 'combat/end',
            campaignId: id,
            combatId: 'c1',
            end: 'victory'
        })
        expect(campaignOf(won).combats).toEqual([])
    })
})

describe('an edit of an enemy kind in a running combat', () => {
    const edit = (state: AppData, id: string, health: number) =>
        reducer(state, {
            type: 'enemy-kind/edit',
            campaignId: id,
            kindId: kindId(state),
            kind: { ...draugr, health }
        })

    it('keeps a fallen enemy defeated when its kind gets more health', () => {
        const { state, id } = inCombat()
        // Health 5 with 5 damage: defeated. An edit to health 9 does not bring it back.
        const fallen = attack(state, id, 7)
        expect(enemiesOf(fallen)[0]).toMatchObject({ damage: 5, defeated: true })
        const raised = edit(fallen, id, 9)
        expect(enemiesOf(raised)[0]).toMatchObject({ damage: 5, defeated: true })
        expect(enemiesOf(raised)[1]).toMatchObject({ damage: 0, defeated: false })
    })

    it('defeats an enemy whose damage reaches the new health, in the same undo step', () => {
        const { state, id } = inCombat()
        // 4 damage on health 5, then an edit to health 3: defeated, with 3 damage.
        const hit = attack(state, id, 6)
        const lowered = edit(hit, id, 3)
        expect(enemiesOf(lowered)[0]).toEqual({ ...enemiesOf(hit)[0], damage: 3, defeated: true })
        expect(enemiesOf(lowered)[1]).toEqual(enemiesOf(hit)[1])
        expect(kindsOf(lowered)[0]?.health).toBe(3)
        expect(lastKinds(lowered).slice(-2)).toEqual(['enemy-damage', 'enemy-kind-edit'])
        const undone = undo(lowered, id)
        expect(kindsOf(undone)[0]?.health).toBe(5)
        expect(enemiesOf(undone)).toEqual(enemiesOf(hit))
    })

    it('keeps the combats as they are for an edit that defeats nobody', () => {
        const { state, id } = inCombat()
        const hit = attack(state, id, 6)
        const lowered = edit(hit, id, 4)
        // 4 damage on health 4: defeated. Health 9 instead: it stands.
        expect(enemiesOf(lowered)[0]?.defeated).toBe(true)
        const raised = edit(hit, id, 9)
        expect(campaignOf(raised).combats).toBe(campaignOf(hit).combats)
        expect(campaignOf(raised).undo.at(-1)?.combats).toBeUndefined()
    })

    it('keeps the step of an edit that defeats, when the hero that owns it leaves', () => {
        const { state, id, hero } = inCombat()
        const lowered = edit(attack(state, id, 6), id, 3)
        const removed = reducer(lowered, {
            type: 'character/remove',
            campaignId: id,
            characterId: hero.id
        })
        const undone = undo(removed, id)
        expect(kindsOf(undone)[0]?.health).toBe(5)
        expect(enemiesOf(undone)[0]).toMatchObject({ damage: 4, defeated: false })
    })
})

describe('enemies in the saved data', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    const played = () => {
        const { state, id } = inCombat()
        return { id, state: defeat(attack(state, id, 6), id, 1) }
    }

    const old = (campaign: Campaign) => {
        const { enemyKinds: _kinds, ...rest } = campaign
        return {
            ...rest,
            combats: rest.combats.map(({ enemies: _enemies, ...combat }) => combat)
        }
    }

    it('keeps the kinds and the enemies through a save, a load and a JSON export', () => {
        const { state } = played()
        saveAppData(state)
        const loaded = campaignOf(loadAppData())
        expect(loaded.enemyKinds).toEqual(kindsOf(state))
        expect(loaded.combats[0]?.enemies).toEqual(enemiesOf(state))
        expect(loaded.undo.map((entry) => entry.kind)).toEqual(lastKinds(state))
        const [imported] = parseImport(JSON.stringify(exportFile(state.campaigns)), [])
        expect(imported?.enemyKinds).toEqual(kindsOf(state))
        expect(imported?.combats[0]?.enemies).toEqual(enemiesOf(state))
    })

    it('undoes an enemy step after a reload', () => {
        const { state, id } = played()
        saveAppData(state)
        const undone = undo(loadAppData(), id)
        expect(enemiesOf(undone)[1]?.defeated).toBe(false)
        expect(enemiesOf(undone)[0]?.damage).toBe(4)
        const first = undo(undo(undone, id), id)
        expect(campaignOf(first).combats).toEqual([])
        expect(kindsOf(undo(first, id)).map((kind) => kind.name)).toEqual(['Draugr'])
    })

    it('loads an old save and an old export file with no kind and no enemy', () => {
        const { state } = played()
        const campaign = old(campaignOf(state))
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [campaign] }))
        const loaded = campaignOf(loadAppData())
        expect(loaded.enemyKinds).toEqual([])
        expect(loaded.combats[0]?.enemies).toBeUndefined()
        const [imported] = parseImport(JSON.stringify({ campaigns: [campaign] }), [])
        expect(imported?.enemyKinds).toEqual([])
        expect(imported?.combats).toHaveLength(1)
    })

    it('keeps a long ability text in a save, an export and a share link, and old 40-character ones load', async () => {
        const long =
            'Fear: 1 hero loses 1 rune draw this round, then the enemy moves 2 spaces ok'.padEnd(
                80,
                '.'
            )
        const short = 'Poison'
        let { state } = played()
        state = reducer(state, {
            type: 'enemy-kind/add',
            campaignId: campaignOf(state).id,
            kind: { ...draugr, name: 'Wight', ability1: long, ability2: long }
        })
        const wight = (data: AppData) => kindsOf(data).find((kind) => kind.name === 'Wight')
        expect(wight(state)?.ability1).toHaveLength(80)
        saveAppData(state)
        expect(wight(loadAppData())).toMatchObject({ ability1: long, ability2: long })
        const [imported] = parseImport(JSON.stringify(exportFile(state.campaigns)), [])
        expect(imported?.enemyKinds.find((kind) => kind.name === 'Wight')?.ability2).toBe(long)
        const opened = parseShared(await decodeShare(await encodeShare(campaignOf(state))), [])
        expect(opened.enemyKinds.find((kind) => kind.name === 'Wight')).toMatchObject({
            ability1: long,
            ability2: long
        })
        // An old save: texts of 40 characters or fewer, read as before.
        const campaign = campaignOf(state)
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                campaigns: [
                    {
                        ...campaign,
                        enemyKinds: campaign.enemyKinds.map((kind) => ({
                            ...kind,
                            ability1: short,
                            ability2: 'x'.repeat(40)
                        }))
                    }
                ]
            })
        )
        const old = campaignOf(loadAppData()).enemyKinds
        expect(old.every((kind) => kind.ability1 === short)).toBe(true)
        expect(old.every((kind) => kind.ability2 === 'x'.repeat(40))).toBe(true)
    })

    it('keeps the enemies in a share link, and reads a link made without them', async () => {
        const { state } = played()
        const campaign = campaignOf(state)
        const open = async (shared: Campaign) =>
            parseShared(await decodeShare(await encodeShare(shared)), [])
        // A share link gives fresh ids (ADR 0003).
        const opened = withoutIds(await open(campaign))
        expect(opened.enemyKinds).toEqual(withoutIds(campaign).enemyKinds)
        expect(opened.combats[0]?.enemies).toEqual(withoutIds(campaign).combats[0]?.enemies)
        expect(opened.combats[0]?.enemies).toHaveLength(enemiesOf(state).length)
        const before = parseShared(
            await decodeShare(await formatOneLink(old(campaign) as Campaign)),
            []
        )
        expect(before.enemyKinds).toEqual([])
        expect(before.combats[0]?.enemies).toBeUndefined()
    })

    it('defeats on load an enemy whose damage reaches the health of its kind', () => {
        const { state } = inCombat()
        const campaign = campaignOf(state)
        const [kind] = campaign.enemyKinds
        const [combat] = campaign.combats
        if (!kind || !combat) throw new Error('No kind or no combat')
        const [imported] = parseImport(
            JSON.stringify({
                campaigns: [
                    {
                        ...campaign,
                        combats: [
                            {
                                ...combat,
                                enemies: [
                                    // Health 5: 7 damage becomes 5, 5 damage is defeated, 4 stands.
                                    { id: 'a', kindId: kind.id, damage: 7, defeated: false },
                                    { id: 'b', kindId: kind.id, damage: 5, defeated: false },
                                    { id: 'c', kindId: kind.id, damage: 4, defeated: false }
                                ]
                            }
                        ]
                    }
                ]
            }),
            []
        )
        expect(imported?.combats[0]?.enemies).toEqual([
            { id: 'a', kindId: kind.id, damage: 5, defeated: true },
            { id: 'b', kindId: kind.id, damage: 5, defeated: true },
            { id: 'c', kindId: kind.id, damage: 4, defeated: false }
        ])
    })

    it('drops a kind or an enemy that is not valid', () => {
        const { state } = played()
        const campaign = campaignOf(state)
        const [kind] = campaign.enemyKinds
        const [combat] = campaign.combats
        if (!kind || !combat) throw new Error('No kind or no combat')
        const [imported] = parseImport(
            JSON.stringify({
                campaigns: [
                    {
                        ...campaign,
                        enemyKinds: [
                            kind,
                            { ...kind, id: 'empty', name: '' },
                            { ...kind, id: 'weak', health: 0 },
                            { ...kind, name: 'Same id' },
                            'Draugr'
                        ],
                        combats: [
                            {
                                ...combat,
                                enemies: [
                                    { id: 'a', kindId: kind.id, damage: 2, defeated: false },
                                    { id: 'b', kindId: 'gone', damage: 0, defeated: false },
                                    { id: 'c', kindId: kind.id, damage: -1, defeated: false },
                                    { id: 'd', kindId: kind.id, damage: 'x', defeated: true },
                                    { id: 'a', kindId: kind.id, damage: 0, defeated: true }
                                ]
                            }
                        ]
                    }
                ]
            }),
            []
        )
        const kinds = imported?.enemyKinds ?? []
        expect(kinds.map((item) => item.name)).toEqual(['Draugr', 'Same id'])
        expect(kinds[1]?.id).not.toBe(kind.id)
        const enemies = imported?.combats[0]?.enemies ?? []
        expect(enemies.map((enemy) => [enemy.kindId, enemy.damage, enemy.defeated])).toEqual([
            [kind.id, 2, false],
            [kind.id, 0, true]
        ])
        expect(enemies[1]?.id).not.toBe('a')
    })
})
