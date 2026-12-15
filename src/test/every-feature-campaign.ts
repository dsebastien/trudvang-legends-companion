/**
 * A campaign that uses every feature the app saves, built through the reducer as the app does:
 * Titles, items (a used one), gained runes, status tokens, a level up and a renamed feat, Hum
 * tokens, guards, health and Chronicle points, enemy kinds, enemies on the map, a combat with
 * enemies (one hurt, one from the map, one drawn card), the enemy attack deck, a party test with
 * a hero test, notes and a journal. For the tests of the share link.
 */
import { characterFromTemplate, createCampaign, newId, nowIso } from '../domain/campaign'
import { changeXp, levelUp } from '../domain/progress'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import { reducer, type Action } from '../store/reducer'
import type { AppData, Campaign, CampaignCharacter } from '../types'

const { Dora, Lydana, Maelling, Ulf, Volgr, Vorkal, Yrvvi } = CharacterName
const { Dark, Earth, Fire, Water, Wild, Wind } = RuneType

const hero = (name: CharacterName): CampaignCharacter => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster.`)
    return characterFromTemplate(template)
}

export const everyFeatureCampaign = (): Campaign => {
    const created = createCampaign('Every feature ~ of the app', [
        hero(Lydana),
        hero(Volgr),
        hero(Vorkal),
        hero(Ulf),
        hero(Maelling),
        hero(Dora),
        hero(Yrvvi)
    ])
    const campaignId = created.id
    let data: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign: created })
    const campaign = (): Campaign => {
        const found = data.campaigns.find((item) => item.id === campaignId)
        if (!found) throw new Error('The campaign is gone.')
        return found
    }
    const character = (name: string): CampaignCharacter => {
        const found = campaign().characters.find((item) => item.name === name)
        if (!found) throw new Error(`${name} is not in the campaign.`)
        return found
    }
    const dispatch = (action: Action) => {
        const next = reducer(data, action)
        if (next === data) throw new Error(`${action.type} changed nothing.`)
        data = next
    }
    const act = (
        name: string,
        action: (ids: { campaignId: string; characterId: string }) => Action
    ) => {
        dispatch(action({ campaignId, characterId: character(name).id }))
    }
    const combatId = () => {
        const [combat] = campaign().combats
        if (!combat) throw new Error('No combat.')
        return combat.id
    }

    dispatch({
        type: 'campaign/update',
        campaignId,
        changes: { notes: '~ A note that starts with the escape sign. ünïcødé ✦' }
    })
    // Lydana: Titles (one mandatory, one inactive), a gained rune, a status token, notes.
    act(Lydana, (ids) => ({
        type: 'title/add',
        ...ids,
        name: 'Bearer of the Ember',
        runes: [Fire],
        mandatory: true,
        fromGained: false
    }))
    act(Lydana, (ids) => ({
        type: 'title/add',
        ...ids,
        name: 'Old Companion',
        runes: [Earth],
        mandatory: false,
        fromGained: false
    }))
    const idle = character(Lydana).titles.at(-1)
    if (!idle) throw new Error('Lydana has no Title.')
    act(Lydana, (ids) => ({ type: 'title/toggle', ...ids, titleId: idle.id }))
    // Lydana: two Companions, one used.
    act(Lydana, (ids) => ({ type: 'companion/add', ...ids, name: 'Ox' }))
    act(Lydana, (ids) => ({ type: 'companion/add', ...ids, name: 'Wulterfish' }))
    const ox = character(Lydana).companions[0]
    if (!ox) throw new Error('Lydana has no Companion.')
    act(Lydana, (ids) => ({ type: 'companion/set-used', ...ids, companionId: ox.id, used: true }))
    act(Lydana, (ids) => ({ type: 'character/rune', ...ids, rune: Wild, delta: 1 }))
    act(Lydana, (ids) => ({
        type: 'character/status-add',
        ...ids,
        token: { aspect: 'defense', side: 'positive' }
    }))
    act(Lydana, (ids) => ({ type: 'character/update', ...ids, changes: { notes: 'Ember ~ ash' } }))
    // Volgr: a typed item, XP, a level up and a renamed feat, Chronicle points.
    act(Volgr, (ids) => ({
        type: 'item/add',
        ...ids,
        at: 'top',
        item: {
            kind: 'typed',
            name: 'Horn of the North',
            cost: 1,
            instant: true,
            effects: ['Each hero in the region gains 1 Chronicle point']
        }
    }))
    for (let tap = 0; tap < 3; tap++)
        act(Volgr, (ids) => ({ type: 'character/chronicle', ...ids, delta: 1 }))
    const { progress } = character(Volgr)
    const [first] = progress.feats
    if (!first) throw new Error('Volgr has no feat.')
    act(Volgr, (ids) => ({
        type: 'character/progress',
        ...ids,
        progress: levelUp(
            changeXp(progress, 6),
            first.slot,
            { id: newId(), at: nowIso() },
            'Shield wall'
        ),
        undoKind: 'level-up'
    }))
    const leveled = character(Volgr).progress
    act(Volgr, (ids) => ({
        type: 'character/progress',
        ...ids,
        progress: {
            ...leveled,
            feats: leveled.feats.map((feat, index) =>
                index === 1 ? { ...feat, customName: 'Iron oath' } : feat
            )
        }
    }))
    // Vorkal: Hum tokens. Dora: Sheik stance. Ulf: a fallen guard and an exhausted guard. Maelling: hurt.
    for (let tap = 0; tap < 3; tap++)
        act(Vorkal, (ids) => ({ type: 'character/hum-tokens', ...ids, delta: 1 }))
    act(Dora, (ids) => ({ type: 'character/sheik-stance', ...ids, stance: 'Defensive' }))
    // Yrvvi: Rot tokens.
    for (let tap = 0; tap < 2; tap++)
        act(Yrvvi, (ids) => ({ type: 'character/rot-tokens', ...ids, delta: 1 }))
    // The Thorn Beast in play, and Maelling with 2 Thornroot tokens.
    dispatch({ type: 'campaign/thorn-beast', campaignId, inPlay: true })
    for (let tap = 0; tap < 2; tap++)
        act(Maelling, (ids) => ({ type: 'character/thornroot-tokens', ...ids, delta: 1 }))
    for (let tap = 0; tap < 5; tap++)
        act(Ulf, (ids) => ({ type: 'character/guard-health', ...ids, guard: 0, delta: -1 }))
    act(Ulf, (ids) => ({ type: 'character/guard-health', ...ids, guard: 1, delta: -1 }))
    act(Ulf, (ids) => ({ type: 'character/guard-toggle', ...ids, guard: 1 }))
    act(Maelling, (ids) => ({ type: 'character/health', ...ids, delta: -1 }))
    act(Maelling, (ids) => ({ type: 'character/health', ...ids, delta: -1 }))

    // Enemy kinds, a first combat that leaves a hurt enemy on the map.
    const kind = (name: string, health: number, more: { elite?: boolean; boss?: boolean }) => {
        dispatch({
            type: 'enemy-kind/add',
            campaignId,
            kind: {
                name,
                health,
                attack: 3,
                defense: 2,
                ability1: 'Fear',
                ability2: '',
                boss: more.boss ?? false,
                elite: more.elite ?? false
            }
        })
    }
    kind('Draugr', 5, {})
    kind('Draugr chief', 8, { elite: true })
    kind('Frost giant', 12, { boss: true })
    const [draugr, chief] = campaign().enemyKinds
    if (!draugr || !chief) throw new Error('No enemy kinds.')
    const volgr = character(Volgr).id
    act(Lydana, (ids) => ({
        type: 'combat/start',
        combatId: newId(),
        ...ids,
        others: [volgr],
        enemies: [{ kindId: draugr.id, count: 2 }]
    }))
    const [hurt] = campaign().combats[0]?.enemies ?? []
    if (!hurt) throw new Error('No enemy.')
    act(Lydana, (ids) => ({
        type: 'enemy/attack',
        ...ids,
        combatId: combatId(),
        enemyId: hurt.id,
        total: 4
    }))
    dispatch({ type: 'combat/end', campaignId, combatId: combatId(), end: 'over' })
    const [onMap] = campaign().enemiesOnMap
    if (!onMap) throw new Error('No enemy on the map.')

    // A second combat: the enemy from the map and a chief, drawn runes, a used item.
    act(Lydana, (ids) => ({
        type: 'combat/start',
        combatId: newId(),
        ...ids,
        others: [volgr],
        enemies: [{ kindId: chief.id, count: 1 }],
        fromMap: [onMap.id]
    }))
    // An Instant item is used in planning, before the first draw.
    const [horn] = character(Volgr).items
    if (!horn) throw new Error('Volgr has no item.')
    act(Volgr, (ids) => ({ type: 'item/use', ...ids, itemId: horn.id }))
    act(Lydana, (ids) => ({ type: 'combat/draw', ...ids, runes: [Fire, Water, Dark] }))
    act(Volgr, (ids) => ({ type: 'combat/draw', ...ids, runes: [Earth, Wind, Dark] }))
    dispatch({ type: 'attack-deck/reveal', campaignId, kind: 'plus1' })

    // A party test of Vorkal and Ulf, Vorkal has drawn.
    dispatch({
        type: 'party-test/start',
        campaignId,
        testId: newId(),
        characterIds: [character(Vorkal).id, character(Ulf).id],
        test: { type: 'Strength', difficulty: 2 },
        outcome: 'any'
    })
    act(Vorkal, (ids) => ({
        type: 'test/draw',
        ...ids,
        test: { type: 'Strength', difficulty: 2 },
        // A test draws 7 runes (R p.21): the first 7 of the bag.
        runes: character(Vorkal).bag.inBag.slice(0, 7)
    }))
    act(Maelling, (ids) => ({ type: 'character/select', ...ids }))
    dispatch({
        type: 'campaign/journal',
        campaignId,
        journal: {
            sessions: [
                {
                    id: newId(),
                    date: '2026-12-12',
                    title: 'The frozen pass',
                    notes: '~~ Two escape signs, then text.'
                }
            ],
            quests: [
                { id: newId(), title: 'Find the old king', done: false },
                { id: newId(), title: '~', done: true }
            ],
            keywords: ['Map', '~Oath']
        }
    })
    return campaign()
}
