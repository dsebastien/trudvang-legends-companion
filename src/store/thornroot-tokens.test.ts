import { beforeEach, describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, createCampaign } from '../domain/campaign'
import { formatOneLink } from '../test/share-links'
import type { AppData, Campaign } from '../types'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { exportFile, loadAppData, parseImport, saveAppData, STORAGE_KEY } from './storage'

const party = (): { state: AppData; campaign: Campaign; ids: string[] } => {
    const names = [CharacterName.Yrvvi, CharacterName.Maelling, CharacterName.Njord]
    const campaign = createCampaign(
        'Thorn',
        names.map((name) => {
            const template = charMap.get(name)
            if (!template) throw new Error('Not in the roster')
            return characterFromTemplate(template)
        })
    )
    const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    return { state, campaign, ids: campaign.characters.map((hero) => hero.id) }
}

const tap = (state: AppData, campaign: Campaign, characterId: string, delta: 1 | -1): AppData =>
    reducer(state, {
        type: 'character/thornroot-tokens',
        campaignId: campaign.id,
        characterId,
        delta
    })

const held = (state: AppData) => state.campaigns[0]?.characters.map((h) => h.thornrootTokens)

describe('reducer Thornroot tokens', () => {
    it('starts at 0 with the Thorn Beast not in play', () => {
        const { campaign } = party()
        expect(campaign.thornBeast).toBe(false)
        expect(campaign.characters.map((hero) => hero.thornrootTokens)).toEqual([0, 0, 0])
    })

    it('makes one undo step of the taps in a row, and stops at 0', () => {
        const { state, campaign, ids } = party()
        const first = ids[0] ?? ''
        expect(tap(state, campaign, first, -1)).toBe(state)
        let next = state
        for (let n = 0; n < 3; n++) next = tap(next, campaign, first, 1)
        next = tap(next, campaign, first, -1)
        expect(held(next)).toEqual([2, 0, 0])
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['thornroot-tokens'])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(held(next)).toEqual([0, 0, 0])
        expect(next.campaigns[0]?.undo).toEqual([])
    })

    it('stops a gain when the party holds 12 in all, and lets a spend free one', () => {
        const { state, campaign, ids } = party()
        let next = state
        for (let n = 0; n < 7; n++) next = tap(next, campaign, ids[0] ?? '', 1)
        for (let n = 0; n < 5; n++) next = tap(next, campaign, ids[1] ?? '', 1)
        expect(held(next)).toEqual([7, 5, 0])
        // The third hero has none and the box is empty: the plus does nothing.
        expect(tap(next, campaign, ids[2] ?? '', 1)).toBe(next)
        expect(tap(next, campaign, ids[0] ?? '', 1)).toBe(next)
        next = tap(next, campaign, ids[0] ?? '', -1)
        next = tap(next, campaign, ids[2] ?? '', 1)
        expect(held(next)).toEqual([6, 5, 1])
    })

    it('puts every count to 0 at the end of an adventure, in its undo step', () => {
        const { state, campaign, ids } = party()
        let next = tap(tap(state, campaign, ids[0] ?? '', 1), campaign, ids[1] ?? '', 1)
        const played = next
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(held(next)).toEqual([0, 0, 0])
        expect(next.campaigns[0]?.undo.at(-1)?.kind).toBe('end-adventure')
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(held(next)).toEqual(held(played))
    })

    it('sets the Thorn Beast in play without an undo step, and keeps the counts when it goes off', () => {
        const { state, campaign, ids } = party()
        const id = campaign.id
        let next = tap(state, campaign, ids[0] ?? '', 1)
        const steps = next.campaigns[0]?.undo.length
        next = reducer(next, { type: 'campaign/thorn-beast', campaignId: id, inPlay: true })
        expect(next.campaigns[0]?.thornBeast).toBe(true)
        expect(reducer(next, { type: 'campaign/thorn-beast', campaignId: id, inPlay: true })).toBe(
            next
        )
        next = reducer(next, { type: 'campaign/thorn-beast', campaignId: id, inPlay: false })
        expect(next.campaigns[0]?.thornBeast).toBe(false)
        expect(next.campaigns[0]?.undo).toHaveLength(steps ?? -1)
        expect(held(next)).toEqual([1, 0, 0])
    })
})

describe('storage Thornroot tokens', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    const played = (): Campaign => {
        const { state, campaign, ids } = party()
        let next = reducer(state, {
            type: 'campaign/thorn-beast',
            campaignId: campaign.id,
            inPlay: true
        })
        for (let n = 0; n < 3; n++) next = tap(next, campaign, ids[1] ?? '', 1)
        const [result] = next.campaigns
        if (!result) throw new Error('No campaign')
        return result
    }

    /** A campaign of the app before the Thorn Beast: no field on the campaign, heroes and steps. */
    const before = (campaign: Campaign) => {
        const { thornBeast: _beast, ...rest } = campaign
        return {
            ...rest,
            characters: campaign.characters.map(({ thornrootTokens: _tokens, ...hero }) => hero),
            undo: campaign.undo.map(({ thornrootTokens: _tokens, ...entry }) => entry)
        }
    }

    it('keeps the counts, the setting and the undo step through a reload and an export', () => {
        const campaign = played()
        saveAppData({ campaigns: [campaign] })
        const [loaded] = loadAppData().campaigns
        expect(loaded).toEqual(campaign)
        expect(loaded?.thornBeast).toBe(true)
        expect(loaded?.undo.map((entry) => [entry.kind, entry.thornrootTokens])).toEqual([
            ['thornroot-tokens', 0]
        ])
        const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
        expect(imported?.characters).toEqual(campaign.characters)
        expect(imported?.thornBeast).toBe(true)
    })

    it('loads an old save and an old export file with 0 tokens and the Thorn Beast off', () => {
        const old = before(played())
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
        const [loaded] = loadAppData().campaigns
        expect(loaded?.thornBeast).toBe(false)
        for (const hero of loaded?.characters ?? []) expect(hero.thornrootTokens).toBe(0)
        for (const entry of loaded?.undo ?? []) expect(entry.thornrootTokens).toBeUndefined()
        const [imported] = parseImport(
            JSON.stringify({ ...exportFile([played()]), campaigns: [old] }),
            []
        )
        expect(imported?.thornBeast).toBe(false)
        expect(imported?.characters.map((hero) => hero.thornrootTokens)).toEqual([0, 0, 0])
    })

    it('undoes a step saved before Thornroot tokens and keeps the tokens the hero has now', () => {
        const campaign = played()
        const old = { ...before(campaign), characters: campaign.characters }
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
        const [loaded] = loadAppData().campaigns
        if (!loaded) throw new Error('No campaign')
        const state = reducer(
            { campaigns: [loaded] },
            { type: 'campaign/undo', campaignId: loaded.id }
        )
        expect(state.campaigns[0]?.characters[1]?.thornrootTokens).toBe(3)
    })

    it('repairs bad values: a range of 0 to 12, whole numbers, and a party cut back to 12', () => {
        const campaign = played()
        const odd = (counts: unknown[], thornBeast: unknown = true) =>
            parseImport(
                JSON.stringify({
                    ...campaign,
                    thornBeast,
                    characters: campaign.characters.map((hero, index) => ({
                        ...hero,
                        thornrootTokens: counts[index]
                    }))
                }),
                []
            )[0]
        const counts = (value: ReturnType<typeof odd>) =>
            value?.characters.map((hero) => hero.thornrootTokens)
        expect(counts(odd([99, -4, 'x']))).toEqual([12, 0, 0])
        expect(counts(odd([1.5, null, undefined]))).toEqual([0, 0, 0])
        expect(counts(odd([8, 8, 8]))).toEqual([8, 4, 0])
        expect(odd([0, 0, 0], 'yes')?.thornBeast).toBe(false)
    })
})

describe('share link Thornroot tokens', () => {
    const share = async (campaign: Campaign) =>
        parseShared(await decodeShare(await encodeShare(campaign)), [])

    const withTokens = (): Campaign => {
        const { state, campaign, ids } = party()
        let next = reducer(state, {
            type: 'campaign/thorn-beast',
            campaignId: campaign.id,
            inPlay: true
        })
        for (let n = 0; n < 5; n++) next = tap(next, campaign, ids[2] ?? '', 1)
        const [result] = next.campaigns
        if (!result) throw new Error('No campaign')
        return result
    }

    it('round-trips the counts and the setting in a new link', async () => {
        const opened = await share(withTokens())
        expect(opened.thornBeast).toBe(true)
        expect(opened.characters.map((hero) => hero.thornrootTokens)).toEqual([0, 0, 5])
    })

    it('opens a link of a campaign with none as 0 and off', async () => {
        const { campaign } = party()
        const opened = await share(campaign)
        expect(opened.thornBeast).toBe(false)
        expect(opened.characters.map((hero) => hero.thornrootTokens)).toEqual([0, 0, 0])
    })

    it('opens a link of format 1 made before the Thorn Beast with 0 and off', async () => {
        const campaign = withTokens()
        const { thornBeast: _beast, ...rest } = campaign
        const old = {
            ...rest,
            characters: campaign.characters.map(({ thornrootTokens: _t, ...hero }) => hero)
        } as unknown as Campaign
        const opened = parseShared(await decodeShare(await formatOneLink(old)), [])
        expect(opened.thornBeast).toBe(false)
        expect(opened.characters.map((hero) => hero.thornrootTokens)).toEqual([0, 0, 0])
    })
})
