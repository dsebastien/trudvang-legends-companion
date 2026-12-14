import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, createCampaign, customCharacter, newId } from '../domain/campaign'
import { heroChance, heroResult, outcomeChances, partyOutcome } from '../domain/party-test'
import type { AppData, Campaign, CampaignCharacter, HeroTest, OutcomePair } from '../types'
import { reducer, type Action } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { formatOneLink, withoutIds } from '../test/share-links'
import { exportFile, loadAppData, parseAppData, parseImport, saveAppData } from './storage'

const { Dark, Earth, Fire, Water, Wind } = RuneType

const hero = (name: CharacterName): CampaignCharacter => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster`)
    return characterFromTemplate(template)
}

// Lydana: 5 Dark, 3 Water, 2 Earth, 3 Wind, 2 Fire. Volgr: 5 Dark, 1 Water, 3 Earth, 2 Wind, 4 Fire.
const lydanaDraw = [Fire, Fire, Wind, Dark, Dark, Water, Earth]
const volgrDraw = [Fire, Dark, Dark, Dark, Earth, Earth, Wind]
const strength2: HeroTest = { type: 'Strength', difficulty: 2 }

const setup = () => {
    const lydana = hero(CharacterName.Lydana)
    const volgr = hero(CharacterName.Volgr)
    const maelling = hero(CharacterName.Maelling)
    const campaign = createCampaign('Winter', [lydana, volgr, maelling])
    const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    const campaignId = campaign.id
    const start = (
        from: AppData,
        characterIds: string[],
        outcome: OutcomePair = 'any',
        test: HeroTest = strength2,
        testId = newId()
    ) =>
        reducer(from, { type: 'party-test/start', campaignId, testId, characterIds, test, outcome })
    const act = (from: AppData, action: Action) => reducer(from, action)
    const of = (from: AppData) => {
        const current = from.campaigns[0]
        if (!current) throw new Error('No campaign')
        return current
    }
    const character = (from: AppData, id: string) => of(from).characters.find((c) => c.id === id)
    const undo = (from: AppData) => reducer(from, { type: 'campaign/undo', campaignId })
    return { state, campaignId, lydana, volgr, maelling, start, act, of, character, undo }
}

describe('party tests', () => {
    it('starts a party test for the heroes picked, as one undo step', () => {
        const { state, lydana, volgr, start, of, undo } = setup()
        const next = start(state, [lydana.id, volgr.id], 'all', strength2, 'region-1')
        expect(of(next).partyTests).toEqual([
            {
                id: 'region-1',
                number: 1,
                heroes: [lydana.id, volgr.id],
                test: strength2,
                outcome: 'all'
            }
        ])
        // No hero draws at the start: each hero draws in their own test.
        expect(of(next).characters).toEqual(of(state).characters)
        const steps = of(next).undo
        expect(steps.map((step) => step.kind)).toEqual(['party-test-start', 'party-test-start'])
        expect(steps[0]?.group).toBeDefined()
        expect(steps[0]?.group).toBe(steps[1]?.group)
        expect(of(undo(next)).partyTests).toEqual([])
        expect(of(undo(next)).undo).toEqual([])
    })

    it('runs one party test per region, numbered, and a hero in one test at most', () => {
        const { state, lydana, volgr, maelling, start, of } = setup()
        const first = start(state, [lydana.id])
        // Lydana is in a test already: a test with her does not start at all.
        expect(start(first, [lydana.id, volgr.id])).toBe(first)
        const second = start(first, [volgr.id, maelling.id])
        expect(of(second).partyTests.map((test) => [test.number, test.heroes])).toEqual([
            [1, [lydana.id]],
            [2, [volgr.id, maelling.id]]
        ])
    })

    it('refuses an invalid test, an unknown pair, and a single hero test of 2 heroes', () => {
        const { state, lydana, volgr, start } = setup()
        expect(start(state, [lydana.id], 'any', { type: 'Strength', difficulty: 8 })).toBe(state)
        expect(start(state, [lydana.id], 'mandatory' as OutcomePair)).toBe(state)
        expect(start(state, [lydana.id, volgr.id], 'single')).toBe(state)
        expect(start(state, [], 'any')).toBe(state)
        // An unknown hero, or a hero twice: the whole start is refused.
        expect(start(state, [lydana.id, 'nobody'])).toBe(state)
        expect(start(state, [lydana.id, lydana.id], 'single')).toBe(state)
    })

    it('refuses a test with a hero in a combat, and starts no combat for a hero in a test', () => {
        const { state, campaignId, lydana, volgr, start, act, of } = setup()
        const inCombat = act(state, {
            type: 'combat/start',
            campaignId,
            combatId: newId(),
            characterId: volgr.id
        })
        expect(start(inCombat, [lydana.id, volgr.id])).toBe(inCombat)
        const next = start(inCombat, [lydana.id])
        expect(of(next).partyTests[0]?.heroes).toEqual([lydana.id])
        const combat = { type: 'combat/start', campaignId, combatId: newId() } as const
        expect(act(next, { ...combat, characterId: lydana.id })).toBe(next)
    })

    it('draws each hero with the type and difficulty of the party test', () => {
        const { state, campaignId, lydana, start, act, character } = setup()
        const next = start(state, [lydana.id])
        // The draw asks for another test: the party test wins.
        const drawn = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: lydana.id,
            test: { type: 'Charisma', difficulty: 5 },
            runes: lydanaDraw
        })
        expect(character(drawn, lydana.id)?.test).toEqual(strength2)
        expect(character(drawn, lydana.id)?.bag.drawn).toEqual(lydanaDraw)
    })

    it('exhausts and draws again in a party test, and undoes one draw of one hero', () => {
        const { state, campaignId, lydana, volgr, start, act, of, character, undo } = setup()
        const ids = { campaignId, characterId: lydana.id }
        const started = start(state, [lydana.id, volgr.id], 'any')
        /** The chance that at least 1 hero succeeds, from the heroes as they are in `from`. */
        const anyChance = (from: AppData) =>
            outcomeChances(
                'any',
                [lydana.id, volgr.id].map((id) => {
                    const hero = character(from, id)
                    if (!hero) throw new Error('No hero')
                    return heroChance(hero, strength2)
                })
            )?.success
        // Before any draw: Lydana 1287 / 6435 = 0.2, Volgr 4257 / 6435; at least 1 succeeds:
        // 1 - 0.8 x 2178 / 6435 = 0.7292.
        expect(anyChance(started)).toBeCloseTo(1 - 0.8 * (2178 / 6435), 4)
        // Lydana draws 2 Fire: 2 successes, Strength 2 succeeds, so at least 1 hero succeeds.
        const drawn = act(started, {
            type: 'test/draw',
            ...ids,
            test: strength2,
            runes: lydanaDraw
        })
        expect(anyChance(drawn)).toBe(1)
        // Exhaust and draw again: 5 Dark, Wind and Water, 0 successes. Only Volgr can succeed now.
        const again = act(drawn, {
            type: 'test/redraw',
            ...ids,
            runes: [Dark, Dark, Dark, Dark, Dark, Wind, Water]
        })
        expect(character(again, lydana.id)?.exhausted).toBe(true)
        expect(character(again, lydana.id)?.bag.inBag).toHaveLength(8)
        expect(anyChance(again)).toBeCloseTo(4257 / 6435, 4)
        expect(of(again).partyTests).toEqual(of(started).partyTests)
        // Undo takes back the redraw only, then the draw only: the party test stays.
        expect(of(undo(again)).characters).toEqual(of(drawn).characters)
        const undone = undo(undo(again))
        expect(character(undone, lydana.id)?.test).toBeNull()
        expect(character(undone, lydana.id)?.bag).toEqual(lydana.bag)
        expect(of(undone).partyTests).toEqual(of(started).partyTests)
        expect(anyChance(undone)).toBeCloseTo(1 - 0.8 * (2178 / 6435), 4)
    })

    it('draws 0 runes from an empty bag: the hero fails and the outcome comes', () => {
        const { state, campaignId, lydana, start, act, of, character } = setup()
        const ulf = customCharacter('Ulf')
        let next = act(state, { type: 'character/add', campaignId, character: ulf })
        next = start(next, [lydana.id, ulf.id], 'all')
        next = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: lydana.id,
            test: strength2,
            runes: lydanaDraw
        })
        next = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: ulf.id,
            test: strength2,
            runes: []
        })
        const hero = character(next, ulf.id)
        if (!hero) throw new Error('No Ulf')
        expect(hero.test).toEqual(strength2)
        expect(heroResult(hero, strength2)).toBe(false)
        const results = [lydana.id, ulf.id].map((id) => {
            const item = character(next, id)
            return item ? heroResult(item, strength2) : null
        })
        expect(partyOutcome('all', results)).toBe('failure')
        expect(of(next).partyTests).toHaveLength(1)
    })

    it('draws 0 runes from an empty bag in a test of one hero too', () => {
        const { state, campaignId, act, character } = setup()
        const ulf = customCharacter('Ulf')
        let next = act(state, { type: 'character/add', campaignId, character: ulf })
        next = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: ulf.id,
            test: strength2,
            runes: []
        })
        const hero = character(next, ulf.id)
        expect(hero?.test).toEqual(strength2)
        expect(hero && heroResult(hero, strength2)).toBe(false)
    })

    it('locks the hero of a party test who has not drawn yet out of a free draw', () => {
        const { state, campaignId, lydana, start, act } = setup()
        const next = start(state, [lydana.id])
        const free = { type: 'free/draw', campaignId, characterId: lydana.id, runes: [Dark] }
        expect(act(next, free as Action)).toBe(next)
    })

    it('ends no hero test alone: the end of the party test does', () => {
        const { state, campaignId, lydana, start, act } = setup()
        const ids = { campaignId, characterId: lydana.id }
        const drawn = act(start(state, [lydana.id]), {
            type: 'test/draw',
            ...ids,
            test: strength2,
            runes: lydanaDraw
        })
        expect(act(drawn, { type: 'test/end', ...ids })).toBe(drawn)
    })

    it('ends the party test: every rune goes back, as one undo step', () => {
        const { state, campaignId, lydana, volgr, start, act, of, character, undo } = setup()
        const testId = newId()
        let next = start(state, [lydana.id, volgr.id], 'any', strength2, testId)
        next = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: lydana.id,
            test: strength2,
            runes: lydanaDraw
        })
        next = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: volgr.id,
            test: strength2,
            runes: volgrDraw
        })
        const ended = act(next, { type: 'party-test/end', campaignId, testId })
        expect(of(ended).partyTests).toEqual([])
        for (const id of [lydana.id, volgr.id]) {
            expect(character(ended, id)?.test).toBeNull()
            expect(character(ended, id)?.bag.drawn).toEqual([])
            expect(character(ended, id)?.bag.inBag).toHaveLength(15)
            expect(character(ended, id)?.log[0]?.kind).toBe('reset')
        }
        const steps = of(ended).undo.slice(-2)
        expect(steps.map((step) => step.kind)).toEqual(['party-test-end', 'party-test-end'])
        expect(steps[0]?.group).toBe(steps[1]?.group)
        // One undo brings back the party test and every draw.
        const undone = undo(ended)
        expect(of(undone).partyTests).toEqual(of(next).partyTests)
        expect(of(undone).characters).toEqual(of(next).characters)
    })

    it('ends a party test where no hero has drawn yet, and refuses an unknown test', () => {
        const { state, campaignId, lydana, start, act, of } = setup()
        const testId = newId()
        const next = start(state, [lydana.id], 'single', strength2, testId)
        const ended = act(next, { type: 'party-test/end', campaignId, testId })
        expect(of(ended).partyTests).toEqual([])
        expect(of(ended).characters).toEqual(of(state).characters)
        expect(act(next, { type: 'party-test/end', campaignId, testId: 'nope' })).toBe(next)
    })

    it('drops a removed hero from the party test, and an empty party test goes', () => {
        const { state, campaignId, lydana, volgr, maelling, start, act, of } = setup()
        let next = start(state, [lydana.id, volgr.id])
        next = start(next, [maelling.id])
        next = act(next, { type: 'character/remove', campaignId, characterId: volgr.id })
        next = act(next, { type: 'character/remove', campaignId, characterId: maelling.id })
        expect(of(next).partyTests.map((test) => test.heroes)).toEqual([[lydana.id]])
    })

    it('ends every party test at the end of the adventure, in the same undo step', () => {
        const { state, campaignId, lydana, start, act, of, undo } = setup()
        let next = start(state, [lydana.id])
        next = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: lydana.id,
            test: strength2,
            runes: lydanaDraw
        })
        const ended = act(next, { type: 'campaign/end-adventure', campaignId })
        expect(of(ended).partyTests).toEqual([])
        expect(of(undo(ended)).partyTests).toEqual(of(next).partyTests)
    })
})

describe('saving party tests', () => {
    /** Lydana and Volgr in a party test, Lydana has drawn. */
    const played = () => {
        const { state, campaignId, lydana, volgr, maelling, start, act, of } = setup()
        let next = start(state, [lydana.id, volgr.id], 'all', strength2, 'region-1')
        next = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: lydana.id,
            test: strength2,
            runes: lydanaDraw
        })
        return { data: next, campaign: of(next), lydana, volgr, maelling }
    }

    /** The campaign as JSON, changed by `edit`, read back. */
    const reload = (campaign: object, edit: (json: { partyTests?: unknown }) => void) => {
        const json = JSON.parse(JSON.stringify(campaign)) as { partyTests?: unknown }
        edit(json)
        const [loaded] = parseAppData({ campaigns: [json] }).campaigns
        if (!loaded) throw new Error('No campaign')
        return loaded
    }

    it('keeps a party test through a save and a load, with its undo steps', () => {
        localStorage.clear()
        const { data } = played()
        saveAppData(data)
        expect(loadAppData()).toEqual(data)
        localStorage.clear()
    })

    it('keeps a party test through an export file and a share link', async () => {
        const { campaign } = played()
        const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
        expect(imported?.partyTests).toEqual(campaign.partyTests)
        const shared = parseShared(await decodeShare(await encodeShare(campaign)), [])
        // A share link gives fresh ids (ADR 0003).
        expect(withoutIds(shared).partyTests).toEqual(withoutIds(campaign).partyTests)
        expect(shared.partyTests).toHaveLength(campaign.partyTests.length)
    })

    it('keeps the bag of a hero with an empty bag in a party test through every way out', async () => {
        const { state, campaignId, lydana, start, act, of } = setup()
        const ulf = customCharacter('Ulf')
        let next = act(state, { type: 'character/add', campaignId, character: ulf })
        next = start(next, [lydana.id, ulf.id], 'all')
        next = act(next, {
            type: 'test/draw',
            campaignId,
            characterId: ulf.id,
            test: strength2,
            runes: []
        })
        const campaign = of(next)
        const bagOf = (item: Campaign) => item.characters.find((c) => c.name === 'Ulf')?.bag
        const bag = bagOf(campaign)
        expect(bag?.drawn).toEqual([])
        const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
        expect(imported && bagOf(imported)).toEqual(bag)
        const [loaded] = parseAppData(JSON.parse(JSON.stringify(next))).campaigns
        expect(loaded && bagOf(loaded)).toEqual(bag)
        const shared = parseShared(await decodeShare(await encodeShare(campaign)), [])
        expect(bagOf(shared)).toEqual(bag)
        const old = parseShared(await decodeShare(await formatOneLink(campaign)), [])
        expect(bagOf(old)).toEqual(bag)
    })

    it('reads a save, a file or a link from before party tests with no party test', () => {
        const { campaign } = played()
        const loaded = reload(campaign, (json) => {
            delete json.partyTests
        })
        expect(loaded.partyTests).toEqual([])
        // The test of a hero loads as before.
        expect(loaded.characters[0]?.test).toEqual(strength2)
        expect(loaded.characters[0]?.bag.drawn).toEqual(lydanaDraw)
    })

    it('drops a party test that is not valid, and a hero that cannot be in it', () => {
        const { campaign, lydana, volgr, maelling } = played()
        const test = { id: 'region-2', number: 2, test: strength2, outcome: 'any' }
        const loaded = reload(campaign, (json) => {
            json.partyTests = [
                ...(json.partyTests as unknown[]),
                // Unknown hero and Volgr, already in test 1: only Maelling stays.
                { ...test, heroes: ['nobody', volgr.id, maelling.id] },
                { ...test, id: 'bad-type', heroes: [maelling.id], test: { type: 'Luck' } },
                { ...test, id: 'bad-pair', heroes: [maelling.id], outcome: 'mandatory' },
                { ...test, id: 'no-hero', heroes: [lydana.id] },
                'not a test'
            ]
        })
        expect(loaded.partyTests.map((item) => [item.id, item.heroes])).toEqual([
            ['region-1', [lydana.id, volgr.id]],
            ['region-2', [maelling.id]]
        ])
    })

    it('drops a single hero test with 2 heroes, and numbers a test with no number', () => {
        const { campaign, maelling } = played()
        const loaded = reload(campaign, (json) => {
            const [first] = json.partyTests as Record<string, unknown>[]
            json.partyTests = [
                { ...first, number: 'one' },
                {
                    id: 'single',
                    number: 3,
                    heroes: [maelling.id, 'x'],
                    test: strength2,
                    outcome: 'single'
                }
            ]
        })
        expect(loaded.partyTests.map((item) => [item.number, item.heroes.length])).toEqual([
            [1, 2],
            [3, 1]
        ])
        const two = reload(campaign, (json) => {
            json.partyTests = [
                {
                    id: 'single',
                    number: 1,
                    heroes: [maelling.id, campaign.characters[0]?.id],
                    test: strength2,
                    outcome: 'single'
                }
            ]
        })
        expect(two.partyTests).toEqual([])
        // The number of an earlier test: the lowest number that no test keeps.
        const twice = reload(campaign, (json) => {
            const [first] = json.partyTests as Record<string, unknown>[]
            json.partyTests = [
                { ...first, number: 1 },
                { id: 'b', number: 1, heroes: [maelling.id], test: strength2, outcome: 'any' }
            ]
        })
        expect(twice.partyTests.map((item) => [item.id, item.number])).toEqual([
            ['region-1', 1],
            ['b', 2]
        ])
    })

    it('drops the own test of a hero that does not agree with the party test', () => {
        const { campaign, lydana } = played()
        const loaded = reload(campaign, (json) => {
            const tests = json.partyTests as { test: HeroTest }[]
            for (const test of tests) test.test = { type: 'Strength', difficulty: 4 }
        })
        // Lydana stays in the party test, has not drawn, and her runes are back in the bag.
        expect(loaded.partyTests[0]?.heroes).toContain(lydana.id)
        const hero = loaded.characters.find((item) => item.id === lydana.id)
        expect(hero?.test).toBeNull()
        expect(hero?.bag.drawn).toEqual([])
        expect(hero?.bag.inBag).toHaveLength(15)
        // A test that agrees stays as it is.
        const kept = reload(campaign, () => undefined)
        expect(kept.characters.find((item) => item.id === lydana.id)?.test).toEqual(strength2)
    })

    it('keeps a hero in a combat out of a party test', () => {
        const { data, campaign, maelling } = played()
        const inCombat = reducer(data, {
            type: 'combat/start',
            campaignId: campaign.id,
            combatId: newId(),
            characterId: maelling.id
        })
        const [fighting] = inCombat.campaigns
        if (!fighting) throw new Error('No campaign')
        const loaded = reload(fighting, (json) => {
            json.partyTests = [
                {
                    id: 'region-2',
                    number: 2,
                    heroes: [maelling.id],
                    test: strength2,
                    outcome: 'each'
                }
            ]
        })
        expect(loaded.partyTests).toEqual([])
        expect(loaded.combats).toHaveLength(1)
    })
})
