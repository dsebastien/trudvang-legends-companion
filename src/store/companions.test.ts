import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign } from '../domain/campaign'
import type { AppData, Campaign } from '../types'
import { reducer } from './reducer'
import { exportFile, loadAppData, parseImport, saveAppData, STORAGE_KEY } from './storage'

const must = <T>(value: T | undefined): T => {
    if (value === undefined) throw new Error('Missing value')
    return value
}

const setup = () => {
    const [first, second] = DEFAULT_CHARACTERS
    if (!first || !second) throw new Error('The roster is empty')
    const one = characterFromTemplate(first)
    const two = characterFromTemplate(second)
    const campaign = createCampaign('Winter', [one, two])
    const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    return {
        state,
        campaignId: campaign.id,
        one: { campaignId: campaign.id, characterId: one.id },
        two: { campaignId: campaign.id, characterId: two.id }
    }
}

const heroAt = (state: AppData, index: number) => must(must(state.campaigns[0]).characters[index])

type Ids = ReturnType<typeof setup>['one']

const addNamed = (state: AppData, ids: Ids, name: string) =>
    reducer(state, { type: 'companion/add', ...ids, name })

const markCompanion = (state: AppData, ids: Ids, companionId: string, used: boolean) =>
    reducer(state, { type: 'companion/set-used', ...ids, companionId, used })

describe('Companions in the store', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('starts a hero with none', () => {
        expect(heroAt(setup().state, 0).companions).toEqual([])
    })

    it('adds, renames, uses, readies and removes, one undo step each', () => {
        const { state: start, one, campaignId } = setup()
        let state = addNamed(start, one, ' Ox ')
        const ox = must(heroAt(state, 0).companions[0])
        expect(ox).toMatchObject({ name: 'Ox', used: false })
        state = reducer(state, {
            type: 'companion/rename',
            ...one,
            companionId: ox.id,
            name: 'Bull'
        })
        expect(heroAt(state, 0).companions[0]?.name).toBe('Bull')
        state = markCompanion(state, one, ox.id, true)
        expect(heroAt(state, 0).companions[0]?.used).toBe(true)
        state = markCompanion(state, one, ox.id, false)
        state = markCompanion(state, one, ox.id, true)
        expect(must(state.campaigns[0]).undo.map((entry) => entry.kind)).toEqual([
            'companion-add',
            'companion-rename',
            'companion-use',
            'companion-ready',
            'companion-use'
        ])
        state = reducer(state, { type: 'companion/remove', ...one, companionId: ox.id })
        expect(heroAt(state, 0).companions).toEqual([])
        // Each step undoes one change.
        state = reducer(state, { type: 'campaign/undo', campaignId })
        expect(heroAt(state, 0).companions[0]).toMatchObject({ name: 'Bull', used: true })
        state = reducer(state, { type: 'campaign/undo', campaignId })
        expect(heroAt(state, 0).companions[0]?.used).toBe(false)
    })

    it('does nothing, and adds no undo step, for an empty name or a repeated state', () => {
        const { state: start, one } = setup()
        expect(addNamed(start, one, '  ')).toBe(start)
        const state = addNamed(start, one, 'Ox')
        const id = must(heroAt(state, 0).companions[0]).id
        expect(markCompanion(state, one, id, false)).toBe(state)
    })

    it('readies every Companion of every hero at the end of an adventure, in one undo step', () => {
        const { state: start, one, two, campaignId } = setup()
        let state = addNamed(addNamed(start, one, 'Ox'), two, 'Wulterfish')
        for (const [index, ids] of [one, two].entries()) {
            const id = must(heroAt(state, index).companions[0]).id
            state = markCompanion(state, ids, id, true)
        }
        const before = must(state.campaigns[0]).undo.length
        state = reducer(state, { type: 'campaign/end-adventure', campaignId })
        for (const index of [0, 1]) expect(heroAt(state, index).companions[0]?.used).toBe(false)
        expect(must(state.campaigns[0]).undo.length).toBe(before + 2)
        state = reducer(state, { type: 'campaign/undo', campaignId })
        for (const index of [0, 1]) expect(heroAt(state, index).companions[0]?.used).toBe(true)
    })

    describe('saves and exports', () => {
        const played = (): Campaign => {
            const { state, one } = setup()
            const added = addNamed(addNamed(state, one, 'Ox'), one, 'Wulterfish')
            const ox = must(heroAt(added, 0).companions[0])
            return must(markCompanion(added, one, ox.id, true).campaigns[0])
        }

        it('round-trips through a reload and an export', () => {
            const campaign = played()
            expect(campaign.characters[0]?.companions).toHaveLength(2)
            saveAppData({ campaigns: [campaign] })
            expect(loadAppData().campaigns[0]).toEqual(campaign)
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.characters[0]?.companions).toEqual(campaign.characters[0]?.companions)
            // The undo steps keep the list before each change.
            expect(
                loadAppData().campaigns[0]?.undo.map((entry) => entry.companions?.length)
            ).toEqual([0, 1, 2])
        })

        it('loads an old save and an old export file with an empty list', () => {
            const campaign = played()
            const old = {
                ...campaign,
                characters: campaign.characters.map(({ companions: _c, ...hero }) => hero),
                undo: campaign.undo.map(({ companions: _c, ...entry }) => entry)
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            for (const hero of loaded?.characters ?? []) expect(hero.companions).toEqual([])
            for (const entry of loaded?.undo ?? []) expect(entry.companions).toBeUndefined()
            const [imported] = parseImport(
                JSON.stringify({ ...exportFile([campaign]), campaigns: [old] }),
                []
            )
            expect(imported?.characters.every((hero) => hero.companions.length === 0)).toBe(true)
        })

        it('drops a bad item, cuts the name and the count, and repairs a repeated id', () => {
            const campaign = played()
            const many = Array.from({ length: 40 }, (_, i) => ({
                id: 'same',
                name: `C${i}`,
                used: 1
            }))
            const odd = {
                ...campaign,
                characters: campaign.characters.map((hero) => ({
                    ...hero,
                    companions: [
                        5,
                        { id: 'x', name: '   ', used: true },
                        { id: 'i'.repeat(500), name: 'z'.repeat(200), used: true },
                        ...many
                    ]
                }))
            }
            const [loaded] = parseImport(
                JSON.stringify({ ...exportFile([campaign]), campaigns: [odd] }),
                []
            )
            const list = must(loaded?.characters[0]).companions
            expect(list).toHaveLength(20)
            expect(list[0]?.name).toHaveLength(80)
            expect(list[0]?.id).toHaveLength(80)
            expect(list[0]?.used).toBe(true)
            expect(list[1]?.used).toBe(false)
            expect(new Set(list.map((item) => item.id)).size).toBe(20)
        })
    })
})
