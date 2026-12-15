import { beforeEach, describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import { freshBag } from '../domain/bag'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import { HEX_TOKENS, newHexes, poolOf } from '../domain/hexes'
import { expectEqualApartFromIds } from '../test/share-links'
import type { AppData, Campaign, CampaignCharacter } from '../types'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { exportFile, loadAppData, parseImport, saveAppData, STORAGE_KEY } from './storage'

const rune = HEX_TOKENS.findIndex((hex) => hex.kind === 'rune')

/** Sigge (Westmark, a Warlock) and Volgr of the roster. */
const party = () => {
    const sigge = charMap.get(CharacterName.Sigge)
    const volgr = charMap.get(CharacterName.Volgr)
    if (!sigge || !volgr) throw new Error('Not in the roster')
    const campaign = createCampaign('Westmark', [
        characterFromTemplate(sigge),
        characterFromTemplate(volgr)
    ])
    const [hero, other] = campaign.characters
    if (!hero || !other) throw new Error('No hero')
    const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    return { state, campaign, hero, other, ids: { campaignId: campaign.id, characterId: hero.id } }
}

const heroOf = (state: AppData, id: string): CampaignCharacter | undefined =>
    state.campaigns[0]?.characters.find((character) => character.id === id)
const kinds = (state: AppData) => state.campaigns[0]?.undo.map((entry) => entry.kind)
const undo = (state: AppData) =>
    reducer(state, { type: 'campaign/undo', campaignId: state.campaigns[0]?.id ?? '' })

/** Sigge with a cast, a round, a used Hex and a forecast: the Hexes in every place. */
const played = () => {
    const { state, ids, hero } = party()
    let next = reducer(state, { type: 'hexes/cast', ...ids, tokens: [0, 1, 2] })
    next = reducer(next, { type: 'hexes/end-round', ...ids })
    next = reducer(next, { type: 'hexes/cast', ...ids, tokens: [3] })
    next = reducer(next, { type: 'hexes/use', ...ids, token: 3 })
    next = reducer(next, { type: 'hexes/forecast', ...ids, tokens: [8] })
    const [campaign] = next.campaigns
    if (!campaign) throw new Error('No campaign')
    return { campaign, hero }
}

describe('reducer Hexes of the Warlock', () => {
    it('makes one undo step of each action, named after it', () => {
        const { state, ids, hero } = party()
        let next = reducer(state, { type: 'hexes/cast', ...ids, tokens: [0, 1] })
        next = reducer(next, { type: 'hexes/use', ...ids, token: 1 })
        next = reducer(next, { type: 'hexes/forecast', ...ids, tokens: [5] })
        next = reducer(next, { type: 'hexes/consume', ...ids, tokens: [0] })
        next = reducer(next, { type: 'hexes/end-round', ...ids })
        next = reducer(next, { type: 'hexes/strengthen', ...ids, tokens: [1] })
        expect(kinds(next)).toEqual([
            'hex-cast',
            'hex-use',
            'hex-forecast',
            'hex-consume',
            'hex-round',
            'hex-strengthen'
        ])
        expect(heroOf(next, hero.id)?.hexes.first).toEqual([{ token: 1, used: false }])
        for (let i = 0; i < 6; i++) next = undo(next)
        expect(heroOf(next, hero.id)?.hexes).toEqual(newHexes())
        expect(next.campaigns[0]?.undo).toEqual([])
    })

    it('ignores an action the Hexes refuse, with no undo step', () => {
        const { state, ids, other } = party()
        expect(reducer(state, { type: 'hexes/consume', ...ids, tokens: [0] })).toBe(state)
        expect(reducer(state, { type: 'hexes/strengthen', ...ids, tokens: [0] })).toBe(state)
        expect(reducer(state, { type: 'hexes/use', ...ids, token: 0 })).toBe(state)
        expect(reducer(state, { type: 'hexes/end-round', ...ids })).toBe(state)
        // Volgr is no Warlock.
        const volgr = { campaignId: ids.campaignId, characterId: other.id }
        expect(reducer(state, { type: 'hexes/cast', ...volgr, tokens: [0] })).toBe(state)
    })

    it('keeps the Hexes of a hero who changes class, hidden and not lost', () => {
        const { state, ids, hero } = party()
        let next = reducer(state, { type: 'hexes/cast', ...ids, tokens: [4] })
        next = reducer(next, {
            type: 'character/progress',
            ...ids,
            progress: { ...hero.progress, heroClass: 'Warrior' }
        })
        expect(heroOf(next, hero.id)?.hexes.first).toEqual([{ token: 4, used: false }])
    })

    it('puts every Hex back in the pool at the end of an adventure, in its undo step', () => {
        const { campaign } = played()
        const state: AppData = { campaigns: [campaign] }
        const next = reducer(state, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(next, campaign.characters[0]?.id ?? '')?.hexes).toEqual(newHexes())
        expect(kinds(next)?.at(-1)).toBe('end-adventure')
        const back = undo(next)
        expect(back.campaigns[0]?.characters).toEqual(campaign.characters)
    })

    it('adds the rune of a used rune Hex to the next combat draw, once', () => {
        const base = customCharacter('Hakon')
        const runes = [
            { type: RuneType.Fire, count: 6 },
            { type: RuneType.Water, count: 4 }
        ]
        const hero: CampaignCharacter = {
            ...base,
            runes,
            bag: freshBag(runes),
            progress: { ...base.progress, heroClass: 'Warlock' }
        }
        const campaign = createCampaign('Westmark', [hero])
        const [warlock] = campaign.characters
        if (!warlock) throw new Error('No hero')
        const ids = { campaignId: campaign.id, characterId: warlock.id }
        let state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        state = reducer(state, { type: 'combat/start', combatId: 'c1', ...ids })
        state = reducer(state, { type: 'hexes/cast', ...ids, tokens: [rune] })
        state = reducer(state, { type: 'hexes/use', ...ids, token: rune })
        expect(heroOf(state, warlock.id)?.hexes.bonusRunes).toBe(1)
        // 4 runes are too many for a draw with no bonus: the reducer takes them with it.
        const four = [RuneType.Fire, RuneType.Fire, RuneType.Water, RuneType.Fire]
        const drawn = reducer(state, { type: 'combat/draw', ...ids, runes: four })
        expect(drawn).not.toBe(state)
        expect(heroOf(drawn, warlock.id)?.bag.inBag).toHaveLength(6)
        expect(heroOf(drawn, warlock.id)?.hexes.bonusRunes).toBe(0)
        // The bonus is spent: the next draw takes 3.
        const again = reducer(drawn, { type: 'combat/draw', ...ids, runes: four })
        expect(again).toBe(drawn)
        // An undo of the draw gives the bonus back.
        expect(heroOf(undo(drawn), warlock.id)?.hexes.bonusRunes).toBe(1)
        // Without the Hex, 4 runes are refused.
        const noBonus = reducer(
            reducer({ campaigns: [campaign] }, { type: 'combat/start', combatId: 'c1', ...ids }),
            { type: 'combat/draw', ...ids, runes: four }
        )
        expect(heroOf(noBonus, warlock.id)?.bag.inBag).toHaveLength(10)
    })
})

describe('storage of the Hexes', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    /** A campaign of the app before Hexes: no Hexes field on the heroes and steps. */
    const beforeHexes = (campaign: Campaign) => ({
        ...campaign,
        characters: campaign.characters.map(({ hexes: _hexes, ...character }) => character),
        undo: campaign.undo.map(({ hexes: _hexes, ...entry }) => entry)
    })

    it('keeps the Hexes and their undo steps through a reload and an export', () => {
        const { campaign } = played()
        expect(campaign.characters[0]?.hexes.second).toHaveLength(3)
        saveAppData({ campaigns: [campaign] })
        const [loaded] = loadAppData().campaigns
        expect(loaded).toEqual(campaign)
        const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
        expect(imported?.characters).toEqual(campaign.characters)
    })

    it('loads an old save and an old export file with every Hex in the pool', () => {
        const old = beforeHexes(played().campaign)
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
        const [loaded] = loadAppData().campaigns
        for (const hero of loaded?.characters ?? []) expect(hero.hexes).toEqual(newHexes())
        for (const entry of loaded?.undo ?? []) expect(entry.hexes).toBeUndefined()
        const [imported] = parseImport(
            JSON.stringify({ ...exportFile([played().campaign]), campaigns: [old] }),
            []
        )
        expect(imported?.characters.map((hero) => hero.hexes)).toEqual([newHexes(), newHexes()])
    })

    it('undoes a step saved before Hexes and keeps the Hexes the hero has now', () => {
        const { campaign } = played()
        const old = { ...beforeHexes(campaign), characters: campaign.characters }
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
        const [loaded] = loadAppData().campaigns
        if (!loaded) throw new Error('No campaign')
        const state = undo({ campaigns: [loaded] })
        expect(state.campaigns[0]?.characters[0]?.hexes).toEqual(campaign.characters[0]?.hexes)
    })

    it('keeps the Hexes of a hero of another class, hidden', () => {
        const { campaign } = played()
        const [sigge, volgr] = campaign.characters
        if (!sigge || !volgr) throw new Error('No hero')
        const asWarrior = { ...sigge, progress: { ...sigge.progress, heroClass: 'Warrior' } }
        saveAppData({ campaigns: [{ ...campaign, characters: [asWarrior, volgr] }] })
        expect(loadAppData().campaigns[0]?.characters[0]?.hexes).toEqual(sigge.hexes)
    })

    it('brings odd Hexes into a valid card: no token twice, none outside the 12, revealed in the pool', () => {
        const { campaign } = played()
        const odd = (hexes: unknown) =>
            parseImport(
                JSON.stringify({
                    ...campaign,
                    characters: campaign.characters.map((hero) => ({ ...hero, hexes }))
                }),
                []
            )[0]?.characters[0]?.hexes
        expect(
            odd({
                first: [
                    { token: 2, used: true },
                    { token: 2, used: false },
                    { token: 12, used: false },
                    { token: -1, used: false },
                    { token: 1.5, used: false },
                    'token',
                    { token: 3, used: 'yes' }
                ],
                second: [{ token: 2, used: false }, { token: 4 }],
                revealed: [4, 5, 5, 99, 'x', 2],
                bonusRunes: 7
            })
        ).toEqual({
            first: [
                { token: 2, used: true },
                { token: 3, used: false }
            ],
            second: [{ token: 4, used: false }],
            revealed: [5],
            bonusRunes: 2,
            battlecry: false
        })
        for (const value of [null, 'hexes', [], 7, { first: 'x', second: {}, revealed: null }])
            expect(odd(value)).toEqual(newHexes())
    })
})

describe('Battlecry toggle in the store and the saves', () => {
    const rune = HEX_TOKENS.findIndex((hex) => hex.kind === 'rune')

    it('is one undo step to turn on, and one for each second use', () => {
        const { state, ids } = party()
        let next = reducer(state, { type: 'hexes/cast', ...ids, tokens: [rune, 3] })
        next = reducer(next, { type: 'hexes/battlecry', ...ids, on: true })
        next = reducer(next, { type: 'hexes/use', ...ids, token: rune })
        next = reducer(next, { type: 'hexes/use', ...ids, token: rune })
        expect(kinds(next)).toEqual(['hex-cast', 'hex-battlecry', 'hex-use', 'hex-use'])
        expect(heroOf(next, ids.characterId)?.hexes.bonusRunes).toBe(2)
        next = undo(next)
        expect(heroOf(next, ids.characterId)?.hexes.bonusRunes).toBe(1)
        expect(heroOf(next, ids.characterId)?.hexes.first[0]).toEqual({
            token: rune,
            used: false,
            uses: 1
        })
        next = undo(undo(next))
        expect(heroOf(next, ids.characterId)?.hexes.battlecry).toBe(false)
    })

    it('goes off with End round and End adventure', () => {
        const { state, ids } = party()
        let next = reducer(state, { type: 'hexes/battlecry', ...ids, on: true })
        next = reducer(next, { type: 'hexes/end-round', ...ids })
        expect(heroOf(next, ids.characterId)?.hexes.battlecry).toBe(false)
        next = reducer(next, { type: 'hexes/battlecry', ...ids, on: true })
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: ids.campaignId })
        expect(heroOf(next, ids.characterId)?.hexes.battlecry).toBe(false)
    })

    it('saves and exports the toggle and the uses, reads them back, and drops odd values', () => {
        const { state, ids } = party()
        let next = reducer(state, { type: 'hexes/cast', ...ids, tokens: [3] })
        next = reducer(next, { type: 'hexes/battlecry', ...ids, on: true })
        next = reducer(next, { type: 'hexes/use', ...ids, token: 3 })
        const hexes = heroOf(next, ids.characterId)?.hexes
        expect(hexes?.battlecry).toBe(true)
        saveAppData(next)
        expect(loadAppData().campaigns[0]?.characters[0]?.hexes).toEqual(hexes)
        const campaign = next.campaigns[0]
        if (!campaign) throw new Error('No campaign')
        const odd = (value: unknown) =>
            parseImport(
                JSON.stringify({
                    ...campaign,
                    characters: campaign.characters.map((hero) => ({ ...hero, hexes: value }))
                }),
                []
            )[0]?.characters[0]?.hexes
        expect(
            odd({
                first: [
                    { token: 1, used: false, uses: 9 },
                    { token: 2, used: false, uses: 'x' },
                    { token: 3, used: true, uses: 0 }
                ],
                second: [],
                revealed: [],
                bonusRunes: 0,
                battlecry: 'yes'
            })
        ).toEqual({
            first: [
                { token: 1, used: true },
                { token: 2, used: false },
                { token: 3, used: true }
            ],
            second: [],
            revealed: [],
            bonusRunes: 0,
            battlecry: false
        })
        const withToggle = (first: unknown[]) =>
            odd({ first, second: [], revealed: [], bonusRunes: 0, battlecry: true })?.first
        // The count wins over the face, and it is capped at the limit of the toggle.
        expect(withToggle([{ token: 1, used: false, uses: 2 }])).toEqual([
            { token: 1, used: true, uses: 2 }
        ])
        expect(withToggle([{ token: 1, used: true, uses: 1 }])).toEqual([
            { token: 1, used: false, uses: 1 }
        ])
        expect(withToggle([{ token: 1, used: true }])).toEqual([{ token: 1, used: false, uses: 1 }])
        expect(withToggle([{ token: 1, used: false, uses: 9 }])).toEqual([
            { token: 1, used: true, uses: 2 }
        ])
        expect(
            odd({
                first: [{ token: 1, used: false, uses: 2 }],
                second: [],
                revealed: [],
                bonusRunes: 0,
                battlecry: false
            })?.first
        ).toEqual([{ token: 1, used: true }])
    })

    it('opens an old save and an old link, with no toggle, with the toggle off', async () => {
        const { campaign, hero } = played()
        const { battlecry: _off, ...before } = hero.hexes as unknown as Record<string, unknown>
        const old = {
            ...campaign,
            characters: campaign.characters.map((c) => ({ ...c, hexes: before }))
        } as unknown as Campaign
        expect(parseImport(JSON.stringify(old), [])[0]?.characters[0]?.hexes.battlecry).toBe(false)
        const shared = parseShared(await decodeShare(await encodeShare(old)), [])
        expect(shared.characters[0]?.hexes.battlecry).toBe(false)
    })

    it('round-trips the toggle and the uses through a share link', async () => {
        const { state, ids } = party()
        let next = reducer(state, { type: 'hexes/cast', ...ids, tokens: [3] })
        next = reducer(next, { type: 'hexes/battlecry', ...ids, on: true })
        next = reducer(next, { type: 'hexes/use', ...ids, token: 3 })
        const campaign = next.campaigns[0]
        if (!campaign) throw new Error('No campaign')
        const shared = parseShared(await decodeShare(await encodeShare(campaign)), [])
        expect(shared.characters[0]?.hexes).toEqual(campaign.characters[0]?.hexes)
    })
})

describe('share link of the Hexes', () => {
    const share = async (campaign: Campaign) =>
        parseShared(await decodeShare(await encodeShare(campaign)), [])

    it('round-trips the Hexes of a Warlock', async () => {
        const { campaign } = played()
        const shared = await share(campaign)
        expect(shared.characters[0]?.hexes).toEqual(campaign.characters[0]?.hexes)
        expect(shared.characters[1]?.hexes).toEqual(newHexes())
        expect(poolOf(shared.characters[0]?.hexes ?? newHexes())).toHaveLength(8)
    })

    it('opens an old link, with no Hexes field, with every Hex in the pool', async () => {
        const { campaign, hero } = played()
        const { hexes: _hexes, ...before } = hero
        const old = { ...campaign, characters: [before] } as unknown as Campaign
        const shared = await share(old)
        expect(shared.characters[0]?.hexes).toEqual(newHexes())
        expectEqualApartFromIds(
            { ...shared, characters: shared.characters.map((c) => ({ ...c, log: [] })) },
            {
                ...campaign,
                undo: [],
                characters: [{ ...hero, log: [] }]
            }
        )
    })
})
