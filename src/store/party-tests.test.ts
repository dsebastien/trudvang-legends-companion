import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, createCampaign, newId } from '../domain/campaign'
import type { AppData, CampaignCharacter, HeroTest, OutcomePair } from '../types'
import { reducer, type Action } from './reducer'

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
        // Lydana is in a test already: she stays out of the second one.
        const second = start(first, [lydana.id, volgr.id])
        expect(of(second).partyTests.map((test) => [test.number, test.heroes])).toEqual([
            [1, [lydana.id]],
            [2, [volgr.id]]
        ])
        // Every hero is in a test: nothing starts.
        const third = start(second, [maelling.id])
        expect(start(third, [lydana.id, volgr.id, maelling.id])).toBe(third)
    })

    it('refuses an invalid test, an unknown pair, and a single hero test of 2 heroes', () => {
        const { state, lydana, volgr, start } = setup()
        expect(start(state, [lydana.id], 'any', { type: 'Strength', difficulty: 8 })).toBe(state)
        expect(start(state, [lydana.id], 'mandatory' as OutcomePair)).toBe(state)
        expect(start(state, [lydana.id, volgr.id], 'single')).toBe(state)
        expect(start(state, [], 'any')).toBe(state)
    })

    it('keeps a hero in a combat out, and starts no combat for a hero in a party test', () => {
        const { state, campaignId, lydana, volgr, start, act, of } = setup()
        const inCombat = act(state, {
            type: 'combat/start',
            campaignId,
            combatId: newId(),
            characterId: volgr.id
        })
        const next = start(inCombat, [lydana.id, volgr.id])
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
