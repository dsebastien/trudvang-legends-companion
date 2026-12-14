import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, createCampaign, emptyRunes, newId } from '../domain/campaign'
import { needsSetup, runeTotal } from '../domain/hero-setup'
import type { AppData, CampaignCharacter, Rune } from '../types'
import { reducer } from './reducer'
import { parseAppData } from './storage'

const runesOf = (values: Partial<Record<RuneType, number>>): Rune[] =>
    emptyRunes().map((rune) => ({ ...rune, count: values[rune.type] ?? 0 }))

const THIRTEEN = runesOf({ Dark: 5, Fire: 3, Water: 2, Earth: 2, Wind: 1 })

/** A new Sigge: no starting runes and no max health. */
const setup = () => {
    const template = charMap.get(CharacterName.Sigge)
    if (!template) throw new Error('Sigge is not in the roster')
    const sigge = characterFromTemplate(template)
    const campaign = createCampaign('Winter', [sigge])
    const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    return { state, ids: { campaignId: campaign.id, characterId: sigge.id } }
}

const heroOf = (state: AppData): CampaignCharacter => {
    const hero = state.campaigns[0]?.characters[0]
    if (!hero) throw new Error('No hero')
    return hero
}

describe('hero setup in the reducer', () => {
    it('sets the starting runes and the max health in one undo step', () => {
        const { state, ids } = setup()
        const next = reducer(state, {
            type: 'character/setup',
            ...ids,
            runes: THIRTEEN,
            maxHealth: 9
        })
        expect(runeTotal(heroOf(next).runes)).toBe(13)
        expect(runeTotal(heroOf(next).gained)).toBe(0)
        expect(heroOf(next).bag.inBag).toHaveLength(13)
        expect(heroOf(next).maxHealth).toBe(9)
        expect(needsSetup(heroOf(next))).toBe(false)
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['hero-setup'])

        const undone = reducer(next, { type: 'campaign/undo', campaignId: ids.campaignId })
        expect(runeTotal(heroOf(undone).runes)).toBe(0)
        expect(heroOf(undone).bag.inBag).toHaveLength(0)
        expect(heroOf(undone).maxHealth).toBeNull()
        expect(needsSetup(heroOf(undone))).toBe(true)
    })

    it('keeps the starting runes at the end of the adventure', () => {
        const { state, ids } = setup()
        let next = reducer(state, {
            type: 'character/setup',
            ...ids,
            runes: THIRTEEN,
            maxHealth: 9
        })
        next = reducer(next, { type: 'character/rune', ...ids, rune: RuneType.Wild, delta: 1 })
        next = reducer(next, {
            type: 'free/draw',
            ...ids,
            runes: [RuneType.Fire, RuneType.Dark]
        })
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: ids.campaignId })
        expect(heroOf(next).runes).toEqual(THIRTEEN)
        expect(heroOf(next).bag.inBag).toHaveLength(13)
        expect(heroOf(next).bag.drawn).toEqual([])
        expect(heroOf(next).maxHealth).toBe(9)
    })

    it('refuses a setup in a combat, a test, or with values out of range', () => {
        const { state, ids } = setup()
        expect(
            reducer(state, { type: 'character/setup', ...ids, runes: emptyRunes(), maxHealth: 9 })
        ).toBe(state)
        expect(
            reducer(state, { type: 'character/setup', ...ids, runes: THIRTEEN, maxHealth: 0 })
        ).toBe(state)
        const withMax = reducer(state, { type: 'character/max-health', ...ids, maxHealth: 9 })
        const inCombat = reducer(withMax, { type: 'combat/start', combatId: newId(), ...ids })
        expect(
            reducer(inCombat, { type: 'character/setup', ...ids, runes: THIRTEEN, maxHealth: 9 })
        ).toBe(inCombat)
    })

    it('loads a save with a hero setup undo step', () => {
        const { state, ids } = setup()
        const next = reducer(state, {
            type: 'character/setup',
            ...ids,
            runes: THIRTEEN,
            maxHealth: 9
        })
        const loaded = parseAppData(JSON.parse(JSON.stringify(next)))
        expect(loaded.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['hero-setup'])
    })
})
