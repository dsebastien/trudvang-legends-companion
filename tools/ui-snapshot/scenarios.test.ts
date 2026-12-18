import { describe, expect, it } from 'vitest'
import { combatPhase, isPlanningOver, MISS_TRACK_SIZE, planningOf } from '../../src/domain/combat'
import {
    canChooseUltimate,
    canLevelUp,
    classOf,
    featName,
    ultimateCards
} from '../../src/domain/progress'
import { healthOf, isDefeated, maxHealthOf } from '../../src/domain/health'
import { needsSetup } from '../../src/domain/hero-setup'
import { itemView } from '../../src/domain/items'
import { attackPrefills } from '../../src/domain/attack-prefill'
import { featCardView } from '../../src/domain/feat-deck'
import { heroResult, partyOutcome } from '../../src/domain/party-test'
import { parseAppData } from '../../src/store/storage'
import { encodeShare, shareUrl } from '../../src/store/share'
import { CharacterName, RuneType } from '../../src/enums'
import { characterFromTemplate } from '../../src/domain/campaign'
import { charMap } from '../../src/k'
import type { Campaign } from '../../src/types'
import { ATTACK_DECK_OPEN_KEY } from '../../src/components/fold-keys'
import { SCENARIOS, scenarioNames, Table } from './scenarios'

const build = (name: string) => {
    const scenario = SCENARIOS[name]
    if (!scenario) throw new Error(`No scenario ${name}`)
    return scenario.build()
}

const onlyCampaign = (name: string): Campaign => {
    const [campaign, ...others] = build(name).data.campaigns
    if (!campaign || others.length > 0) throw new Error(`${name} must hold one campaign`)
    return campaign
}

describe('UI snapshot scenarios', () => {
    it('has the four scenarios of the ticket', () => {
        expect(scenarioNames()).toEqual(
            expect.arrayContaining(['two-heroes', 'combat-planning', 'combat-full', 'level-up'])
        )
    })

    it.each(scenarioNames())('%s survives a save and a load unchanged', (name) => {
        const { data } = build(name)
        const loaded = parseAppData(JSON.parse(JSON.stringify(data)))
        expect(loaded).toEqual(data)
    })

    it.each(scenarioNames())('%s opens a page of its campaign', (name) => {
        const { data, route } = build(name)
        // The Heroes page needs no campaign.
        if (name === 'heroes') return
        expect(route).toMatch(new RegExp(`^/c/${data.campaigns[0]?.id ?? 'none'}(/|$)`))
    })

    it('heroes: opens the Heroes page with no campaign', () => {
        const { data, route } = build('heroes')
        expect(data.campaigns).toEqual([])
        expect(route).toBe('/heroes')
    })

    it('dora-feats: a new Dora, with nothing played yet', () => {
        const campaign = onlyCampaign('dora-feats')
        expect(campaign.characters.map((character) => character.name)).toEqual(['Dora'])
        expect(campaign.combats).toEqual([])
    })

    it('johrus-flare: Johrus in planning, with Demonic Flare and Wrath active', () => {
        const campaign = onlyCampaign('johrus-flare')
        const [combat] = campaign.combats
        const [planning] = combat?.heroes ?? []
        expect(campaign.characters.map((character) => character.name)).toEqual(['Johrus'])
        expect(planning?.featCards).toEqual(['hero-0', 'hero-3'])
        expect(planning?.onFeats).toHaveLength(4)
        const johrus = campaign.characters[0]
        if (!planning || !johrus) throw new Error('No combat')
        const flare = featCardView('hero-0', johrus.progress, johrus.template).card
        expect(flare && [flare.type, flare.alsoType]).toEqual(['Attack', 'Block'])
    })

    it('omenspeaker-guess: his 4 hero cards in hand, a group on the table, 2 attack cards recorded', () => {
        const campaign = onlyCampaign('omenspeaker-guess')
        const [combat] = campaign.combats
        expect(campaign.characters.map((character) => character.name)).toEqual(['Omenspeaker'])
        expect(combat?.heroes[0]?.featCards).toEqual(['hero-0', 'hero-1', 'hero-2', 'hero-3'])
        expect(combat?.heroes[0]?.groups).toBe(1)
        expect(campaign.attackDeck.revealed).toEqual(['zeroAbility1', 'minus1Ability2'])
    })

    it('hjalmar-feats: a new Hjalmar, with nothing played yet', () => {
        const campaign = onlyCampaign('hjalmar-feats')
        expect(campaign.characters.map((character) => character.name)).toEqual(['Hjalmar'])
        expect(campaign.combats).toEqual([])
    })

    it('morkka-class: Morkka with the Ranger class the players chose, next to Maelling', () => {
        const campaign = onlyCampaign('morkka-class')
        const morkka = campaign.characters.find((character) => character.name === 'Morkka')
        expect(morkka?.progress.heroClass).toBe('Ranger')
        expect(morkka?.items.map((item) => item.kind)).toEqual(['starting'])
    })

    it('waldkarl-feats: a new Waldkarl, with nothing played yet', () => {
        const campaign = onlyCampaign('waldkarl-feats')
        expect(campaign.characters.map((character) => character.name)).toEqual(['Waldkarl'])
        expect(campaign.combats).toEqual([])
    })

    it('two-heroes: a campaign with two heroes and nothing played yet', () => {
        const campaign = onlyCampaign('two-heroes')
        expect(campaign.characters.map((character) => character.name)).toEqual(['Lydana', 'Volgr'])
        expect(campaign.combats).toEqual([])
        expect(campaign.characters.every((character) => character.log.length === 0)).toBe(true)
    })

    it('hero-setup: a new custom hero with no starting runes and no max health', () => {
        const campaign = onlyCampaign('hero-setup')
        const [astrid, ...others] = campaign.characters
        expect(others).toEqual([])
        expect(astrid?.name).toBe('Astrid')
        expect(astrid && needsSetup(astrid)).toBe(true)
        expect(astrid?.bag.inBag).toEqual([])
    })

    it('free-draw: Lydana has 9 runes of a free draw on the table, out of a combat and a test', () => {
        const campaign = onlyCampaign('free-draw')
        const hero = campaign.characters.find((item) => item.id === campaign.activeCharacterId)
        expect(hero?.name).toBe('Lydana')
        expect(hero?.bag.drawn).toHaveLength(9)
        expect(hero?.bag.mode).toBe('free')
        expect(hero?.test).toBeNull()
        expect(campaign.combats).toEqual([])
        expect(hero?.log.map((entry) => entry.kind)).toEqual(['free'])
    })

    it('party-test-picker: 3 heroes, nothing played', () => {
        const campaign = onlyCampaign('party-test-picker')
        expect(campaign.characters.map((hero) => hero.name)).toEqual([
            'Lydana',
            'Volgr',
            'Maelling'
        ])
        expect(campaign.partyTests).toEqual([])
    })

    it('party-test-draws: Lydana failed, Volgr and Maelling still to draw', () => {
        const campaign = onlyCampaign('party-test-draws')
        const [test] = campaign.partyTests
        expect(test).toMatchObject({ test: { type: 'Strength', difficulty: 3 }, outcome: 'any' })
        expect(test?.heroes).toHaveLength(3)
        const results = campaign.characters.map((hero) => test && heroResult(hero, test.test))
        expect(results).toEqual([false, null, null])
        expect(campaign.activeCharacterId).toBe(campaign.characters[0]?.id)
    })

    it('party-test-outcome: every hero has drawn, at least 1 hero succeeds', () => {
        const campaign = onlyCampaign('party-test-outcome')
        const [test] = campaign.partyTests
        if (!test) throw new Error('No party test')
        const results = campaign.characters.map((hero) => heroResult(hero, test.test))
        expect(results).toEqual([false, true, false])
        expect(partyOutcome(test.outcome, results)).toBe('success')
    })

    it('attack-deck: 4 cards recorded, 8 cards left', () => {
        const deck = onlyCampaign('attack-deck').attackDeck
        expect(deck.revealed).toEqual(['zeroAbility1', 'plus1', 'minus1Ability2', 'zero'])
        expect(deck.mode).toBe('record')
        expect(deck.reshuffledBy).toBeNull()
        // The scenario is about the panel: it shows it open.
        expect(build('attack-deck').openFlags).toEqual([ATTACK_DECK_OPEN_KEY])
    })

    it('combat-planning: the active hero is in the middle of planning, two groups drawn', () => {
        const campaign = onlyCampaign('combat-planning')
        const hero = campaign.characters.find((item) => item.id === campaign.activeCharacterId)
        const planning = hero && planningOf(campaign, hero.id)
        expect(planning?.groups).toBe(2)
        expect(planning && isPlanningOver(planning)).toBe(false)
        expect(hero?.bag.drawn).toHaveLength(6)
    })

    it('combat-planning: the same draws on every run', () => {
        const table = () =>
            build('combat-planning').data.campaigns[0]?.combats[0]?.heroes.map((planning) => [
                planning.onFeats,
                planning.missTrack
            ])
        expect(table()).toEqual(table())
    })

    it('combat-full: a full Miss track and an exhausted hero card', () => {
        const campaign = onlyCampaign('combat-full')
        const hero = campaign.characters.find((item) => item.id === campaign.activeCharacterId)
        const planning = hero && planningOf(campaign, hero.id)
        expect(planning?.missTrack).toHaveLength(MISS_TRACK_SIZE)
        expect(hero?.exhausted).toBe(true)
        expect(campaign.undo.length).toBeGreaterThan(0)
    })

    it('party-ready: two combats, the one of Lydana and Volgr ready for resolution', () => {
        const campaign = onlyCampaign('party-ready')
        const [region, other] = campaign.combats
        expect(region?.heroes).toHaveLength(2)
        expect(other?.heroes).toHaveLength(1)
        expect(region && combatPhase(region, campaign.activeCharacterId ?? '')).toBe('ready')
        expect(region?.heroes[1]?.missTrack).toHaveLength(MISS_TRACK_SIZE)
        expect(other && combatPhase(other, other.heroes[0]?.characterId ?? '')).toBe('planning')
    })

    it('party-resolution: resolution started, then a forced exhaust that leaves the effect', () => {
        const campaign = onlyCampaign('party-resolution')
        const [region] = campaign.combats
        expect(region?.resolution).toHaveLength(2)
        expect(campaign.characters.find((item) => item.name === 'Lydana')?.exhausted).toBe(true)
        expect(region?.resolution?.[0]?.heroCardMiss).toBe(false)
    })

    it('level-up: Volgr can level up, with feat names from the feat catalog', () => {
        const campaign = onlyCampaign('level-up')
        const hero = campaign.characters.find((item) => item.id === campaign.activeCharacterId)
        if (!hero) throw new Error('No active hero')
        expect(hero.name).toBe('Volgr')
        expect(canLevelUp(hero.progress)).toBe(true)
        expect(classOf(hero.progress, hero.template)).toBe('Warrior')
        expect(
            hero.progress.feats.map((feat) => featName(feat, hero.progress, hero.template))
        ).toContain('Shield Bash')
        expect(hero.progress.levelUps).toHaveLength(1)
    })

    it('combat-feats: Maelling with 5 feat cards drawn in the app, Volgr picking his', () => {
        const campaign = onlyCampaign('combat-feats')
        const hero = campaign.characters.find((item) => item.id === campaign.activeCharacterId)
        if (!hero) throw new Error('No active hero')
        expect(hero.name).toBe('Maelling')
        expect(planningOf(campaign, hero.id)).toMatchObject({ featMode: 'draw', extraFeats: 1 })
        expect(planningOf(campaign, hero.id)?.featCards).toHaveLength(5)
        expect(hero.featDeck.deck).toHaveLength(3)
        const volgr = campaign.characters.find((item) => item.name === 'Volgr')
        expect(volgr && planningOf(campaign, volgr.id)).toMatchObject({
            featMode: 'pick',
            featCards: ['hero-0', 'class-2']
        })
    })

    it('combat-feats-pick: the same combat, with Volgr active', () => {
        const campaign = onlyCampaign('combat-feats-pick')
        const hero = campaign.characters.find((item) => item.id === campaign.activeCharacterId)
        expect(hero?.name).toBe('Volgr')
    })

    it('combat-discard-bonus: Luriele with a discarded Thrust', () => {
        const campaign = onlyCampaign('combat-discard-bonus')
        const hero = campaign.characters[0]
        if (!hero) throw new Error('No hero')
        const planning = planningOf(campaign, hero.id)
        expect(planning?.featCards).toEqual(['hero-1', 'hero-0'])
        expect(planning?.discarded?.map((item) => item.card)).toEqual(['class-0'])
    })

    describe('a step that changes nothing stops the scenario', () => {
        const table = () => {
            const template = charMap.get(CharacterName.Lydana)
            if (!template) throw new Error('No Lydana')
            return new Table('Test', [characterFromTemplate(template)])
        }

        it('a draw with no combat', () => {
            expect(() => table().placeGroup(CharacterName.Lydana, [RuneType.Dark])).toThrow(
                'combat/draw changed nothing'
            )
        })

        it('runes the bag does not hold', () => {
            const started = table().act(CharacterName.Lydana, (ids) => ({
                type: 'combat/start',
                combatId: 'region',
                ...ids
            }))
            expect(() => started.placeGroup(CharacterName.Lydana, [RuneType.Wild])).toThrow(
                'combat/draw changed nothing'
            )
        })
    })

    it('combat-slots: runes on slots, an active feat and 1 rune to place', () => {
        const campaign = onlyCampaign('combat-slots')
        const planning = campaign.combats[0]?.heroes[0]
        expect(planning?.toPlace.map((rune) => rune.type)).toEqual([RuneType.Earth])
        expect(planning?.onFeats.map((rune) => rune.on)).toEqual([
            { card: 'hero-0', slot: 0 },
            { card: 'hero-0', slot: 1 },
            { card: 'hero-2', slot: 0 },
            { card: 'hero-1', slot: 0 }
        ])
        expect(planning?.missTrack.map((rune) => rune.type)).toEqual([RuneType.Dark])
    })

    it('combat-slots-odds: every rune placed, so the next draw and the feat odds are open', () => {
        const campaign = onlyCampaign('combat-slots-odds')
        const planning = campaign.combats[0]?.heroes[0]
        expect(planning?.toPlace).toEqual([])
        expect(planning?.onFeats.at(-1)?.on).toEqual({ card: 'hero-3', slot: 0 })
    })

    it('feats-all-levels: Maelling holds a Legendary, a Level II and the Ultimate card in a combat', () => {
        const campaign = onlyCampaign('feats-all-levels')
        const maelling = campaign.characters.find((character) => character.name === 'Maelling')
        expect(maelling?.progress.feats.map((feat) => feat.level)).toEqual([
            'Legendary',
            'II',
            'II',
            'I',
            'I',
            'I',
            'I',
            'I'
        ])
        expect(maelling?.progress.ultimate).toBe('Ultimate Multi-Shot')
        const planning = campaign.combats[0]?.heroes[0]
        expect(planning?.featCards).toEqual(['hero-0', 'hero-2', 'class-0', 'ultimate'])
        expect(planning?.onFeats.map((rune) => rune.on)).toEqual([
            { card: 'hero-0', slot: 0 },
            { card: 'hero-0', slot: 1 }
        ])
        expect(planning?.toPlace.map((rune) => rune.type)).toEqual([RuneType.Fire])
    })

    it('ultimate-choice: Maelling (active) has every feat at Level II and no Ultimate feat', () => {
        const campaign = onlyCampaign('ultimate-choice')
        const maelling = campaign.characters.find((character) => character.name === 'Maelling')
        if (!maelling) throw new Error('No Maelling')
        expect(campaign.activeCharacterId).toBe(maelling.id)
        expect(maelling.progress.feats).toHaveLength(8)
        expect(maelling.progress.feats.every((feat) => feat.level === 'II')).toBe(true)
        expect(maelling.progress.ultimate).toBeNull()
        expect(campaign.combats).toEqual([])
        expect(canChooseUltimate(maelling.progress)).toBe(true)
        expect(classOf(maelling.progress, maelling.template)).toBe('Ranger')
        expect(ultimateCards(maelling.progress, maelling.template)).toHaveLength(2)
    })

    it('health: Volgr hurt with Chronicle points, Lydana defeated, Ulf with no max health', () => {
        const campaign = onlyCampaign('health')
        const hero = (name: string) => {
            const found = campaign.characters.find((item) => item.name === name)
            if (!found) throw new Error(`No ${name}`)
            return found
        }
        expect(
            campaign.characters.find((item) => item.id === campaign.activeCharacterId)?.name
        ).toBe('Volgr')
        expect([healthOf(hero('Volgr')), maxHealthOf(hero('Volgr'))]).toEqual([9, 11])
        expect(hero('Volgr').chroniclePoints).toBe(3)
        expect(isDefeated(hero('Lydana'))).toBe(true)
        expect(healthOf(hero('Maelling'))).toBe(10)
        expect(maxHealthOf(hero('Ulf'))).toBeNull()
    })

    it('companions: Lydana with a ready and a used Companion, Volgr with none', () => {
        const campaign = onlyCampaign('companions')
        const [lydana, volgr] = campaign.characters
        expect(campaign.activeCharacterId).toBe(lydana?.id)
        expect(lydana?.companions.map(({ name, used }) => [name, used])).toEqual([
            ['Ox', false],
            ['Wulterfish', true]
        ])
        expect(volgr?.companions).toEqual([])
    })

    it('companions-combat: the same Companions with Lydana in a combat', () => {
        const campaign = onlyCampaign('companions-combat')
        expect(campaign.combats).toHaveLength(1)
        expect(campaign.characters[0]?.companions).toHaveLength(2)
    })

    it('rot-tokens: Yrvvi active with 3 Rot tokens and 2 Chronicle points, Maelling with none', () => {
        const campaign = onlyCampaign('rot-tokens')
        const [yrvvi, maelling] = campaign.characters
        expect(campaign.activeCharacterId).toBe(yrvvi?.id)
        expect(yrvvi).toMatchObject({ name: 'Yrvvi', rotTokens: 3, chroniclePoints: 2 })
        expect(maelling).toMatchObject({ name: 'Maelling', rotTokens: 0 })
    })

    it('thorn-beast: the Thorn Beast in play, Volgr active with 3 Thornroot tokens, Maelling with 4', () => {
        const campaign = onlyCampaign('thorn-beast')
        const [volgr, maelling] = campaign.characters
        expect(campaign.thornBeast).toBe(true)
        expect(campaign.activeCharacterId).toBe(volgr?.id)
        expect(volgr).toMatchObject({ name: 'Volgr', thornrootTokens: 3 })
        expect(maelling).toMatchObject({ name: 'Maelling', thornrootTokens: 4 })
    })

    it('hum-tokens: Vorkal active with 4 Hum tokens and 2 Chronicle points, Maelling with none', () => {
        const campaign = onlyCampaign('hum-tokens')
        const [vorkal, maelling] = campaign.characters
        expect(campaign.activeCharacterId).toBe(vorkal?.id)
        expect(vorkal).toMatchObject({ name: 'Vorkal', humTokens: 4, chroniclePoints: 2 })
        expect(maelling).toMatchObject({ name: 'Maelling', humTokens: 0 })
    })

    it('sheik-stance: Dora active with Sheik on Aggressive, Maelling on Vulnerable', () => {
        const campaign = onlyCampaign('sheik-stance')
        const [dora, maelling] = campaign.characters
        expect(campaign.activeCharacterId).toBe(dora?.id)
        expect(dora).toMatchObject({ name: 'Dora', sheikStance: 'Aggressive' })
        expect(maelling).toMatchObject({ name: 'Maelling', sheikStance: 'Vulnerable' })
    })

    it('warlord-guards: Ulf active with a fallen guard and an exhausted guard, Volgr', () => {
        const campaign = onlyCampaign('warlord-guards')
        const [ulf, volgr] = campaign.characters
        expect(campaign.activeCharacterId).toBe(ulf?.id)
        expect(ulf).toMatchObject({
            name: 'Ulf',
            guards: [
                { health: 0, exhausted: true },
                { health: 3, exhausted: true }
            ]
        })
        expect(volgr?.name).toBe('Volgr')
    })

    it('warlock-hexes: Sigge in a combat with Hexes in both columns, one used, one revealed', () => {
        const campaign = onlyCampaign('warlock-hexes')
        const [sigge, volgr] = campaign.characters
        expect(campaign.activeCharacterId).toBe(sigge?.id)
        expect(campaign.combats).toHaveLength(1)
        expect(sigge?.hexes).toEqual({
            first: [
                { token: 1, used: false },
                { token: 5, used: true },
                { token: 8, used: false }
            ],
            second: [
                { token: 0, used: true },
                { token: 3, used: false },
                { token: 6, used: false },
                { token: 9, used: false }
            ],
            revealed: [2],
            bonusRunes: 1,
            battlecry: false
        })
        expect(volgr?.name).toBe('Volgr')
    })

    it('warlock-hexes-battlecry: the toggle on, the rune Hex used twice, a damage Hex used once', () => {
        const hexes = onlyCampaign('warlock-hexes-battlecry').characters[0]?.hexes
        expect(hexes?.battlecry).toBe(true)
        expect(hexes?.bonusRunes).toBe(2)
        expect(hexes?.second[0]).toEqual({ token: 0, used: true, uses: 2 })
        expect(hexes?.first[1]).toEqual({ token: 5, used: false, uses: 1 })
    })

    it('statuses: Volgr with a full track and active, Lydana with 1 token, Maelling with none', () => {
        const campaign = onlyCampaign('statuses')
        const byName = (name: string) => campaign.characters.find((item) => item.name === name)
        expect(
            campaign.characters.find((item) => item.id === campaign.activeCharacterId)?.name
        ).toBe('Volgr')
        expect(byName('Volgr')?.statuses).toEqual([
            { aspect: 'attack', side: 'positive' },
            { aspect: 'health', side: 'negative' },
            { aspect: 'defense', side: 'positive' }
        ])
        expect(byName('Lydana')?.statuses).toHaveLength(1)
        expect(byName('Maelling')?.statuses).toEqual([])
    })

    it('titles: Lydana with 3 active Titles, one mandatory, 1 inactive and a gained rune', () => {
        const campaign = onlyCampaign('titles')
        const lydana = campaign.characters.find((item) => item.name === 'Lydana')
        expect(lydana?.titles.map((title) => title.active)).toEqual([true, true, true, false])
        expect(lydana?.titles[0]?.mandatory).toBe(true)
        expect(lydana?.bag.inBag.length).toBe(15 + 3 + 1)
    })

    it('items: Volgr (active) plans with 2 items; Briya used her Instant item', () => {
        const campaign = onlyCampaign('items')
        const byName = (name: string) => campaign.characters.find((item) => item.name === name)
        const volgr = byName('Volgr')
        const briya = byName('Briya')
        expect(campaign.activeCharacterId).toBe(volgr?.id)
        expect(volgr?.items.map((item) => itemView(item).name)).toEqual([
            "Warrior's Weapons",
            'Horn of the North'
        ])
        const [combat] = campaign.combats
        expect(combat?.resolution).toBeUndefined()
        expect(combat?.heroes.map((planning) => planning.characterId)).toEqual([
            volgr?.id,
            briya?.id
        ])
        expect(combat?.heroes[1]?.usedItems).toEqual(briya?.items.map((item) => item.id))
        expect(briya?.chroniclePoints).toBe(1)
    })

    it('items-add: Volgr (active), out of a combat, with no item left', () => {
        const campaign = onlyCampaign('items-add')
        const volgr = campaign.characters.find((item) => item.name === 'Volgr')
        expect(campaign.activeCharacterId).toBe(volgr?.id)
        expect(volgr?.items).toEqual([])
        expect(campaign.combats).toEqual([])
    })

    it('combat-enemies: 3 enemies, one hit for 4, one defeated, and an unused Boss kind', () => {
        const campaign = onlyCampaign('combat-enemies')
        expect(campaign.enemyKinds.map((kind) => [kind.name, kind.boss, kind.elite])).toEqual([
            ['Draugr', false, false],
            ['Draugr chief', false, true],
            ['Frost giant', true, false]
        ])
        const [combat] = campaign.combats
        expect(combat?.heroes).toHaveLength(2)
        expect(combat?.enemies?.map((enemy) => [enemy.damage, enemy.defeated])).toEqual([
            [4, false],
            [0, true],
            [0, false]
        ])
        expect(
            campaign.characters.find((item) => item.id === campaign.activeCharacterId)?.name
        ).toBe('Lydana')
    })

    it('combat-enemies-free: every enemy of the combat has fallen', () => {
        const [combat] = onlyCampaign('combat-enemies-free').combats
        expect(combat?.enemies?.map((enemy) => [enemy.damage, enemy.defeated])).toEqual([
            [5, true],
            [0, true],
            [8, true]
        ])
    })

    it('enemies-on-map: Draugr 1 (4 damage) and the Draugr chief stay on the map', () => {
        const campaign = onlyCampaign('enemies-on-map')
        expect(campaign.combats).toEqual([])
        const kind = (id: string) => campaign.enemyKinds.find((item) => item.id === id)?.name
        expect(campaign.enemiesOnMap.map((enemy) => [kind(enemy.kindId), enemy.damage])).toEqual([
            ['Draugr', 4],
            ['Draugr chief', 0]
        ])
    })

    it('combat-attack-prefill: Volgr after resolution, Sacrifice and Crush active, attack +1', () => {
        const campaign = onlyCampaign('combat-attack-prefill')
        const [combat] = campaign.combats
        const [planning] = combat?.heroes ?? []
        const volgr = campaign.characters[0]
        if (!combat || !planning || !volgr) throw new Error('No combat')
        expect(planning.featCards).toEqual(['hero-1', 'class-0', 'hero-0'])
        const hand = planning.featCards.map((card) =>
            featCardView(card, volgr.progress, volgr.template)
        )
        expect(
            attackPrefills(planning, hand, combat.resolution?.[0]?.statuses).cards.map(
                (prefill) => [prefill.name, prefill.total]
            )
        ).toEqual([
            ['Sacrifice', 3],
            ['Crush', 5]
        ])
        expect(combat.enemies?.map((enemy) => [enemy.damage, enemy.defeated])).toEqual([
            [0, false],
            [0, false]
        ])
    })

    it('combat-attack-prefill-hits: Maelling with Quick Shot and Multi-Shot active, attack +1', () => {
        const campaign = onlyCampaign('combat-attack-prefill-hits')
        const [combat] = campaign.combats
        const [planning] = combat?.heroes ?? []
        const maelling = campaign.characters[0]
        if (!combat || !planning || !maelling) throw new Error('No combat')
        const hand = planning.featCards.map((card) =>
            featCardView(card, maelling.progress, maelling.template)
        )
        expect(
            attackPrefills(planning, hand, combat.resolution?.[0]?.statuses).cards.map(
                (prefill) => [prefill.name, prefill.cost, prefill.hits, prefill.total]
            )
        ).toEqual([
            ['Quick Shot', null, 1, 4],
            ['Ultimate Multi-Shot', '2 Chronicle points or 3 Earth runes', 3, 3]
        ])
    })

    it('combat-attack-prefill-tokens: Agnarbork with Weakness Strike and 2 negative tokens', () => {
        const campaign = onlyCampaign('combat-attack-prefill-tokens')
        const [combat] = campaign.combats
        const [planning] = combat?.heroes ?? []
        const agnarbork = campaign.characters[0]
        if (!combat || !planning || !agnarbork) throw new Error('No combat')
        const hand = planning.featCards.map((card) =>
            featCardView(card, agnarbork.progress, agnarbork.template)
        )
        expect(
            attackPrefills(
                planning,
                hand,
                combat.resolution?.[0]?.statuses,
                agnarbork.statuses
            ).cards.map((prefill) => [prefill.name, prefill.bonus?.damage, prefill.total])
        ).toEqual([['Weakness Strike', 2, 6]])
    })

    it('combat-attack-prefill-repeat: Snorri with Bloodlust and Frenzy Strike active, attack +1', () => {
        const campaign = onlyCampaign('combat-attack-prefill-repeat')
        const [combat] = campaign.combats
        const [planning] = combat?.heroes ?? []
        const snorri = campaign.characters[0]
        if (!combat || !planning || !snorri) throw new Error('No combat')
        const hand = planning.featCards.map((card) =>
            featCardView(card, snorri.progress, snorri.template)
        )
        expect(
            attackPrefills(planning, hand, combat.resolution?.[0]?.statuses).cards.map(
                (prefill) => [prefill.name, prefill.repeatCost, prefill.total]
            )
        ).toEqual([
            ['Bloodlust', null, 4],
            ['Frenzy Strike', '1 Chronicle point', 2]
        ])
    })

    it('combat-attack-prefill-rune-bonus: Mell, Gust Strike and Crush active, attack +1', () => {
        const campaign = onlyCampaign('combat-attack-prefill-rune-bonus')
        const [combat] = campaign.combats
        const [planning] = combat?.heroes ?? []
        const mell = campaign.characters[0]
        if (!combat || !planning || !mell) throw new Error('No combat')
        const hand = planning.featCards.map((card) =>
            featCardView(card, mell.progress, mell.template)
        )
        expect(
            attackPrefills(planning, hand, combat.resolution?.[0]?.statuses).cards.map(
                (prefill) => [prefill.name, prefill.bonus?.damage ?? null, prefill.total]
            )
        ).toEqual([
            ['Gust Strike', 2, 5],
            ['Crush', null, 5]
        ])
    })

    it('combat-attack-prefill-rune-bonus-wild: Gust Strike holds a Wind and a Wild rune', () => {
        const campaign = onlyCampaign('combat-attack-prefill-rune-bonus-wild')
        const [combat] = campaign.combats
        const [planning] = combat?.heroes ?? []
        const mell = campaign.characters[0]
        if (!combat || !planning || !mell) throw new Error('No combat')
        const hand = planning.featCards.map((card) =>
            featCardView(card, mell.progress, mell.template)
        )
        const [gust] = attackPrefills(planning, hand, combat.resolution?.[0]?.statuses).cards
        expect(gust?.bonus).toEqual({ kind: 'rune', rune: 'Wind', runes: 1, wild: 1, damage: 2 })
        expect(gust?.total).toBe(5)
    })

    it('combat-enemy-attacks: Draugr 1 attacked Volgr in resolution, the chief still attacks', () => {
        const campaign = onlyCampaign('combat-enemy-attacks')
        const [combat] = campaign.combats
        expect(combat?.resolution).toHaveLength(2)
        expect(combat?.enemies?.map((enemy) => [enemy.defeated, enemy.attacks])).toEqual([
            [false, 1],
            [true, undefined],
            [false, undefined]
        ])
        const byName = (name: string) => campaign.characters.find((item) => item.name === name)
        const volgr = byName('Volgr')
        if (!volgr) throw new Error('No Volgr')
        // Max health 11; attack 3 + 1 against defense 1.
        expect(healthOf(volgr)).toBe(8)
        expect(campaign.attackDeck.revealed).toEqual(['plus1'])
        expect(
            campaign.characters.find((item) => item.id === campaign.activeCharacterId)?.name
        ).toBe('Lydana')
        // The chief's abilities are 80 characters long.
        const chief = campaign.enemyKinds.find((kind) => kind.name === 'Draugr chief')
        expect([chief?.ability1.length, chief?.ability2.length]).toEqual([80, 80])
    })

    it('combat-enemy-card-drawn: the app drew +1 for the Draugr chief, not resolved', () => {
        const campaign = onlyCampaign('combat-enemy-card-drawn')
        expect(campaign.attackDeck).toMatchObject({ mode: 'draw', revealed: ['plus1'] })
        expect(campaign.combats[0]?.enemies?.map((enemy) => enemy.pending)).toEqual([
            undefined,
            undefined,
            'plus1'
        ])
    })

    it('combat-enemy-draw: "Draw in the app" with no card drawn for the Draugr chief', () => {
        const campaign = onlyCampaign('combat-enemy-draw')
        expect(campaign.attackDeck.mode).toBe('draw')
        expect(campaign.combats[0]?.resolution).toBeDefined()
        expect(campaign.combats[0]?.enemies?.[2]?.pending).toBeUndefined()
    })

    it('combat-boss: the Frost giant scales with 3 heroes, 20 damage and 1 attack made', () => {
        const campaign = onlyCampaign('combat-boss')
        expect(campaign.characters).toHaveLength(3)
        expect(campaign.combats[0]?.resolution).toHaveLength(2)
        expect(
            campaign.combats[0]?.enemies?.map((enemy) => [
                enemy.damage,
                enemy.defeated,
                enemy.attacks
            ])
        ).toEqual([
            [20, false, 1],
            [0, false, undefined]
        ])
        expect(campaign.attackDeck.revealed).toEqual(['zero'])
        const volgr = campaign.characters.find((item) => item.name === 'Volgr')
        // Max health 11; attack 5 + 0 against defense 2.
        expect(volgr && healthOf(volgr)).toBe(8)
        expect(
            campaign.characters.find((item) => item.id === campaign.activeCharacterId)?.name
        ).toBe('Lydana')
    })

    it('combat-many-enemies: 6 kinds and 9 enemies in one combat', () => {
        const campaign = onlyCampaign('combat-many-enemies')
        expect(campaign.enemyKinds).toHaveLength(6)
        expect(campaign.combats[0]?.enemies).toHaveLength(9)
    })

    it('combat-hero-defeated: Lydana, active, is at 0 health in resolution', () => {
        const campaign = onlyCampaign('combat-hero-defeated')
        const active = campaign.characters.find((item) => item.id === campaign.activeCharacterId)
        expect(active?.name).toBe('Lydana')
        expect(active && healthOf(active)).toBe(0)
        expect(campaign.combats[0]?.enemies?.map((enemy) => enemy.attacks)).toEqual([
            1,
            undefined,
            1
        ])
    })

    it('statuses-resolution: the status effects of both heroes, applied to the tracks', () => {
        const campaign = onlyCampaign('statuses-resolution')
        const byName = (name: string) => campaign.characters.find((item) => item.name === name)
        const [combat] = campaign.combats
        const effectOf = (name: string) =>
            combat?.resolution?.find((item) => item.characterId === byName(name)?.id)?.statuses
        expect(effectOf('Volgr')).toEqual({ health: -3, chronicle: 0, attack: 0, defense: -1 })
        expect(effectOf('Lydana')).toEqual({ health: 0, chronicle: 2, attack: 1, defense: 0 })
        const volgr = byName('Volgr')
        const lydana = byName('Lydana')
        if (!volgr || !lydana) throw new Error('No hero')
        expect(healthOf(volgr)).toBe(8)
        expect(lydana.chroniclePoints).toBe(2)
        expect(
            campaign.characters.find((item) => item.id === campaign.activeCharacterId)?.name
        ).toBe('Volgr')
    })

    it('health-defeated: the same campaign with Lydana active', () => {
        const campaign = onlyCampaign('health-defeated')
        const active = campaign.characters.find((item) => item.id === campaign.activeCharacterId)
        expect(active?.name).toBe('Lydana')
        expect(active && isDefeated(active)).toBe(true)
    })

    it('combat-four-heroes: 4 heroes in one combat, each in another state', () => {
        const campaign = onlyCampaign('combat-four-heroes')
        const [combat, ...others] = campaign.combats
        expect(others).toEqual([])
        const byName = (name: string) => {
            const hero = campaign.characters.find((item) => item.name === name)
            if (!hero) throw new Error(`No ${name}`)
            return hero
        }
        expect(campaign.characters.map((hero) => hero.name)).toEqual([
            'Lydana',
            'Volgr',
            'Maelling',
            'Kattly'
        ])
        expect(combat?.heroes).toHaveLength(4)
        expect(campaign.activeCharacterId).toBe(byName('Lydana').id)
        const miss = (name: string) => planningOf(campaign, byName(name).id)?.missTrack.length
        expect(miss('Lydana')).toBe(2)
        expect(miss('Volgr')).toBe(3)
        const volgr = planningOf(campaign, byName('Volgr').id)
        expect(volgr && isPlanningOver(volgr)).toBe(true)
        expect(canLevelUp(byName('Volgr').progress)).toBe(true)
        const maelling = byName('Maelling')
        expect([healthOf(maelling), maxHealthOf(maelling)]).toEqual([6, 10])
        expect(byName('Kattly').exhausted).toBe(true)
        expect(campaign.undo.length).toBeGreaterThan(0)
    })

    it('five-heroes: a campaign of 5 heroes, nothing played yet', () => {
        const campaign = onlyCampaign('five-heroes')
        expect(campaign.characters).toHaveLength(5)
        expect(campaign.combats).toEqual([])
    })

    it('share-campaign: 4 heroes after 3 combats won, a combat in planning, the share page', () => {
        const { data, route } = build('share-campaign')
        const campaign = onlyCampaign('share-campaign')
        expect(route).toBe(`/c/${data.campaigns[0]?.id ?? ''}/share`)
        expect(campaign.characters).toHaveLength(4)
        expect(campaign.characters.every((hero) => hero.progress.xp === 3)).toBe(true)
        expect(campaign.combats).toHaveLength(1)
        expect(campaign.journal.sessions).toHaveLength(1)
    })

    it('share-campaign: its link fits a QR code', async () => {
        const campaign = onlyCampaign('share-campaign')
        const link = shareUrl(
            'https://dsebastien.github.io/trudvang-legends-companion/',
            await encodeShare(campaign)
        )
        // QR version 40 at level L holds 2,953 bytes in byte mode.
        expect(link.length).toBeLessThan(2953)
    })
})
