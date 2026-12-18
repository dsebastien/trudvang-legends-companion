/**
 * Named campaign states for visual checks. Each scenario plays the app's own actions through the
 * reducer, so the state stays valid when the shape of the data changes. Draws use a fixed random
 * source, so a scenario gives the same runes on every run.
 */
import { ATTACK_DECK_OPEN_KEY } from '../../src/components/fold-keys'
import { CharacterName, RuneType } from '../../src/enums'
import { charMap } from '../../src/k'
import { freshBag, type Rng } from '../../src/domain/bag'
import {
    characterFromTemplate,
    createCampaign,
    customCharacter,
    emptyRunes,
    newId,
    nowIso
} from '../../src/domain/campaign'
import { canDrawGroup, drawGroup, planningOf } from '../../src/domain/combat'
import { chooseFeats, FEAT_HAND_SIZE } from '../../src/domain/feat-deck'
import { changeXp, featName, levelUp } from '../../src/domain/progress'
import { reducer, type Action } from '../../src/store/reducer'
import type {
    AppData,
    AttackCardKind,
    Campaign,
    CampaignCharacter,
    FeatCardId,
    StatusToken
} from '../../src/types'

export { STORAGE_KEY } from '../../src/store/storage'

export type ScenarioState = {
    data: AppData
    /** The route of the app to open, without the hash: `/c/<campaign id>`. */
    route: string
    /** The device flags (local storage keys) to set to true: panels the scenario shows open. */
    openFlags?: string[]
}

export type Scenario = {
    description: string
    build: () => ScenarioState
}

/** A seeded random source (mulberry32): the same seed gives the same numbers. */
export const seededRandom = (seed: number): Rng => {
    let state = seed >>> 0
    return () => {
        state = (state + 0x6d2b79f5) >>> 0
        let t = state
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const hero = (name: CharacterName): CampaignCharacter => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster.`)
    return characterFromTemplate(template)
}

/**
 * A campaign being played: each step dispatches an action of the app. A step that changes
 * nothing stops the scenario: the app refused it, so the scenario no longer shows what it says.
 */
export class Table {
    data: AppData
    readonly campaignId: string

    constructor(name: string, heroes: CampaignCharacter[]) {
        const campaign = createCampaign(name, heroes)
        this.campaignId = campaign.id
        this.data = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    }

    get campaign(): Campaign {
        const campaign = this.data.campaigns.find((item) => item.id === this.campaignId)
        if (!campaign) throw new Error('The campaign is gone.')
        return campaign
    }

    character(name: string): CampaignCharacter {
        const character = this.campaign.characters.find((item) => item.name === name)
        if (!character) throw new Error(`${name} is not in the campaign.`)
        return character
    }

    dispatch(action: Action): this {
        const next = reducer(this.data, action)
        if (next === this.data) throw new Error(`${action.type} changed nothing.`)
        this.data = next
        return this
    }

    /** Dispatches an action of one hero; the campaign and the hero ids are filled in. */
    act(name: string, action: (ids: { campaignId: string; characterId: string }) => Action): this {
        return this.dispatch(
            action({ campaignId: this.campaignId, characterId: this.character(name).id })
        )
    }

    /** Draws the next group of 3 in combat with a random source, as the Draw 3 button does. */
    drawGroup(name: string, rng: Rng): this {
        const character = this.character(name)
        const planning = planningOf(this.campaign, character.id)
        if (!planning) throw new Error(`${name} is not in the combat.`)
        const { drawn } = drawGroup(character.bag, planning, rng)
        return this.act(name, (ids) => ({ type: 'combat/draw', ...ids, runes: drawn }))
    }

    /** Places a group of runes in combat, for a scenario that needs an exact table. */
    placeGroup(name: string, runes: RuneType[]): this {
        return this.act(name, (ids) => ({ type: 'combat/draw', ...ids, runes }))
    }

    state(): ScenarioState {
        return { data: this.data, route: `/c/${this.campaignId}` }
    }
}

const {
    Briya,
    Dora,
    Hjalmar,
    Johrus,
    Kattly,
    Lydana,
    Maelling,
    Mell,
    Morkka,
    Omenspeaker,
    Sigge,
    Snorri,
    Ulf,
    Volgr,
    Vorkal,
    Waldkarl
} = CharacterName
const { Dark, Earth, Fire, Water, Wild, Wind } = RuneType
const { Yrvvi } = CharacterName

/**
 * Johrus alone against a Draugr, in planning, with Demonic Flare (an Attack and a Block) and Wrath
 * picked. Earth and Fire fill Demonic Flare, Fire and Wind fill Wrath: both cards are active.
 */
const johrusFlare = (): Table => {
    const table = new Table('Johrus and the flare', [hero(Johrus)])
    const johrus = table.character(Johrus).id
    table.dispatch({
        type: 'enemy-kind/add',
        campaignId: table.campaignId,
        kind: {
            name: 'Draugr',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: 'Fear',
            ability2: '',
            boss: false,
            elite: false
        }
    })
    const [draugr] = table.campaign.enemyKinds
    if (!draugr) throw new Error('No enemy kind.')
    const place = (card: FeatCardId, slot: number) =>
        table.act(Johrus, (ids) => ({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card, slot }
        }))
    table.act(Johrus, (ids) => ({
        type: 'combat/start',
        combatId: 'region',
        ...ids,
        featModes: { [johrus]: 'pick' },
        enemies: [{ kindId: draugr.id, count: 1 }]
    }))
    for (const card of ['hero-0', 'hero-3'] as const)
        table.act(Johrus, (ids) => ({ type: 'combat/pick-feat', ...ids, card }))
    table.placeGroup(Johrus, [Earth, Fire, Dark])
    place('hero-0', 0)
    place('hero-0', 1)
    table.placeGroup(Johrus, [Fire, Wind, Dark])
    place('hero-3', 0)
    place('hero-3', 1)
    return table
}

/**
 * Omenspeaker alone in a combat, his 4 hero feat cards picked (Improvised Sonata, Fear Song,
 * Empathy, Enthrall), with a group drawn onto the table and 2 Enemy Attack cards recorded.
 */
const omenspeakerGuess = (): Table => {
    const table = new Table('Winter of Giants', [hero(Omenspeaker)])
    const omenspeaker = table.character(Omenspeaker).id
    table.act(Omenspeaker, (ids) => ({
        type: 'combat/start',
        combatId: newId(),
        ...ids,
        featModes: { [omenspeaker]: 'pick' }
    }))
    for (const card of ['hero-0', 'hero-1', 'hero-2', 'hero-3'] as const)
        table.act(Omenspeaker, (ids) => ({ type: 'combat/pick-feat', ...ids, card }))
    for (const kind of ['zeroAbility1', 'minus1Ability2'] as const)
        table.dispatch({ type: 'attack-deck/reveal', campaignId: table.campaignId, kind })
    return table.placeGroup(Omenspeaker, [Fire, Dark, Water])
}

const party = () => new Table('Winter of Giants', [hero(Lydana), hero(Volgr)])

/** Lydana, active, with two Companions (Ox ready, Wulterfish used), and Volgr with none. */
const companions = (): Table => {
    const table = party()
    for (const name of ['Ox', 'Wulterfish'])
        table.act(Lydana, (ids) => ({ type: 'companion/add', ...ids, name }))
    const used = table.character(Lydana).companions[1]
    if (!used) throw new Error('No Companion.')
    return table.act(Lydana, (ids) => ({
        type: 'companion/set-used',
        ...ids,
        companionId: used.id,
        used: true
    }))
}

/** Yrvvi (Lost Stories) with 3 Rot tokens and 2 Chronicle points, active, and Maelling. */
const rotTokens = (): Table => {
    const table = new Table('The Rotting Road', [hero(Yrvvi), hero(Maelling)])
    for (let i = 0; i < 3; i++)
        table.act(Yrvvi, (ids) => ({ type: 'character/rot-tokens', ...ids, delta: 1 }))
    for (let i = 0; i < 2; i++)
        table.act(Yrvvi, (ids) => ({ type: 'character/chronicle', ...ids, delta: 1 }))
    return table
}

/** The Thorn Beast in play: Volgr, active, with 3 Thornroot tokens, and Maelling with 4. */
const thornBeast = (): Table => {
    const table = new Table('Thornwood', [hero(Volgr), hero(Maelling)])
    table.dispatch({ type: 'campaign/thorn-beast', campaignId: table.campaignId, inPlay: true })
    for (let i = 0; i < 3; i++)
        table.act(Volgr, (ids) => ({ type: 'character/thornroot-tokens', ...ids, delta: 1 }))
    for (let i = 0; i < 4; i++)
        table.act(Maelling, (ids) => ({ type: 'character/thornroot-tokens', ...ids, delta: 1 }))
    return table
}

/**
 * Two combats: Lydana and Volgr in one region, Lydana stopped and Volgr with a full Miss track,
 * so their combat is ready for resolution; Maelling alone in another region, still planning.
 */
const partyReady = (): Table => {
    const table = new Table('Winter of Giants', [hero(Lydana), hero(Volgr), hero(Maelling)])
    const volgr = table.character(Volgr).id
    return table
        .act(Lydana, (ids) => ({
            type: 'combat/start',
            combatId: newId(),
            ...ids,
            others: [volgr]
        }))
        .act(Maelling, (ids) => ({ type: 'combat/start', combatId: newId(), ...ids }))
        .placeGroup(Lydana, [Earth, Dark, Fire])
        .act(Lydana, (ids) => ({ type: 'combat/stop', ...ids }))
        .placeGroup(Volgr, [Dark, Dark, Dark])
        .placeGroup(Volgr, [Dark, Dark, Water])
        .placeGroup(Maelling, [Earth, Wind, Dark])
}

/**
 * Maelling and Volgr in one combat. Maelling has the app draw her feat cards, then 1 more for an
 * effect, and draws a group of runes; Volgr picks 2 of his physical cards.
 */
const featsCombat = (): Table => {
    const rng = seededRandom(7)
    const table = new Table('Winter of Giants', [hero(Maelling), hero(Volgr)])
    const maelling = table.character(Maelling)
    const volgr = table.character(Volgr).id
    return table
        .act(Maelling, (ids) => ({
            type: 'combat/start',
            combatId: newId(),
            ...ids,
            others: [volgr],
            featModes: { [maelling.id]: 'draw', [volgr]: 'pick' },
            drawnFeats: { [maelling.id]: chooseFeats(maelling.featDeck, FEAT_HAND_SIZE, rng) }
        }))
        .act(Maelling, (ids) => ({
            type: 'combat/more-feat',
            ...ids,
            card: chooseFeats(table.character(Maelling).featDeck, 1, rng)[0]
        }))
        .placeGroup(Maelling, [Earth, Wind, Dark])
        .act(Volgr, (ids) => ({ type: 'combat/pick-feat', ...ids, card: 'hero-0' }))
        .act(Volgr, (ids) => ({ type: 'combat/pick-feat', ...ids, card: 'class-2' }))
}

/**
 * Volgr alone in a combat, his feat cards drawn in the app: Shield Bash, Sacrifice, Parry and
 * Shieldwall. Fire, Fire, Wind are placed: Shield Bash is active, Wind is on Parry. Then Water,
 * Dark, Earth: Dark on the Miss track, Water on Sacrifice, Earth still to place.
 */
const slotsCombat = (): Table => {
    const table = new Table('Winter of Giants', [hero(Volgr)])
    const volgr = table.character(Volgr).id
    const place = (index: number, card: FeatCardId, slot: number) =>
        table.act(Volgr, (ids) => ({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index },
            to: { card, slot }
        }))
    table
        .act(Volgr, (ids) => ({
            type: 'combat/start',
            combatId: newId(),
            ...ids,
            featModes: { [volgr]: 'draw' },
            drawnFeats: { [volgr]: ['hero-0', 'hero-1', 'hero-2', 'hero-3'] }
        }))
        .placeGroup(Volgr, [Fire, Fire, Wind])
    place(0, 'hero-0', 0)
    place(0, 'hero-0', 1)
    place(0, 'hero-2', 0)
    table.placeGroup(Volgr, [Water, Dark, Earth])
    return place(0, 'hero-1', 0)
}

/**
 * Luriele alone in a combat, her feat cards picked: Thrust, Ease and Iteration. Thrust is
 * discarded: its discard bonus line shows as a reminder.
 */
const discardBonusCombat = (): Table => {
    const table = new Table('Winter of Giants', [hero(CharacterName.Luriele)])
    const luriele = table.character(CharacterName.Luriele).id
    table.act(CharacterName.Luriele, (ids) => ({
        type: 'combat/start',
        combatId: newId(),
        ...ids,
        featModes: { [luriele]: 'pick' }
    }))
    for (const card of ['class-0', 'hero-1', 'hero-0'] as const)
        table.act(CharacterName.Luriele, (ids) => ({ type: 'combat/pick-feat', ...ids, card }))
    return table.act(CharacterName.Luriele, (ids) => ({
        type: 'combat/discard-feat',
        ...ids,
        card: 'class-0'
    }))
}

/** The id of the only combat of a table. */
const combatIdOf = (table: Table): string => {
    const [combat] = table.campaign.combats
    if (!combat) throw new Error('No combat.')
    return combat.id
}

const enemiesOfCombat = (table: Table) => table.campaign.combats[0]?.enemies ?? []

/**
 * Lydana and Volgr against 2 Draugr and an Elite Draugr chief, with a Boss kind that no enemy
 * uses. Draugr 1 took 4 damage (attack total 6 against defense 2), Draugr 2 is defeated.
 */
const enemiesCombat = (): Table => {
    const table = party()
    const kind = (
        name: string,
        health: number,
        attack: number,
        defense: number,
        more: { ability1?: string; ability2?: string; boss?: boolean; elite?: boolean } = {}
    ) =>
        table.dispatch({
            type: 'enemy-kind/add',
            campaignId: table.campaignId,
            kind: {
                name,
                health,
                attack,
                defense,
                ability1: more.ability1 ?? '',
                ability2: more.ability2 ?? '',
                boss: more.boss ?? false,
                elite: more.elite ?? false
            }
        })
    kind('Draugr', 5, 3, 2, { ability1: 'Fear' })
    // Two texts of 80 characters: the longest an ability takes.
    kind('Draugr chief', 8, 4, 2, {
        ability1:
            'Fear: 1 hero loses 1 rune draw this round, then the chief steps back 2 spaces up',
        ability2:
            'Summon: add 1 Draugr next to the chief, then every hero nearby takes 1 damage ok',
        elite: true
    })
    kind('Frost giant', 12, 5, 3, { ability2: 'Stomp', boss: true })
    const [draugr, chief] = table.campaign.enemyKinds
    if (!draugr || !chief) throw new Error('No enemy kinds.')
    const volgr = table.character(Volgr).id
    table.act(Lydana, (ids) => ({
        type: 'combat/start',
        combatId: newId(),
        ...ids,
        others: [volgr],
        enemies: [
            { kindId: draugr.id, count: 2 },
            { kindId: chief.id, count: 1 }
        ]
    }))
    const [first, second] = enemiesOfCombat(table)
    if (!first || !second) throw new Error('The combat has no enemies.')
    const ids = { campaignId: table.campaignId, combatId: combatIdOf(table) }
    const characterId = table.character(Lydana).id
    return table
        .dispatch({ type: 'enemy/attack', ...ids, enemyId: first.id, characterId, total: 6 })
        .dispatch({ type: 'enemy/defeat', ...ids, enemyId: second.id })
}

/** The combat of enemiesCombat once Lydana and Volgr stopped and resolution started. */
const enemiesResolution = (): Table => {
    const table = enemiesCombat()
    for (const name of [Lydana, Volgr]) table.act(name, (ids) => ({ type: 'combat/stop', ...ids }))
    return table.dispatch({
        type: 'combat/resolve',
        campaignId: table.campaignId,
        combatId: combatIdOf(table)
    })
}

/** An enemy attack of the enemy at `index` on the hero named, with a card and a defense. */
const enemyAttack = (
    table: Table,
    index: number,
    name: string,
    card: AttackCardKind,
    defense: number
): Table => {
    const enemy = enemiesOfCombat(table)[index]
    if (!enemy) throw new Error('No such enemy.')
    return table.act(name, (ids) => ({
        type: 'enemy/attack-hero',
        ...ids,
        combatId: combatIdOf(table),
        enemyId: enemy.id,
        card,
        defense
    }))
}

/**
 * Lydana and Volgr fight a Frost giant (Boss: health 12, attack 5, defense 3) and a Draugr, with
 * Maelling a third hero of the campaign in no combat: 3 heroes in the game, so the giant has 36
 * health and 3 attacks (R p.17). Lydana dealt it 20 damage (total 23); in resolution it attacked
 * Volgr once (+0 card, defense 2: 3 health lost).
 */
const bossCombat = (): Table => {
    const table = new Table('Winter of Giants', [hero(Lydana), hero(Volgr), hero(Maelling)])
    const kind = (name: string, health: number, attack: number, defense: number, boss: boolean) =>
        table.dispatch({
            type: 'enemy-kind/add',
            campaignId: table.campaignId,
            kind: {
                name,
                health,
                attack,
                defense,
                ability1: boss ? '' : 'Fear',
                ability2: boss ? 'Stomp' : '',
                boss,
                elite: false
            }
        })
    kind('Frost giant', 12, 5, 3, true)
    kind('Draugr', 5, 3, 2, false)
    const [giant, draugr] = table.campaign.enemyKinds
    if (!giant || !draugr) throw new Error('No enemy kinds.')
    const volgr = table.character(Volgr).id
    table.act(Lydana, (ids) => ({
        type: 'combat/start',
        combatId: newId(),
        ...ids,
        others: [volgr],
        enemies: [
            { kindId: giant.id, count: 1 },
            { kindId: draugr.id, count: 1 }
        ]
    }))
    const [boss] = enemiesOfCombat(table)
    if (!boss) throw new Error('The combat has no Boss.')
    table.act(Lydana, (ids) => ({
        type: 'enemy/attack',
        ...ids,
        combatId: combatIdOf(table),
        enemyId: boss.id,
        total: 23
    }))
    for (const name of [Lydana, Volgr]) table.act(name, (ids) => ({ type: 'combat/stop', ...ids }))
    table.dispatch({
        type: 'combat/resolve',
        campaignId: table.campaignId,
        combatId: combatIdOf(table)
    })
    return enemyAttack(table, 0, Volgr, 'zero', 2)
}

/**
 * Volgr alone against 2 Draugr (health 5, defense 2), after Start resolution. He picked Sacrifice,
 * Crush and Shield Bash: Water and Earth fill Sacrifice, 2 Fire fill Crush, Shield Bash stays
 * empty. His positive attack token triggers: Deal +1 attack. "Attack" on a Draugr offers
 * Sacrifice (2 damage per health lost, total 3) and Crush (4 damage, total 5).
 */
const attackPrefillCombat = (): Table => {
    const table = new Table('Winter of Giants', [hero(Volgr)])
    const volgr = table.character(Volgr).id
    addTokens(table, Volgr, [{ aspect: 'attack', side: 'positive' }])
    table.dispatch({
        type: 'enemy-kind/add',
        campaignId: table.campaignId,
        kind: {
            name: 'Draugr',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: 'Fear',
            ability2: '',
            boss: false,
            elite: false
        }
    })
    const [draugr] = table.campaign.enemyKinds
    if (!draugr) throw new Error('No enemy kind.')
    const place = (card: FeatCardId, slot: number) =>
        table.act(Volgr, (ids) => ({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card, slot }
        }))
    table.act(Volgr, (ids) => ({
        type: 'combat/start',
        combatId: 'region',
        ...ids,
        featModes: { [volgr]: 'pick' },
        enemies: [{ kindId: draugr.id, count: 2 }]
    }))
    for (const card of ['hero-1', 'class-0', 'hero-0'] as const)
        table.act(Volgr, (ids) => ({ type: 'combat/pick-feat', ...ids, card }))
    table.placeGroup(Volgr, [Water, Earth, Fire])
    place('hero-1', 0)
    place('hero-1', 1)
    place('class-0', 0)
    table.placeGroup(Volgr, [Fire, Dark, Dark])
    place('class-0', 1)
    return table
        .act(Volgr, (ids) => ({ type: 'combat/stop', ...ids }))
        .dispatch({ type: 'combat/resolve', campaignId: table.campaignId, combatId: 'region' })
}

/**
 * Maelling alone against a Draugr (defense 2), after Start resolution, with her Ultimate
 * Multi-Shot. 3 Earth fill Multi-Shot, Earth and Fire fill Quick Shot. Her positive attack token
 * triggers: Deal +1 attack. "Attack" offers Quick Shot (total 4) and Multi-Shot with the cost of
 * its damage option (3 hits of 3).
 */
const attackPrefillHits = (): Table => {
    const table = new Table('Winter of Giants', [hero(Maelling)])
    const maelling = table.character(Maelling)
    table.act(Maelling, (ids) => ({
        type: 'character/progress',
        ...ids,
        progress: { ...maelling.progress, ultimate: 'Ultimate Multi-Shot' }
    }))
    addTokens(table, Maelling, [{ aspect: 'attack', side: 'positive' }])
    table.dispatch({
        type: 'enemy-kind/add',
        campaignId: table.campaignId,
        kind: {
            name: 'Draugr',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: 'Fear',
            ability2: '',
            boss: false,
            elite: false
        }
    })
    const [draugr] = table.campaign.enemyKinds
    if (!draugr) throw new Error('No enemy kind.')
    const place = (card: FeatCardId, slot: number) =>
        table.act(Maelling, (ids) => ({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card, slot }
        }))
    table.act(Maelling, (ids) => ({
        type: 'combat/start',
        combatId: 'region',
        ...ids,
        featModes: { [maelling.id]: 'pick' },
        enemies: [{ kindId: draugr.id, count: 1 }]
    }))
    for (const card of ['class-0', 'ultimate'] as const)
        table.act(Maelling, (ids) => ({ type: 'combat/pick-feat', ...ids, card }))
    table.placeGroup(Maelling, [Earth, Earth, Earth])
    place('ultimate', 0)
    place('ultimate', 1)
    place('ultimate', 2)
    table.placeGroup(Maelling, [Earth, Fire, Dark])
    place('class-0', 0)
    place('class-0', 1)
    return table
        .act(Maelling, (ids) => ({ type: 'combat/stop', ...ids }))
        .dispatch({ type: 'combat/resolve', campaignId: table.campaignId, combatId: 'region' })
}

/**
 * Agnarbork alone against a Draugr (defense 2), after Start resolution, with 2 negative status
 * tokens (health, defense) and a positive attack token. Earth and Fire fill Weakness Strike. The
 * Miss track holds 1 rune: Deal +1 attack triggers. "Attack" offers Weakness Strike: 3 damage,
 * +2 for the 2 negative tokens, +1: total 6.
 */
const attackPrefillTokens = (): Table => {
    const name = CharacterName.Agnarbork
    const table = new Table('Winter of Giants', [hero(name)])
    const agnarbork = table.character(name).id
    addTokens(table, name, [
        { aspect: 'health', side: 'negative' },
        { aspect: 'defense', side: 'negative' },
        { aspect: 'attack', side: 'positive' }
    ])
    table.dispatch({
        type: 'enemy-kind/add',
        campaignId: table.campaignId,
        kind: {
            name: 'Draugr',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: 'Fear',
            ability2: '',
            boss: false,
            elite: false
        }
    })
    const [draugr] = table.campaign.enemyKinds
    if (!draugr) throw new Error('No enemy kind.')
    table.act(name, (ids) => ({
        type: 'combat/start',
        combatId: 'region',
        ...ids,
        featModes: { [agnarbork]: 'pick' },
        enemies: [{ kindId: draugr.id, count: 1 }]
    }))
    table.act(name, (ids) => ({ type: 'combat/pick-feat', ...ids, card: 'hero-1' }))
    table.placeGroup(name, [Earth, Fire, Dark])
    for (const slot of [0, 1])
        table.act(name, (ids) => ({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card: 'hero-1', slot }
        }))
    return table
        .act(name, (ids) => ({ type: 'combat/stop', ...ids }))
        .dispatch({ type: 'combat/resolve', campaignId: table.campaignId, combatId: 'region' })
}

/**
 * Snorri alone against a Draugr (defense 2), after Start resolution. Fire and Wind fill
 * Bloodlust, Wind and Fire fill Frenzy Strike. His positive attack token triggers: Deal +1
 * attack. "Attack" offers Bloodlust (total 4) and Frenzy Strike (total 2) with the cost of each
 * extra use.
 */
const attackPrefillRepeat = (): Table => {
    const table = new Table('Winter of Giants', [hero(Snorri)])
    const snorri = table.character(Snorri).id
    addTokens(table, Snorri, [{ aspect: 'attack', side: 'positive' }])
    table.dispatch({
        type: 'enemy-kind/add',
        campaignId: table.campaignId,
        kind: {
            name: 'Draugr',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: 'Fear',
            ability2: '',
            boss: false,
            elite: false
        }
    })
    const [draugr] = table.campaign.enemyKinds
    if (!draugr) throw new Error('No enemy kind.')
    const place = (card: FeatCardId, slot: number) =>
        table.act(Snorri, (ids) => ({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card, slot }
        }))
    table.act(Snorri, (ids) => ({
        type: 'combat/start',
        combatId: 'region',
        ...ids,
        featModes: { [snorri]: 'pick' },
        enemies: [{ kindId: draugr.id, count: 1 }]
    }))
    for (const card of ['hero-1', 'hero-3'] as const)
        table.act(Snorri, (ids) => ({ type: 'combat/pick-feat', ...ids, card }))
    table.placeGroup(Snorri, [Fire, Wind, Dark])
    place('hero-1', 0)
    place('hero-1', 1)
    table.placeGroup(Snorri, [Wind, Fire, Dark])
    place('hero-3', 0)
    place('hero-3', 1)
    return table
        .act(Snorri, (ids) => ({ type: 'combat/stop', ...ids }))
        .dispatch({ type: 'combat/resolve', campaignId: table.campaignId, combatId: 'region' })
}

/**
 * Mell alone against a Draugr (defense 2), after Start resolution. 2 Wind runes fill Gust Strike,
 * 2 Fire runes fill Crush. Her positive attack token triggers: Deal +1 attack. "Attack" offers
 * Gust Strike (2 damage, +2 for its 2 Wind runes: total 5) and Crush (total 5).
 */
const attackPrefillRuneBonus = (wild = false): Table => {
    const table = new Table('Winter of Giants', [hero(Mell)])
    const mell = table.character(Mell).id
    // Mell has no Wild rune: a gained one goes in her bag (the owner's ruling: it counts as Wind).
    if (wild) table.act(Mell, (ids) => ({ type: 'character/rune', ...ids, rune: Wild, delta: 1 }))
    addTokens(table, Mell, [{ aspect: 'attack', side: 'positive' }])
    table.dispatch({
        type: 'enemy-kind/add',
        campaignId: table.campaignId,
        kind: {
            name: 'Draugr',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: 'Fear',
            ability2: '',
            boss: false,
            elite: false
        }
    })
    const [draugr] = table.campaign.enemyKinds
    if (!draugr) throw new Error('No enemy kind.')
    const place = (card: FeatCardId, slot: number) =>
        table.act(Mell, (ids) => ({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card, slot }
        }))
    table.act(Mell, (ids) => ({
        type: 'combat/start',
        combatId: 'region',
        ...ids,
        featModes: { [mell]: 'pick' },
        enemies: [{ kindId: draugr.id, count: 1 }]
    }))
    for (const card of ['hero-3', 'class-0'] as const)
        table.act(Mell, (ids) => ({ type: 'combat/pick-feat', ...ids, card }))
    table.placeGroup(Mell, [Wind, wild ? Wild : Wind, Dark])
    place('hero-3', 0)
    place('hero-3', 1)
    table.placeGroup(Mell, [Fire, Fire, Dark])
    place('class-0', 0)
    place('class-0', 1)
    return table
        .act(Mell, (ids) => ({ type: 'combat/stop', ...ids }))
        .dispatch({ type: 'combat/resolve', campaignId: table.campaignId, combatId: 'region' })
}

/**
 * Health and Chronicle points: Volgr (max health 11) lost 2 health and has 3 Chronicle points,
 * Lydana (max health 8) is defeated, Maelling is at max health, and the custom hero Ulf has no max
 * health yet. Volgr is active.
 */
const healthTracks = (): Table => {
    const table = new Table('Winter of Giants', [
        hero(Lydana),
        hero(Volgr),
        hero(Maelling),
        customCharacter('Ulf')
    ])
    const tap = (name: string, type: 'character/health' | 'character/chronicle', delta: 1 | -1) =>
        table.act(name, (ids) => ({ type, ...ids, delta }))
    for (let i = 0; i < 2; i++) tap(Volgr, 'character/health', -1)
    for (let i = 0; i < 3; i++) tap(Volgr, 'character/chronicle', 1)
    for (let i = 0; i < 8; i++) tap(Lydana, 'character/health', -1)
    tap(Lydana, 'character/chronicle', 1)
    return table.act(Volgr, (ids) => ({ type: 'character/select', ...ids }))
}

/** Vorkal (Darkwoods) with 4 Hum tokens and 2 Chronicle points, active, and Maelling. */
const humTokens = (): Table => {
    const table = new Table('Into the Darkwoods', [hero(Vorkal), hero(Maelling)])
    for (let i = 0; i < 4; i++)
        table.act(Vorkal, (ids) => ({ type: 'character/hum-tokens', ...ids, delta: 1 }))
    // Vorkal, the first hero, is active from the start.
    for (let i = 0; i < 2; i++)
        table.act(Vorkal, (ids) => ({ type: 'character/chronicle', ...ids, delta: 1 }))
    return table
}

/** Dora (Lost Stories), active, with Sheik on Aggressive, and Maelling. */
const sheikStance = (): Table => {
    const table = new Table('Lost Stories', [hero(Dora), hero(Maelling)])
    return table.act(Dora, (ids) => ({
        type: 'character/sheik-stance',
        ...ids,
        stance: 'Aggressive'
    }))
}

/**
 * Ulf (Wildland, a Warlord), active, with his first guard fallen and his second guard at 3 health,
 * exhausted, and Volgr.
 */
const warlordGuards = (): Table => {
    const table = new Table('Into the Wildland', [hero(Ulf), hero(Volgr)])
    for (let i = 0; i < 5; i++)
        table.act(Ulf, (ids) => ({ type: 'character/guard-health', ...ids, guard: 0, delta: -1 }))
    for (let i = 0; i < 2; i++)
        table.act(Ulf, (ids) => ({ type: 'character/guard-health', ...ids, guard: 1, delta: -1 }))
    // Ulf, the first hero, is active from the start.
    return table.act(Ulf, (ids) => ({ type: 'character/guard-toggle', ...ids, guard: 1 }))
}

/**
 * Sigge, a Warlock, active, in a combat with a first group drawn, and Hexes in every place: 3 in
 * the first column (1 used), 4 in the second (the rune Hex used, so the next draw takes 4 runes)
 * and 1 revealed in the pool. Volgr is not a Warlock. With `battlecry`, the toggle is on: the rune
 * Hex worked twice (the next draw takes 5 runes) and the damage 2 Hex worked once of 2.
 */
const warlockHexes = (battlecry = false): Table => {
    const base = hero(Sigge)
    // This scenario gives the Warlock a small bag of its own to draw from.
    const counts: Partial<Record<RuneType, number>> = {
        Fire: 3,
        Earth: 3,
        Water: 2,
        Wind: 2,
        Dark: 1
    }
    const runes = emptyRunes().map((rune) => ({ ...rune, count: counts[rune.type] ?? 0 }))
    const table = new Table('The Weaver Road', [
        { ...base, runes, bag: freshBag(runes) },
        hero(Volgr)
    ])
    table.act(Sigge, (ids) => ({ type: 'combat/start', combatId: 'region', ...ids }))
    table.placeGroup(Sigge, [Fire, Water, Dark])
    const hexes = (type: 'cast' | 'consume' | 'forecast', tokens: number[]) =>
        table.act(Sigge, (ids) => ({ type: `hexes/${type}`, ...ids, tokens }))
    // Tokens: 0 rune, 1 feat, 2 Fast damage 1, 3 damage 1, 5 damage 2, 6 health 1, 8 health 2, 9 block 1.
    hexes('cast', [0, 3, 6, 9])
    table.act(Sigge, (ids) => ({ type: 'hexes/end-round', ...ids }))
    hexes('cast', [1, 5, 8])
    table.act(Sigge, (ids) => ({ type: 'hexes/use', ...ids, token: 5 }))
    // The rune Hex is in the second column, face up: it adds its rune to the next draw.
    table.act(Sigge, (ids) => ({ type: 'hexes/use', ...ids, token: 0 }))
    hexes('forecast', [2])
    if (battlecry) {
        table.act(Sigge, (ids) => ({ type: 'hexes/battlecry', ...ids, on: true }))
        table.act(Sigge, (ids) => ({ type: 'hexes/use', ...ids, token: 0 }))
    }
    return table
}

/**
 * A campaign of 4 heroes after 3 combats won together, with their XP, then a 4th combat in its
 * planning and a journal: the size of a real campaign, for the share link and its QR code.
 */
const sharedCampaign = (): Table => {
    const rng = seededRandom(5)
    const heroes = [Lydana, Volgr, Maelling, Kattly]
    const table = new Table('Winter of Giants', heroes.map(hero))
    const others = heroes.slice(1).map((name) => table.character(name).id)
    const plan = (name: string, groups: number) => {
        for (let index = 0; index < groups; index++) {
            const character = table.character(name)
            const planning = planningOf(table.campaign, character.id)
            if (!planning || !canDrawGroup(character.bag, planning)) return
            table.drawGroup(name, rng)
        }
        const planning = planningOf(table.campaign, table.character(name).id)
        if (planning && !planning.stopped && planning.missTrack.length < 5)
            table.act(name, (ids) => ({ type: 'combat/stop', ...ids }))
    }
    for (let round = 0; round < 3; round++) {
        table.act(Lydana, (ids) => ({ type: 'combat/start', combatId: newId(), ...ids, others }))
        for (const name of heroes) plan(name, 2 + (round % 2))
        const [combat] = table.campaign.combats
        if (!combat) throw new Error('No combat.')
        table
            .dispatch({ type: 'combat/resolve', campaignId: table.campaignId, combatId: combat.id })
            .dispatch({
                type: 'combat/end',
                campaignId: table.campaignId,
                combatId: combat.id,
                end: 'victory'
            })
    }
    table.act(Lydana, (ids) => ({
        type: 'combat/start',
        combatId: newId(),
        ...ids,
        others: [table.character(Volgr).id]
    }))
    table.drawGroup(Lydana, rng).drawGroup(Volgr, rng)
    return table
        .dispatch({
            type: 'campaign/update',
            campaignId: table.campaignId,
            changes: { notes: 'The giants of the north wake. Keep the runes of the old king.' }
        })
        .dispatch({
            type: 'campaign/journal',
            campaignId: table.campaignId,
            journal: {
                sessions: [
                    {
                        id: newId(),
                        date: '2026-12-12',
                        title: 'The frozen pass',
                        notes: 'Three fights in the snow. Volgr held the line; Kattly found a map.'
                    }
                ],
                quests: [
                    { id: newId(), title: 'Find the old king', done: false },
                    { id: newId(), title: 'Cross the frozen pass', done: true }
                ],
                keywords: ['Map', 'Oath']
            }
        })
}

/** Adds status tokens to a hero, one by one: the last one ends in the leftmost slot (R p.20). */
const addTokens = (table: Table, name: string, tokens: StatusToken[]): Table => {
    for (const token of tokens)
        table.act(name, (ids) => ({ type: 'character/status-add', ...ids, token }))
    return table
}

/**
 * Status tokens: Volgr with a full track (Gain 1 defense, Lose 1 health, Deal +1 attack, from the
 * right), Lydana with Lose 1 Chronicle point, Maelling with none. Volgr is active.
 */
const statusTokens = (): Table => {
    const table = new Table('Winter of Giants', [hero(Lydana), hero(Volgr), hero(Maelling)])
    addTokens(table, Volgr, [
        { aspect: 'defense', side: 'positive' },
        { aspect: 'health', side: 'negative' },
        { aspect: 'attack', side: 'positive' }
    ])
    addTokens(table, Lydana, [{ aspect: 'chronicle', side: 'negative' }])
    return table.act(Volgr, (ids) => ({ type: 'character/select', ...ids }))
}

/**
 * Lydana and Volgr after Start resolution, with status tokens. Volgr's Miss track is full: Lose 2
 * health, Lose 1 health and Lose 1 defense trigger. Lydana stopped with 1 rune on it: Gain 1
 * Chronicle point twice and Deal +1 attack trigger.
 */
const statusResolution = (): Table => {
    const table = new Table('Winter of Giants', [hero(Lydana), hero(Volgr)])
    addTokens(table, Volgr, [
        { aspect: 'attack', side: 'positive' },
        { aspect: 'defense', side: 'negative' },
        { aspect: 'health', side: 'negative' }
    ])
    addTokens(table, Lydana, [
        { aspect: 'chronicle', side: 'positive' },
        { aspect: 'attack', side: 'positive' }
    ])
    const volgr = table.character(Volgr).id
    table
        .act(Lydana, (ids) => ({
            type: 'combat/start',
            combatId: 'region',
            ...ids,
            others: [volgr]
        }))
        .placeGroup(Lydana, [Earth, Dark, Fire])
        .act(Lydana, (ids) => ({ type: 'combat/stop', ...ids }))
        .placeGroup(Volgr, [Dark, Dark, Dark])
        .placeGroup(Volgr, [Dark, Dark, Water])
    return table.dispatch({
        type: 'combat/resolve',
        campaignId: table.campaignId,
        combatId: 'region'
    })
}

/**
 * A party test of Lydana, Volgr and Maelling in one region: Strength 3, "At least 1 succeeds / all
 * fail". Lydana (active) has drawn and failed: 2 Fire, her only ones. The heroes in `drawn` draw
 * too: Volgr gets 3 Fire (a success), Maelling 2 Fire (a failure).
 */
const partyTest = (drawn: CharacterName[] = []): Table => {
    const table = new Table('Winter of Giants', [hero(Lydana), hero(Volgr), hero(Maelling)])
    const ids = [Lydana, Volgr, Maelling].map((name) => table.character(name).id)
    table.dispatch({
        type: 'party-test/start',
        campaignId: table.campaignId,
        testId: 'region',
        characterIds: ids,
        test: { type: 'Strength', difficulty: 3 },
        outcome: 'any'
    })
    const draws: Partial<Record<CharacterName, RuneType[]>> = {
        [Lydana]: [Fire, Fire, Wind, Dark, Dark, Water, Earth],
        [Volgr]: [Fire, Fire, Fire, Earth, Dark, Dark, Wind],
        [Maelling]: [Fire, Fire, Earth, Earth, Dark, Water, Wind]
    }
    for (const name of [Lydana, ...drawn])
        table.act(name, (heroIds) => ({
            type: 'test/draw',
            ...heroIds,
            test: { type: 'Strength', difficulty: 3 },
            runes: draws[name] ?? []
        }))
    return table
}

/**
 * Lydana, Volgr, Maelling and Kattly in one combat, in planning, each in another state: Lydana
 * (active) with 2 runes on the Miss track, Volgr stopped with 3 and a level up to spend, Maelling
 * hurt (6 of 10 health) with 1, and Kattly exhausted after an exhaust in planning.
 */
const fourHeroesCombat = (): Table => {
    const table = new Table('Winter of Giants', [
        hero(Lydana),
        hero(Volgr),
        hero(Maelling),
        hero(Kattly)
    ])
    const others = [Volgr, Maelling, Kattly].map((name) => table.character(name).id)
    table.act(Volgr, (ids) => ({
        type: 'character/progress',
        ...ids,
        progress: changeXp(table.character(Volgr).progress, 3),
        undoKind: 'xp'
    }))
    for (let i = 0; i < 4; i++)
        table.act(Maelling, (ids) => ({ type: 'character/health', ...ids, delta: -1 }))
    return table
        .act(Lydana, (ids) => ({ type: 'combat/start', combatId: newId(), ...ids, others }))
        .placeGroup(Lydana, [Dark, Dark, Earth])
        .placeGroup(Volgr, [Dark, Dark, Dark])
        .act(Volgr, (ids) => ({ type: 'combat/stop', ...ids }))
        .placeGroup(Maelling, [Earth, Wind, Dark])
        .placeGroup(Kattly, [Fire, Water, Dark])
        .act(Kattly, (ids) => ({ type: 'combat/exhaust', ...ids }))
}

export const SCENARIOS: Record<string, Scenario> = {
    'heroes': {
        description: 'The Heroes page: the comparison table of every hero, no campaign needed.',
        build: () => ({ data: { campaigns: [] }, route: '/heroes' })
    },
    'two-heroes': {
        description: 'A new campaign with Lydana and Volgr, nothing played yet.',
        build: () => party().state()
    },
    'hero-setup': {
        description: 'A new custom hero with no bag and no max health: the setup card shows.',
        build: () => new Table('Westmark', [customCharacter('Astrid')]).state()
    },
    'free-draw': {
        description: 'Lydana after a free draw of 9 runes for a card effect: no 7-rune limit.',
        build: () =>
            party()
                .act(Lydana, (ids) => ({
                    type: 'free/draw',
                    ...ids,
                    runes: [Earth, Fire, Water, Wind, Dark, Dark, Water, Wind, Fire]
                }))
                .state()
    },
    'attack-deck': {
        description:
            'The enemy attack deck after 4 recorded cards: 8 of 12 cards left. The panel shows open.',
        build: () => {
            const table = party()
            for (const kind of ['zeroAbility1', 'plus1', 'minus1Ability2', 'zero'] as const)
                table.dispatch({ type: 'attack-deck/reveal', campaignId: table.campaignId, kind })
            return { ...table.state(), openFlags: [ATTACK_DECK_OPEN_KEY] }
        }
    },
    'combat-planning': {
        description: 'Lydana in the middle of planning: two groups of 3 drawn, planning goes on.',
        build: () => {
            const rng = seededRandom(31)
            return party()
                .act(Lydana, (ids) => ({ type: 'combat/start', combatId: newId(), ...ids }))
                .drawGroup(Lydana, rng)
                .drawGroup(Lydana, rng)
                .state()
        }
    },
    'combat-full': {
        description:
            'Lydana with a full Miss track and an exhausted hero card, after an exhaust in planning.',
        build: () =>
            party()
                .act(Lydana, (ids) => ({ type: 'combat/start', combatId: newId(), ...ids }))
                .placeGroup(Lydana, [Dark, Dark, Dark])
                .act(Lydana, (ids) => ({ type: 'combat/exhaust', ...ids }))
                .placeGroup(Lydana, [Dark, Dark, Water])
                .placeGroup(Lydana, [Dark, Dark, Earth])
                .placeGroup(Lydana, [Dark, Fire, Wind])
                .state()
    },
    'party-ready': {
        description:
            'Two combats: Lydana and Volgr done planning, ready for resolution; Maelling alone, still planning.',
        build: () => partyReady().state()
    },
    'party-resolution': {
        description:
            'party-ready after Start resolution, then a forced exhaust of Lydana: the effects stay.',
        build: () => {
            const table = partyReady()
            const [region] = table.campaign.combats
            if (!region) throw new Error('No combat.')
            return table
                .dispatch({
                    type: 'combat/resolve',
                    campaignId: table.campaignId,
                    combatId: region.id
                })
                .act(Lydana, (ids) => ({ type: 'character/exhaust', ...ids }))
                .state()
        }
    },
    'combat-feats': {
        description:
            'Maelling with 5 feat cards drawn in the app (4, then 1 more), in a combat with Volgr.',
        build: () => featsCombat().state()
    },
    'combat-feats-pick': {
        description: 'combat-feats with Volgr active: he picks his physical cards, 2 picked.',
        build: () =>
            featsCombat()
                .act(Volgr, (ids) => ({ type: 'character/select', ...ids }))
                .state()
    },
    'combat-discard-bonus': {
        description:
            'Luriele with Ease and Iteration in hand and a discarded Thrust: its discard bonus shows as a reminder.',
        build: () => discardBonusCombat().state()
    },
    'combat-slots': {
        description:
            'Volgr with runes on the rune slots of his feat cards, Shield Bash active, 1 rune to place.',
        build: () => slotsCombat().state()
    },
    'combat-slots-odds': {
        description:
            'combat-slots with the last rune placed: the chance to fill each feat with the next draw.',
        build: () =>
            slotsCombat()
                .act(Volgr, (ids) => ({
                    type: 'combat/place',
                    ...ids,
                    source: { from: 'toPlace', index: 0 },
                    to: { card: 'hero-3', slot: 0 }
                }))
                .state()
    },
    'omenspeaker-guess': {
        description:
            'Omenspeaker in a combat, his 4 hero cards in hand and a group drawn onto the table, 2 Enemy Attack cards recorded: Improvised Sonata and Empathy show the chance of each rune type, Fear Song the chance of each modifier, Enthrall nothing.',
        build: () => omenspeakerGuess().state()
    },
    'johrus-flare': {
        description:
            'Johrus (Darkwoods, Demon Hunter) in a combat against a Draugr, in planning: Demonic Flare, an Attack and a Block, and Wrath picked, both active. Both tags of Demonic Flare and its "2 damage or Block 2" line show in the combat hand.',
        build: () => johrusFlare().state()
    },
    'dora-feats': {
        description:
            'A new Dora (Lost Stories, Bard): max health and bag from her card, no setup card; her hero feats name the stance of Sheik in their effect lines. The panel opens folded: with --click "Experience and feats", the Sheik lines show.',
        build: () => new Table('Lost Stories', [hero(Dora)]).state()
    },
    'hjalmar-feats': {
        description:
            'A new Hjalmar (Lost Stories, Warrior): max health and bag from his card, no setup card; his hero feats name the Dark runes of his Miss track, Instant and the stop of the draw in their effect lines, next to the Warrior class feats. The panel opens folded: with --click "Experience and feats", the lines show.',
        build: () => new Table('Lost Stories', [hero(Hjalmar)]).state()
    },
    'waldkarl-feats': {
        description:
            'A new Waldkarl (Lost Stories, Warrior): max health and bag from his card, no setup card; his hero feats next to the Warrior feats. The panel opens folded: with --click "Experience and feats", the effect lines show.',
        build: () => new Table('Lost Stories', [hero(Waldkarl)]).state()
    },
    'morkka-class': {
        description:
            'Morkka and Maelling (Ranger) in a Muspelheim campaign. The players chose the Ranger class for Morkka (MU p.4): he has its starting item, and the class picker warns that Maelling has the class. The panel opens folded: with --click "Experience and feats", the picker shows.',
        build: () =>
            new Table('Muspelheim', [hero(Morkka), hero(Maelling)])
                .act(Morkka, (ids) => ({
                    type: 'character/progress',
                    ...ids,
                    progress: { ...hero(Morkka).progress, heroClass: 'Ranger' }
                }))
                .state()
    },
    'feats-all-levels': {
        description:
            'Maelling with feats at Level I, II and Legendary and an Ultimate feat, in a combat holding a Legendary, a Level II and the Ultimate card.',
        build: () => {
            const table = new Table('Winter of Giants', [hero(Lydana), hero(Maelling)])
            const { progress } = table.character(Maelling)
            const levels = ['Legendary', 'II', 'II', 'I'] as const
            table.act(Maelling, (ids) => ({
                type: 'character/progress',
                ...ids,
                progress: {
                    ...progress,
                    feats: progress.feats.map((feat, index) => ({
                        ...feat,
                        level: levels[index] ?? 'I'
                    })),
                    ultimate: 'Ultimate Multi-Shot'
                }
            }))
            const cards: FeatCardId[] = ['hero-0', 'hero-2', 'class-0', 'ultimate']
            return table
                .act(Maelling, (ids) => ({
                    type: 'combat/start',
                    combatId: newId(),
                    ...ids,
                    featModes: { [ids.characterId]: 'draw' },
                    drawnFeats: { [ids.characterId]: cards }
                }))
                .placeGroup(Maelling, [Earth, Wind, Fire])
                .act(Maelling, (ids) => ({
                    type: 'combat/place',
                    ...ids,
                    source: { from: 'toPlace', index: 0 },
                    to: { card: 'hero-0', slot: 0 }
                }))
                .act(Maelling, (ids) => ({
                    type: 'combat/place',
                    ...ids,
                    source: { from: 'toPlace', index: 0 },
                    to: { card: 'hero-0', slot: 1 }
                }))
                .act(Maelling, (ids) => ({ type: 'character/select', ...ids }))
                .state()
        }
    },
    'ultimate-choice': {
        description:
            'Maelling (Ranger) with all 8 feats at Level II and no Ultimate feat: the Ultimate choice panel.',
        build: () => {
            const table = new Table('Winter of Giants', [hero(Lydana), hero(Maelling)])
            const { progress } = table.character(Maelling)
            return table
                .act(Maelling, (ids) => ({
                    type: 'character/progress',
                    ...ids,
                    progress: {
                        ...progress,
                        feats: progress.feats.map((feat) => ({ ...feat, level: 'II' as const })),
                        ultimate: null
                    }
                }))
                .act(Maelling, (ids) => ({ type: 'character/select', ...ids }))
                .state()
        }
    },
    'health': {
        description:
            'Health and Chronicle points: Volgr hurt with 3 points, Lydana defeated, Ulf with no max health.',
        build: () => healthTracks().state()
    },
    'health-defeated': {
        description: 'health with Lydana active: Defeated and Back in the game.',
        build: () =>
            healthTracks()
                .act(Lydana, (ids) => ({ type: 'character/select', ...ids }))
                .state()
    },
    'hum-tokens': {
        description:
            'Hum tokens: Vorkal, active, with 4 Hum tokens and 2 Chronicle points; Maelling.',
        build: () => humTokens().state()
    },
    'sheik-stance': {
        description: 'Sheik stance: Dora, active, with Sheik on Aggressive; Maelling.',
        build: () => sheikStance().state()
    },
    'companions': {
        description:
            'Companions: Lydana, active, with Ox ready and Wulterfish used; Volgr with none.',
        build: () => companions().state()
    },
    'companions-combat': {
        description:
            'Companions in a combat: Lydana in planning with Ox ready and Wulterfish used; Volgr.',
        build: () =>
            companions()
                .act(Lydana, (ids) => ({ type: 'combat/start', combatId: newId(), ...ids }))
                .state()
    },
    'rot-tokens': {
        description:
            'Rot tokens: Yrvvi, active, with 3 Rot tokens and 2 Chronicle points; Maelling.',
        build: () => rotTokens().state()
    },
    'thorn-beast': {
        description:
            'Thorn Beast in play: Volgr, active, with 3 Thornroot tokens; Maelling with 4 (5 left in the box).',
        build: () => thornBeast().state()
    },
    'warlord-guards': {
        description:
            'Guards of the Warlord: Ulf, active, with a fallen guard and an exhausted guard at 3; Volgr.',
        build: () => warlordGuards().state()
    },
    'warlock-hexes': {
        description:
            'Hexes of the Warlock: Sigge, active, in a combat, 3 Hexes in the first column (1 used), 4 in the second (the rune Hex used: the next draw takes 4 runes), 1 revealed; Volgr.',
        build: () => warlockHexes().state()
    },
    'warlock-hexes-battlecry': {
        description:
            'Hexes of the Warlock with the Battlecry toggle on: the rune Hex used twice (the next draw takes 5 runes), the damage 2 Hex used 1 of 2, in a combat in planning.',
        build: () => warlockHexes(true).state()
    },
    'statuses': {
        description:
            'Status tokens: Volgr with a full track, Lydana with 1 token, Maelling with none. Volgr active.',
        build: () => statusTokens().state()
    },
    'statuses-resolution': {
        description:
            'Lydana and Volgr after Start resolution with status tokens: health, Chronicle points, attack and defense effects.',
        build: () =>
            statusResolution()
                .act(Volgr, (ids) => ({ type: 'character/select', ...ids }))
                .state()
    },
    'level-up': {
        description:
            'Volgr ready to level up: feat names from the feat catalog, one feat at Level II, 3 XP to spend.',
        build: () => {
            const table = party()
            table.act(Volgr, (ids) => ({
                type: 'character/progress',
                ...ids,
                progress: changeXp(table.character(Volgr).progress, 6),
                undoKind: 'xp'
            }))
            const { progress, template } = table.character(Volgr)
            const [feat] = progress.feats
            if (!feat) throw new Error('Volgr has no feat.')
            const upgraded = levelUp(
                progress,
                feat.slot,
                { id: newId(), at: nowIso() },
                featName(feat, progress, template)
            )
            return table
                .act(Volgr, (ids) => ({
                    type: 'character/progress',
                    ...ids,
                    progress: upgraded,
                    undoKind: 'level-up'
                }))
                .act(Volgr, (ids) => ({ type: 'character/select', ...ids }))
                .state()
        }
    },
    'titles': {
        description:
            'Titles: Lydana (active) with 3 active Titles (1 mandatory) and 1 inactive, and a gained Wild rune; Volgr with none.',
        build: () => {
            const table = party()
            const title = (name: string, runes: RuneType[], mandatory = false) =>
                table.act(Lydana, (ids) => ({
                    type: 'title/add',
                    ...ids,
                    name,
                    runes,
                    mandatory,
                    fromGained: false
                }))
            title('Bearer of the Ember', [Fire], true)
            title('Wanderer of the Mist', [Water, Wind])
            title('Oathkeeper', [])
            title('Old Companion', [Earth])
            const idle = table.character(Lydana).titles.at(-1)
            if (!idle) throw new Error('Lydana has no Title.')
            return table
                .act(Lydana, (ids) => ({ type: 'title/toggle', ...ids, titleId: idle.id }))
                .act(Lydana, (ids) => ({ type: 'character/rune', ...ids, rune: Wild, delta: 1 }))
                .state()
        }
    },
    'items': {
        description:
            'Items: Volgr (active) plans a combat with 2 items; Briya used her Instant starting item.',
        build: () => {
            const table = new Table('Winter of Giants', [hero(Volgr), hero(Briya)])
            const briya = table.character(Briya).id
            table.act(Volgr, (ids) => ({
                type: 'item/add',
                ...ids,
                at: 'bottom',
                item: {
                    kind: 'typed',
                    name: 'Horn of the North',
                    cost: 1,
                    instant: true,
                    effects: ['Each hero in the region gains 1 Chronicle point']
                }
            }))
            for (let tap = 0; tap < 3; tap++)
                table.act(Briya, (ids) => ({ type: 'character/chronicle', ...ids, delta: 1 }))
            table.act(Volgr, (ids) => ({
                type: 'combat/start',
                combatId: newId(),
                ...ids,
                others: [briya]
            }))
            const [tools] = table.character(Briya).items
            if (!tools) throw new Error('Briya has no item.')
            return table
                .act(Briya, (ids) => ({ type: 'item/use', ...ids, itemId: tools.id }))
                .state()
        }
    },
    'items-add': {
        description:
            'Items deck out of a combat: Volgr (active) lost his starting item; the add form offers it back.',
        build: () => {
            const table = party()
            const [weapons] = table.character(Volgr).items
            if (!weapons) throw new Error('Volgr has no item.')
            return table
                .act(Volgr, (ids) => ({ type: 'item/remove', ...ids, itemId: weapons.id }))
                .act(Volgr, (ids) => ({ type: 'character/select', ...ids }))
                .state()
        }
    },
    'combat-enemies': {
        description:
            'Enemies: Lydana (active) and Volgr fight 2 Draugr and an Elite Draugr chief; Draugr 1 took 4 damage, Draugr 2 is defeated. A Boss kind waits unused.',
        build: () => enemiesCombat().state()
    },
    'combat-enemies-free': {
        description: 'The same combat once the last enemy fell: the panel offers Enemies defeated.',
        build: () => {
            const table = enemiesCombat()
            const [first, , chief] = enemiesOfCombat(table)
            if (!first || !chief) throw new Error('The combat has no enemies.')
            const hit = (enemyId: string, total: number) =>
                table.dispatch({
                    type: 'enemy/attack',
                    campaignId: table.campaignId,
                    combatId: combatIdOf(table),
                    enemyId,
                    characterId: table.character(Lydana).id,
                    total
                })
            hit(first.id, 9)
            hit(chief.id, 12)
            return table.state()
        }
    },
    'combat-attack-prefill': {
        description:
            'Volgr after Start resolution against 2 Draugr, Sacrifice and Crush active, attack +1: "Attack" offers both cards (use --click "Attack it: Draugr 1").',
        build: () => attackPrefillCombat().state()
    },
    'combat-attack-prefill-hits': {
        description:
            'Maelling after Start resolution against a Draugr, Quick Shot and Ultimate Multi-Shot active, attack +1: the cost of an Ultimate option and 3 hits (use --click "Attack it: Draugr").',
        build: () => attackPrefillHits().state()
    },
    'combat-attack-prefill-tokens': {
        description:
            'Agnarbork after Start resolution against a Draugr, Weakness Strike active, 2 negative status tokens and attack +1: the bonus of Weakness Strike (use --click "Attack it: Draugr").',
        build: () => attackPrefillTokens().state()
    },
    'combat-attack-prefill-repeat': {
        description:
            'Snorri after Start resolution against a Draugr, Bloodlust and Frenzy Strike active, attack +1: the cost of each extra use of Frenzy Strike (use --click "Attack it: Draugr").',
        build: () => attackPrefillRepeat().state()
    },
    'combat-attack-prefill-rune-bonus': {
        description:
            'Mell after Start resolution against a Draugr, Gust Strike (2 Wind runes) and Crush active, attack +1: the bonus per Wind rune of Gust Strike (use --click "Attack it: Draugr").',
        build: () => attackPrefillRuneBonus().state()
    },
    'combat-attack-prefill-rune-bonus-wild': {
        description:
            'Mell after Start resolution against a Draugr, Gust Strike (1 Wind rune and 1 Wild rune) and Crush active, attack +1: a Wild rune counts for the bonus of Gust Strike (use --click "Attack it: Draugr").',
        build: () => attackPrefillRuneBonus(true).state()
    },
    'combat-enemy-attacks': {
        description:
            'Resolution of the enemies combat: Draugr 1 attacked Volgr (+1 card, defense 1: 3 health lost); the Draugr chief still attacks. Lydana is active. With --click "It attacks: Draugr chief", the open form.',
        build: () => enemyAttack(enemiesResolution(), 0, Volgr, 'plus1', 1).state()
    },
    'enemies-on-map': {
        description:
            'The enemies combat ended with "Combat over": the Draugr with 4 damage (shown as "Draugr", Health 1/5) and the Draugr chief stay on the map. With --click "Start combat", the picker offers them.',
        build: () => {
            const table = enemiesCombat()
            return table
                .dispatch({
                    type: 'combat/end',
                    campaignId: table.campaignId,
                    combatId: combatIdOf(table),
                    end: 'over'
                })
                .state()
        }
    },
    'combat-enemy-card-drawn': {
        description:
            'Resolution of the enemies combat in "Draw in the app": the app drew +1 for the Draugr chief, not resolved yet. With --click "It attacks: Draugr chief", the form with the drawn card.',
        build: () => {
            const table = enemiesResolution()
            table.dispatch({ type: 'attack-deck/mode', campaignId: table.campaignId, mode: 'draw' })
            const chief = enemiesOfCombat(table)[2]
            if (!chief) throw new Error('No Draugr chief.')
            return table
                .dispatch({
                    type: 'enemy/draw-card',
                    campaignId: table.campaignId,
                    combatId: combatIdOf(table),
                    enemyId: chief.id,
                    card: 'plus1'
                })
                .state()
        }
    },
    'combat-enemy-draw': {
        description:
            'Resolution of the enemies combat in "Draw in the app", no card drawn yet. With --click "It attacks: Draugr chief", the form with "Draw the attack card".',
        build: () => {
            const table = enemiesResolution()
            return table
                .dispatch({ type: 'attack-deck/mode', campaignId: table.campaignId, mode: 'draw' })
                .state()
        }
    },
    'combat-boss': {
        description:
            'A Boss with 3 heroes in the campaign: the Frost giant (health 12 x 3 = 36) took 20 damage and made 1 of its 3 attacks in resolution. Lydana is active. With --click "It attacks: Frost giant", the open form.',
        build: () => bossCombat().state()
    },
    'combat-many-enemies': {
        description:
            'Planning of a combat against 6 kinds of enemy, 9 enemies: the line under the heading wraps.',
        build: () => {
            const table = new Table('Winter of Giants', [hero(Lydana), hero(Volgr)])
            const names = [
                'Draugr',
                'Draugr chief',
                'Frost wolf',
                'Barrow wraith',
                'Mountain troll',
                'Bandit archer'
            ]
            for (const name of names)
                table.dispatch({
                    type: 'enemy-kind/add',
                    campaignId: table.campaignId,
                    kind: {
                        name,
                        health: 5,
                        attack: 3,
                        defense: 2,
                        ability1: '',
                        ability2: '',
                        boss: false,
                        elite: false
                    }
                })
            const kinds = table.campaign.enemyKinds
            const volgr = table.character(Volgr).id
            return table
                .act(Lydana, (ids) => ({
                    type: 'combat/start',
                    combatId: newId(),
                    ...ids,
                    others: [volgr],
                    enemies: kinds.map((kind, index) => ({
                        kindId: kind.id,
                        count: index < 3 ? 2 : 1
                    }))
                }))
                .state()
        }
    },
    'combat-hero-defeated': {
        description:
            'Resolution of the enemies combat: Draugr 1 (+2) and the Draugr chief (+3) took Lydana (active) to 0 health: out of the combat.',
        build: () => {
            const table = enemyAttack(enemiesResolution(), 0, Lydana, 'plus2', 0)
            return enemyAttack(table, 2, Lydana, 'plus3', 0).state()
        }
    },
    'party-test-picker': {
        description:
            'Lydana, Volgr and Maelling, nothing played. With --click "Party test", the picker of a party test.',
        build: () =>
            new Table('Winter of Giants', [hero(Lydana), hero(Volgr), hero(Maelling)]).state()
    },
    'party-test-draws': {
        description:
            'A party test of 3 heroes, Strength 3, at least 1 succeeds / all fail: Lydana (active) failed, Volgr and Maelling still to draw.',
        build: () => partyTest().state()
    },
    'party-test-outcome': {
        description:
            'The same party test once every hero has drawn: Lydana and Maelling failed, Volgr succeeded, so at least 1 hero succeeds.',
        build: () => partyTest([Volgr, Maelling]).state()
    },
    'combat-four-heroes': {
        description:
            'Lydana (active), Volgr, Maelling and Kattly in one combat, each in another state: the switcher at its fullest.',
        build: () => fourHeroesCombat().state()
    },
    'five-heroes': {
        description: 'A new campaign of 5 heroes: the switcher scrolls on a phone.',
        build: () =>
            new Table('Winter of Giants', [
                hero(Lydana),
                hero(Volgr),
                hero(Maelling),
                hero(Kattly),
                hero(Briya)
            ]).state()
    },
    'share-campaign': {
        description:
            'Share page of 4 heroes after 3 combats won, with a combat in planning and a journal.',
        build: () => {
            const table = sharedCampaign()
            return { ...table.state(), route: `/c/${table.campaignId}/share` }
        }
    }
}

export const scenarioNames = (): string[] => Object.keys(SCENARIOS)
