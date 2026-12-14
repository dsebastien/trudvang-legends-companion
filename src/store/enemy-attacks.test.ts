import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import { attacksLeft, enemyViewsOf, type EnemyKindInput } from '../domain/enemies'
import { healthOf, isDefeated } from '../domain/health'
import type { AppData, AttackCardKind, Campaign, CampaignCharacter, Enemy } from '../types'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { withoutIds } from '../test/share-links'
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

const campaignOf = (state: AppData): Campaign => {
    const campaign = state.campaigns[0]
    if (!campaign) throw new Error('No campaign')
    return campaign
}

const heroOf = (state: AppData, id: string): CampaignCharacter => {
    const hero = campaignOf(state).characters.find((item) => item.id === id)
    if (!hero) throw new Error('No hero')
    return hero
}

const enemiesOf = (state: AppData): Enemy[] => campaignOf(state).combats[0]?.enemies ?? []

const enemyId = (state: AppData, index = 0): string => {
    const enemy = enemiesOf(state)[index]
    if (!enemy) throw new Error('No enemy')
    return enemy.id
}

/**
 * Lydana (max health 8, from the catalog) and Ulf (no max health) fight 3 Draugr (attack 3);
 * with `resolve`, both stopped and resolution started.
 */
const inCombat = (resolve = true) => {
    const [first] = DEFAULT_CHARACTERS
    if (!first) throw new Error('The roster is empty')
    const hero = characterFromTemplate(first)
    const other = customCharacter('Ulf')
    const campaign = createCampaign('Winter', [hero, other])
    const id = campaign.id
    let state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    state = reducer(state, { type: 'enemy-kind/add', campaignId: id, kind: draugr })
    const kindId = campaignOf(state).enemyKinds[0]?.id ?? ''
    state = reducer(state, {
        type: 'combat/start',
        campaignId: id,
        combatId: 'c1',
        characterId: hero.id,
        others: [other.id],
        enemies: [{ kindId, count: 3 }]
    })
    if (resolve) {
        for (const characterId of [hero.id, other.id])
            state = reducer(state, { type: 'combat/stop', campaignId: id, characterId })
        state = reducer(state, { type: 'combat/resolve', campaignId: id, combatId: 'c1' })
    }
    return { state, id, hero, other }
}

const enemyAttack = (
    state: AppData,
    id: string,
    characterId: string,
    card: AttackCardKind,
    defense: number,
    index = 0
) =>
    reducer(state, {
        type: 'enemy/attack-hero',
        campaignId: id,
        combatId: 'c1',
        enemyId: enemyId(state, index),
        characterId,
        card,
        defense
    })

const undo = (state: AppData, id: string) =>
    reducer(state, { type: 'campaign/undo', campaignId: id })

describe('enemy attacks in the reducer', () => {
    it('takes the card, the health loss and the attack count in one undo step', () => {
        const { state, id, hero } = inCombat()
        expect(healthOf(heroOf(state, hero.id))).toBe(8)
        // Attack 3, +1 card, defense 2: Lydana loses 2 health.
        const next = enemyAttack(state, id, hero.id, 'plus1', 2)
        expect(healthOf(heroOf(next, hero.id))).toBe(6)
        expect(campaignOf(next).attackDeck.revealed).toEqual(['plus1'])
        expect(enemiesOf(next)[0]?.attacks).toBe(1)
        expect(enemiesOf(next)[1]?.attacks).toBeUndefined()
        expect(campaignOf(next).undo.at(-1)?.kind).toBe('enemy-attack')
        expect(campaignOf(next).undo).toHaveLength(campaignOf(state).undo.length + 1)

        const undone = undo(next, id)
        expect(healthOf(heroOf(undone, hero.id))).toBe(8)
        expect(campaignOf(undone).attackDeck).toEqual(campaignOf(state).attackDeck)
        expect(enemiesOf(undone)).toEqual(enemiesOf(state))
        expect(campaignOf(undone).activeCharacterId).toBe(campaignOf(next).activeCharacterId)
    })

    it('deals nothing on a Miss, and the deck is reshuffled (R p.17)', () => {
        const { state, id, hero } = inCombat()
        const next = enemyAttack(state, id, hero.id, 'miss', 0)
        expect(healthOf(heroOf(next, hero.id))).toBe(8)
        expect(campaignOf(next).attackDeck).toMatchObject({ revealed: [], reshuffledBy: 'miss' })
        expect(enemiesOf(next)[0]?.attacks).toBe(1)
    })

    it('loses no health when the defense stops the attack', () => {
        const { state, id, hero } = inCombat()
        const next = enemyAttack(state, id, hero.id, 'zero', 5)
        expect(healthOf(heroOf(next, hero.id))).toBe(8)
        expect(enemiesOf(next)[0]?.attacks).toBe(1)
    })

    it('counts the attack of a hero with no max health, with no health tracked', () => {
        const { state, id, other } = inCombat()
        const next = enemyAttack(state, id, other.id, 'plus2', 0)
        expect(healthOf(heroOf(next, other.id))).toBeNull()
        expect(enemiesOf(next)[0]?.attacks).toBe(1)
    })

    it('lets each non-Boss enemy attack once per combat (R p.16)', () => {
        const { state, id, hero } = inCombat()
        const once = enemyAttack(state, id, hero.id, 'zero', 0)
        expect(enemyAttack(once, id, hero.id, 'plus1', 0)).toBe(once)
        const second = enemyAttack(once, id, hero.id, 'plus1', 0, 1)
        expect(enemiesOf(second)[1]?.attacks).toBe(1)
    })

    it('refuses an attack before resolution, or by a defeated enemy', () => {
        const planning = inCombat(false)
        expect(enemyAttack(planning.state, planning.id, planning.hero.id, 'zero', 0)).toBe(
            planning.state
        )
        const { state, id, hero } = inCombat()
        const fallen = reducer(state, {
            type: 'enemy/defeat',
            campaignId: id,
            combatId: 'c1',
            enemyId: enemyId(state)
        })
        expect(enemyAttack(fallen, id, hero.id, 'zero', 0)).toBe(fallen)
    })

    it('refuses a defender out of the combat, a defense out of range, or a card not left', () => {
        const { state, id, hero } = inCombat()
        expect(enemyAttack(state, id, 'nobody', 'zero', 0)).toBe(state)
        expect(enemyAttack(state, id, hero.id, 'zero', -1)).toBe(state)
        expect(enemyAttack(state, id, hero.id, 'zero', 1.5)).toBe(state)
        // The +2 has 1 copy: once revealed, no +2 is left until a reshuffle.
        const once = enemyAttack(state, id, hero.id, 'plus2', 9)
        expect(enemyAttack(once, id, hero.id, 'plus2', 9, 1)).toBe(once)
    })

    it('defeats a hero at 0 health: out of the combat, no attack defended, no item used', () => {
        const { state, id, hero, other } = inCombat()
        // Attack 3 + 3 against defense 0: 6 health of 8. Then 3 + 2: down to 0.
        const hurt = enemyAttack(state, id, hero.id, 'plus3', 0)
        expect(healthOf(heroOf(hurt, hero.id))).toBe(2)
        const down = enemyAttack(hurt, id, hero.id, 'plus2', 0, 1)
        expect(healthOf(heroOf(down, hero.id))).toBe(0)
        expect(isDefeated(heroOf(down, hero.id))).toBe(true)
        // A defeated hero defends no attack.
        expect(enemyAttack(down, id, hero.id, 'zero', 0, 2)).toBe(down)
        // A defeated hero uses no item in that combat.
        const [item] = heroOf(down, hero.id).items
        if (!item) throw new Error('Lydana has no item')
        const points = reducer(down, {
            type: 'character/chronicle',
            campaignId: id,
            characterId: hero.id,
            delta: 1
        })
        expect(
            reducer(points, {
                type: 'item/use',
                campaignId: id,
                characterId: hero.id,
                itemId: item.id
            })
        ).toBe(points)
        expect(heroOf(down, other.id)).toEqual(heroOf(state, other.id))
    })

    it('keeps the whole step of an enemy attack when the defender leaves the campaign', () => {
        const { state, id, other } = inCombat()
        const next = enemyAttack(state, id, other.id, 'plus1', 0)
        const removed = reducer(next, {
            type: 'character/remove',
            campaignId: id,
            characterId: other.id
        })
        const undone = undo(removed, id)
        expect(campaignOf(undone).attackDeck.revealed).toEqual([])
        expect(enemiesOf(undone)[0]?.attacks).toBeUndefined()
    })

    it('refuses a hero attack by a defeated hero or a hero out of that combat (R p.27)', () => {
        const { state, id, hero, other } = inCombat()
        const heroAttack = (from: AppData, characterId: string) =>
            reducer(from, {
                type: 'enemy/attack',
                campaignId: id,
                combatId: 'c1',
                enemyId: enemyId(from),
                characterId,
                total: 4
            })
        expect(enemiesOf(heroAttack(state, other.id))[0]?.damage).toBe(2)
        expect(heroAttack(state, 'nobody')).toBe(state)
        let down = enemyAttack(state, id, hero.id, 'plus3', 0)
        down = enemyAttack(down, id, hero.id, 'plus2', 0, 1)
        expect(heroAttack(down, hero.id)).toBe(down)
        expect(enemiesOf(heroAttack(down, other.id))[0]?.damage).toBe(2)
    })

    it('gives the XP of Enemies defeated to a defeated hero too (R p.27)', () => {
        const { state, id, hero, other } = inCombat()
        let next = enemyAttack(state, id, hero.id, 'plus3', 0)
        next = enemyAttack(next, id, hero.id, 'plus2', 0, 1)
        for (const index of [0, 1, 2])
            next = reducer(next, {
                type: 'enemy/defeat',
                campaignId: id,
                combatId: 'c1',
                enemyId: enemyId(next, index)
            })
        const won = reducer(next, {
            type: 'combat/end',
            campaignId: id,
            combatId: 'c1',
            end: 'victory'
        })
        expect(heroOf(won, hero.id).progress.xp).toBe(heroOf(state, hero.id).progress.xp + 1)
        expect(heroOf(won, other.id).progress.xp).toBe(heroOf(state, other.id).progress.xp + 1)
    })
})

describe('enemy attacks in the saved data', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    const attacked = () => {
        const { state, id, hero } = inCombat()
        return { id, hero, state: enemyAttack(state, id, hero.id, 'plus1', 2) }
    }

    it('keeps the attacks of each enemy through a save, a load, an export and a share link', async () => {
        const { state } = attacked()
        saveAppData(state)
        expect(campaignOf(loadAppData()).combats[0]?.enemies).toEqual(enemiesOf(state))
        const [imported] = parseImport(JSON.stringify(exportFile(state.campaigns)), [])
        expect(imported?.combats[0]?.enemies).toEqual(enemiesOf(state))
        const opened = parseShared(await decodeShare(await encodeShare(campaignOf(state))), [])
        // A share link gives fresh ids (ADR 0003).
        expect(withoutIds(opened).combats[0]?.enemies).toEqual(
            withoutIds(campaignOf(state)).combats[0]?.enemies
        )
        expect(opened.combats[0]?.enemies?.map((enemy) => enemy.attacks)).toEqual(
            enemiesOf(state).map((enemy) => enemy.attacks)
        )
    })

    it('undoes an enemy attack after a reload', () => {
        const { state, id, hero } = attacked()
        saveAppData(state)
        const undone = undo(loadAppData(), id)
        expect(healthOf(heroOf(undone, hero.id))).toBe(8)
        expect(campaignOf(undone).attackDeck.revealed).toEqual([])
        expect(enemiesOf(undone)[0]?.attacks).toBeUndefined()
    })

    it('loads an enemy saved before enemy attacks with no attack made', () => {
        const { state } = inCombat()
        const campaign = campaignOf(state)
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [campaign] }))
        const loaded = campaignOf(loadAppData()).combats[0]?.enemies ?? []
        expect(loaded).toHaveLength(3)
        expect(loaded.every((enemy) => enemy.attacks === undefined)).toBe(true)
    })

    it('drops a count of attacks that is not a whole number from 0', () => {
        const { state } = inCombat()
        const campaign = campaignOf(state)
        const [combat] = campaign.combats
        const kindId = campaign.enemyKinds[0]?.id ?? ''
        if (!combat) throw new Error('No combat')
        const enemy = (id: string, attacks: unknown) => ({
            id,
            kindId,
            damage: 0,
            defeated: false,
            attacks
        })
        const [imported] = parseImport(
            JSON.stringify({
                campaigns: [
                    {
                        ...campaign,
                        combats: [
                            {
                                ...combat,
                                enemies: [
                                    enemy('a', 1),
                                    enemy('b', -1),
                                    enemy('c', 'x'),
                                    enemy('d', 1.5),
                                    enemy('e', 0)
                                ]
                            }
                        ]
                    }
                ]
            }),
            []
        )
        expect(imported?.combats[0]?.enemies?.map((item) => item.attacks)).toEqual([
            1,
            undefined,
            undefined,
            undefined,
            undefined
        ])
    })
})

describe('a card drawn in the app for an enemy attack', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    /** The combat in resolution with the deck in "Draw in the app". */
    const drawMode = () => {
        const base = inCombat()
        const state = reducer(base.state, {
            type: 'attack-deck/mode',
            campaignId: base.id,
            mode: 'draw'
        })
        return { ...base, state }
    }

    const draw = (state: AppData, id: string, card: AttackCardKind, index = 0) =>
        reducer(state, {
            type: 'enemy/draw-card',
            campaignId: id,
            combatId: 'c1',
            enemyId: enemyId(state, index),
            card
        })

    it('takes the card from the deck and keeps it on the enemy, as one undo step', () => {
        const { state, id } = drawMode()
        const drawn = draw(state, id, 'plus1')
        expect(enemiesOf(drawn)[0]?.pending).toBe('plus1')
        expect(campaignOf(drawn).attackDeck.revealed).toEqual(['plus1'])
        expect(campaignOf(drawn).undo.at(-1)?.kind).toBe('enemy-card')
        expect(campaignOf(drawn).undo).toHaveLength(campaignOf(state).undo.length + 1)
        const undone = undo(drawn, id)
        expect(enemiesOf(undone)[0]?.pending).toBeUndefined()
        expect(campaignOf(undone).attackDeck).toEqual(campaignOf(state).attackDeck)
    })

    it('draws no other card for that enemy until its attack is resolved', () => {
        const { state, id } = drawMode()
        const drawn = draw(state, id, 'plus1')
        expect(draw(drawn, id, 'zero')).toBe(drawn)
        expect(enemiesOf(draw(drawn, id, 'zero', 1))[1]?.pending).toBe('zero')
    })

    it('draws only in resolution, in "Draw in the app", a card the deck holds', () => {
        const planning = inCombat(false)
        const inPlanning = reducer(planning.state, {
            type: 'attack-deck/mode',
            campaignId: planning.id,
            mode: 'draw'
        })
        expect(draw(inPlanning, planning.id, 'plus1')).toBe(inPlanning)
        const record = inCombat()
        expect(draw(record.state, record.id, 'plus1')).toBe(record.state)
        const { state, id } = drawMode()
        const once = draw(state, id, 'plus2')
        expect(draw(once, id, 'plus2', 1)).toBe(once)
    })

    it('reshuffles the deck at the draw of a +3 or a Miss (R p.17)', () => {
        const { state, id } = drawMode()
        const drawn = draw(state, id, 'miss')
        expect(enemiesOf(drawn)[0]?.pending).toBe('miss')
        expect(campaignOf(drawn).attackDeck).toMatchObject({ revealed: [], reshuffledBy: 'miss' })
    })

    it('resolves the attack with the drawn card, with no new card from the deck', () => {
        const { state, id, hero } = drawMode()
        const drawn = draw(state, id, 'plus1')
        expect(enemyAttack(drawn, id, hero.id, 'zero', 0)).toBe(drawn)
        const resolved = enemyAttack(drawn, id, hero.id, 'plus1', 2)
        // Attack 3 + 1 against defense 2: Lydana loses 2 health.
        expect(healthOf(heroOf(resolved, hero.id))).toBe(6)
        expect(campaignOf(resolved).attackDeck).toEqual(campaignOf(drawn).attackDeck)
        expect(enemiesOf(resolved)[0]).toMatchObject({ attacks: 1 })
        expect(enemiesOf(resolved)[0]?.pending).toBeUndefined()
        // The resolution is its own undo step: the card stays drawn.
        const undone = undo(resolved, id)
        expect(enemiesOf(undone)[0]?.pending).toBe('plus1')
        expect(healthOf(heroOf(undone, hero.id))).toBe(8)
    })

    it('keeps the drawn card through a save, a load, an export and a share link', async () => {
        const { state, id } = drawMode()
        const drawn = draw(state, id, 'plus1')
        saveAppData(drawn)
        expect(campaignOf(loadAppData()).combats[0]?.enemies).toEqual(enemiesOf(drawn))
        const [imported] = parseImport(JSON.stringify(exportFile(drawn.campaigns)), [])
        expect(imported?.combats[0]?.enemies).toEqual(enemiesOf(drawn))
        const opened = parseShared(await decodeShare(await encodeShare(campaignOf(drawn))), [])
        expect(withoutIds(opened).combats[0]?.enemies).toEqual(
            withoutIds(campaignOf(drawn)).combats[0]?.enemies
        )
        expect(opened.combats[0]?.enemies?.map((enemy) => enemy.pending)).toEqual(
            enemiesOf(drawn).map((enemy) => enemy.pending)
        )
        expect(
            campaignOf(undo(loadAppData(), id)).combats[0]?.enemies?.[0]?.pending
        ).toBeUndefined()
    })

    it('drops a drawn card that is not a card of the deck, or on a defeated enemy', () => {
        const { state } = drawMode()
        const campaign = campaignOf(state)
        const [combat] = campaign.combats
        const kindId = campaign.enemyKinds[0]?.id ?? ''
        if (!combat) throw new Error('No combat')
        const enemy = (id: string, pending: unknown, defeated = false) => ({
            id,
            kindId,
            damage: 0,
            defeated,
            pending
        })
        const [imported] = parseImport(
            JSON.stringify({
                campaigns: [
                    {
                        ...campaign,
                        combats: [
                            {
                                ...combat,
                                enemies: [
                                    enemy('a', 'plus1'),
                                    enemy('b', 'plus4'),
                                    enemy('c', 3),
                                    enemy('d', 'zero', true)
                                ]
                            }
                        ]
                    }
                ]
            }),
            []
        )
        expect(imported?.combats[0]?.enemies?.map((item) => item.pending)).toEqual([
            'plus1',
            undefined,
            undefined,
            undefined
        ])
    })
})

describe('a Boss in the reducer (R p.17)', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    const giant: EnemyKindInput = {
        ...draugr,
        name: 'Frost giant',
        health: 10,
        attack: 4,
        boss: true
    }

    /**
     * Lydana (max health 8) and Ulf fight a Boss of health 10; Ari is a third hero of the
     * campaign, in no combat: 3 heroes in the game, so the Boss has 30 health and 3 attacks.
     */
    const bossCombat = () => {
        const [first] = DEFAULT_CHARACTERS
        if (!first) throw new Error('The roster is empty')
        const hero = characterFromTemplate(first)
        const other = customCharacter('Ulf')
        const third = customCharacter('Ari')
        const campaign = createCampaign('Winter', [hero, other, third])
        const id = campaign.id
        let state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        state = reducer(state, { type: 'enemy-kind/add', campaignId: id, kind: giant })
        const kindId = campaignOf(state).enemyKinds[0]?.id ?? ''
        state = reducer(state, {
            type: 'combat/start',
            campaignId: id,
            combatId: 'c1',
            characterId: hero.id,
            others: [other.id],
            enemies: [{ kindId, count: 1 }]
        })
        return { state, id, hero, other, third }
    }

    const heroAttack = (state: AppData, id: string, characterId: string, total: number) =>
        reducer(state, {
            type: 'enemy/attack',
            campaignId: id,
            combatId: 'c1',
            enemyId: enemyId(state),
            characterId,
            total
        })

    const resolve = (state: AppData, id: string, heroIds: string[]) => {
        let next = state
        for (const characterId of heroIds)
            next = reducer(next, { type: 'combat/stop', campaignId: id, characterId })
        return reducer(next, { type: 'combat/resolve', campaignId: id, combatId: 'c1' })
    }

    it('takes damage up to its health times the heroes of the campaign', () => {
        const { state, id, hero } = bossCombat()
        // Attack total 14 against defense 2: 12 damage, more than the health 10 of its kind.
        const hit = heroAttack(state, id, hero.id, 14)
        expect(enemiesOf(hit)[0]).toMatchObject({ damage: 12, defeated: false })
        // 30 more: 18 count, the rest is lost, and the Boss falls at 30.
        const fallen = heroAttack(hit, id, hero.id, 32)
        expect(enemiesOf(fallen)[0]).toMatchObject({ damage: 30, defeated: true })
    })

    it('attacks once per hero of the campaign, each attack with its own card, one undo step each', () => {
        const { state: start, id, hero, other } = bossCombat()
        const state = resolve(start, id, [hero.id, other.id])
        const first = enemyAttack(state, id, hero.id, 'zero', 0)
        const second = enemyAttack(first, id, other.id, 'plus1', 0)
        const third = enemyAttack(second, id, hero.id, 'minus1Ability1', 0)
        expect(enemiesOf(third)[0]?.attacks).toBe(3)
        expect(campaignOf(third).attackDeck.revealed).toEqual(['zero', 'plus1', 'minus1Ability1'])
        // Attack 4 with +0, then 4 − 1: Lydana loses 4 and 3 of her 8 health.
        expect(healthOf(heroOf(third, hero.id))).toBe(1)
        expect(campaignOf(third).undo).toHaveLength(campaignOf(state).undo.length + 3)
        // A fourth attack: the Boss has made its 3.
        expect(enemyAttack(third, id, other.id, 'plus2', 0)).toBe(third)
        expect(enemiesOf(undo(third, id))[0]?.attacks).toBe(2)
    })

    it('is defeated when a hero leaves the campaign and its new health is at its damage', () => {
        const { state, id, hero, third } = bossCombat()
        // 24 damage of 30; with 2 heroes left, its health is 20: defeated at 20.
        const hit = heroAttack(heroAttack(state, id, hero.id, 14), id, hero.id, 14)
        expect(enemiesOf(hit)[0]).toMatchObject({ damage: 24, defeated: false })
        const after = reducer(hit, {
            type: 'character/remove',
            campaignId: id,
            characterId: third.id
        })
        expect(enemiesOf(after)[0]).toMatchObject({ damage: 20, defeated: true })
    })

    it('settles the combats an undo brings back against the heroes of the campaign now', () => {
        const { state, id, hero, third } = bossCombat()
        // Health 10 × 3 heroes = 30. Total 27 against defense 2: 25 damage; total 6: 4 more, 29.
        const first = heroAttack(state, id, hero.id, 27)
        const second = heroAttack(first, id, hero.id, 6)
        expect(enemiesOf(second)[0]).toMatchObject({ damage: 29, defeated: false })
        // Ari leaves: 10 × 2 = 20 health, so the Boss is defeated with 20 damage.
        const after = reducer(second, {
            type: 'character/remove',
            campaignId: id,
            characterId: third.id
        })
        expect(enemiesOf(after)[0]).toMatchObject({ damage: 20, defeated: true })
        // The undo of the second hit brings back 25 damage, at or above the health 20: defeated.
        const undone = undo(after, id)
        expect(enemiesOf(undone)[0]).toMatchObject({ damage: 20, defeated: true })
    })

    it('has no attack left after 2 of 3 when a hero leaves; its drawn card stays revealed', () => {
        const { state: start, id, hero, other, third } = bossCombat()
        let state = resolve(start, id, [hero.id, other.id])
        state = enemyAttack(state, id, hero.id, 'zero', 0)
        state = enemyAttack(state, id, other.id, 'plus1', 0)
        state = reducer(state, { type: 'attack-deck/mode', campaignId: id, mode: 'draw' })
        state = reducer(state, {
            type: 'enemy/draw-card',
            campaignId: id,
            combatId: 'c1',
            enemyId: enemyId(state),
            card: 'plus2'
        })
        expect(enemiesOf(state)[0]).toMatchObject({ attacks: 2, pending: 'plus2' })
        // Ari leaves: 2 heroes, 2 attacks, both made. The +2 drawn for a third attack is dropped
        // from the Boss and stays with the revealed cards: 3 revealed, 9 left in the deck.
        const after = reducer(state, {
            type: 'character/remove',
            campaignId: id,
            characterId: third.id
        })
        expect(enemiesOf(after)[0]).toEqual({
            id: enemyId(state),
            kindId: enemiesOf(state)[0]?.kindId,
            damage: 0,
            defeated: false,
            attacks: 2
        })
        expect(campaignOf(after).attackDeck.revealed).toEqual(['zero', 'plus1', 'plus2'])
        expect(enemyAttack(after, id, hero.id, 'plus2', 0)).toBe(after)
    })

    it('drops on load a card drawn for an attack the Boss no longer makes', () => {
        const { state } = bossCombat()
        const campaign = campaignOf(state)
        const [combat] = campaign.combats
        const [boss] = enemiesOf(state)
        if (!combat || !boss) throw new Error('No Boss')
        // 2 heroes left in the saved campaign: 2 attacks, both made, and a card still on it.
        const saved = {
            ...campaign,
            characters: campaign.characters.slice(0, 2),
            combats: [{ ...combat, enemies: [{ ...boss, attacks: 2, pending: 'plus1' }] }]
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [saved] }))
        const loaded = enemiesOf(loadAppData())[0]
        expect(loaded).toMatchObject({ attacks: 2 })
        expect(loaded?.pending).toBeUndefined()
    })

    it('gains health and attacks when a hero joins the campaign, with its damage kept', () => {
        const { state, id, hero, other } = bossCombat()
        // Total 14 against defense 2: 12 damage of 10 × 3 = 30, so 18 health left.
        const hit = heroAttack(state, id, hero.id, 14)
        const sif = customCharacter('Sif')
        const joined = reducer(hit, { type: 'character/add', campaignId: id, character: sif })
        const campaign = campaignOf(joined)
        const [combat] = campaign.combats
        if (!combat) throw new Error('No combat')
        // 4 heroes: 10 × 4 = 40 health, 28 left, and 4 attacks.
        const [view] = enemyViewsOf(campaign, combat)
        expect([view?.enemy.damage, view?.maxHealth, view?.healthLeft]).toEqual([12, 40, 28])
        const resolved = resolve(joined, id, [hero.id, other.id])
        const [boss] = enemyViewsOf(campaignOf(resolved), campaignOf(resolved).combats[0] ?? combat)
        expect(boss && attacksLeft(boss.enemy, boss.kind, 4)).toBe(4)
    })

    it('keeps its damage above the health of its kind through a save and a load', () => {
        const { state, id, hero } = bossCombat()
        const hit = heroAttack(state, id, hero.id, 14)
        saveAppData(hit)
        expect(enemiesOf(loadAppData())[0]).toMatchObject({ damage: 12, defeated: false })
    })
})
