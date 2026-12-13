import { beforeEach, describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { DEFAULT_CHARACTERS } from '../k'
import { cardsLeft, fullAttackDeck } from '../domain/attack-deck'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import type { AppData, AttackCardKind, Campaign } from '../types'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { exportFile, loadAppData, parseImport, saveAppData, STORAGE_KEY } from './storage'

const setup = () => {
    const [first] = DEFAULT_CHARACTERS
    if (!first) throw new Error('The roster is empty')
    const campaign = createCampaign('Winter', [
        characterFromTemplate(first),
        customCharacter('Ulf')
    ])
    const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    return { state, id: campaign.id }
}

const reveal = (state: AppData, id: string, kind: AttackCardKind) =>
    reducer(state, { type: 'attack-deck/reveal', campaignId: id, kind })

const deckOf = (state: AppData) => state.campaigns[0]?.attackDeck ?? fullAttackDeck()

describe('enemy attack deck in the reducer', () => {
    it('starts full, in record mode', () => {
        const { state } = setup()
        expect(deckOf(state)).toEqual(fullAttackDeck())
    })

    it('records a card: 11 cards left, one undo step', () => {
        const { state, id } = setup()
        const next = reveal(state, id, 'zeroAbility1')
        expect(cardsLeft(deckOf(next)).zeroAbility1).toBe(1)
        expect(deckOf(next).revealed).toEqual(['zeroAbility1'])
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['attack-card'])
    })

    it('ignores a kind with no card left', () => {
        const { state, id } = setup()
        const once = reveal(state, id, 'plus2')
        expect(reveal(once, id, 'plus2')).toBe(once)
    })

    it('shows a full deck after a +3 or a Miss, with the card that did it', () => {
        const { state, id } = setup()
        const next = reveal(reveal(state, id, 'plus1'), id, 'miss')
        expect(deckOf(next)).toEqual({ mode: 'record', revealed: [], reshuffledBy: 'miss' })
    })

    it('undoes a card and a reshuffle, without changing the selected hero', () => {
        const { state, id } = setup()
        const two = reveal(reveal(state, id, 'plus1'), id, 'plus3')
        const one = reducer(two, { type: 'campaign/undo', campaignId: id })
        expect(deckOf(one)).toEqual({ mode: 'record', revealed: ['plus1'], reshuffledBy: null })
        const none = reducer(one, { type: 'campaign/undo', campaignId: id })
        expect(deckOf(none)).toEqual(fullAttackDeck())
        expect(none.campaigns[0]?.activeCharacterId).toBe(state.campaigns[0]?.activeCharacterId)
    })

    it('keeps the choice when a card is undone', () => {
        const { state, id } = setup()
        const drawn = reducer(reveal(state, id, 'plus1'), {
            type: 'attack-deck/mode',
            campaignId: id,
            mode: 'draw'
        })
        const undone = reducer(drawn, { type: 'campaign/undo', campaignId: id })
        expect(deckOf(undone)).toEqual({ mode: 'draw', revealed: [], reshuffledBy: null })
    })

    it('saves the choice without an undo step', () => {
        const { state, id } = setup()
        const next = reducer(state, { type: 'attack-deck/mode', campaignId: id, mode: 'draw' })
        expect(deckOf(next).mode).toBe('draw')
        expect(next.campaigns[0]?.undo).toEqual([])
        expect(reducer(next, { type: 'attack-deck/mode', campaignId: id, mode: 'draw' })).toBe(next)
    })

    it('shuffles the deck on request, as one undo step', () => {
        const { state, id } = setup()
        const used = reveal(state, id, 'plus1')
        const shuffled = reducer(used, { type: 'attack-deck/shuffle', campaignId: id })
        expect(deckOf(shuffled)).toEqual(fullAttackDeck())
        const undone = reducer(shuffled, { type: 'campaign/undo', campaignId: id })
        expect(deckOf(undone).revealed).toEqual(['plus1'])
        // A deck already full needs no shuffle.
        expect(reducer(state, { type: 'attack-deck/shuffle', campaignId: id })).toBe(state)
    })

    it('shuffles at the end of the adventure, and undoes it with the rest', () => {
        const { state, id } = setup()
        const used = reveal(reveal(state, id, 'plus1'), id, 'zero')
        const ended = reducer(used, { type: 'campaign/end-adventure', campaignId: id })
        expect(deckOf(ended)).toEqual(fullAttackDeck())
        const undone = reducer(ended, { type: 'campaign/undo', campaignId: id })
        expect(deckOf(undone).revealed).toEqual(['plus1', 'zero'])
    })

    it('ends the adventure when only the deck has work', () => {
        const { state, id } = setup()
        const ended = reducer(reveal(state, id, 'plus1'), {
            type: 'campaign/end-adventure',
            campaignId: id
        })
        expect(deckOf(ended).revealed).toEqual([])
        expect(ended.campaigns[0]?.undo.at(-1)?.kind).toBe('end-adventure')
    })
})

describe('enemy attack deck in the saved data', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    const without = (campaign: Campaign) => {
        const { attackDeck: _deck, ...old } = campaign
        return old
    }

    it('keeps the deck through a save, a load and a JSON export', () => {
        const { state, id } = setup()
        const used = reducer(reveal(state, id, 'minus1Ability2'), {
            type: 'attack-deck/mode',
            campaignId: id,
            mode: 'draw'
        })
        saveAppData(used)
        expect(loadAppData().campaigns[0]?.attackDeck).toEqual(deckOf(used))
        const [imported] = parseImport(JSON.stringify(exportFile(used.campaigns)), [])
        expect(imported?.attackDeck).toEqual(deckOf(used))
        expect(loadAppData().campaigns[0]?.undo[0]?.attackDeck).toEqual(fullAttackDeck())
    })

    it('loads an old save and an old export file with a full deck, in record mode', () => {
        const { state } = setup()
        const [campaign] = state.campaigns
        if (!campaign) throw new Error('No campaign')
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [without(campaign)] }))
        expect(loadAppData().campaigns[0]?.attackDeck).toEqual(fullAttackDeck())
        const [imported] = parseImport(JSON.stringify({ campaigns: [without(campaign)] }), [])
        expect(imported?.attackDeck).toEqual(fullAttackDeck())
    })

    it('falls back to a full deck for a deck no real deck can show, and keeps the choice', () => {
        const { state } = setup()
        const [campaign] = state.campaigns
        if (!campaign) throw new Error('No campaign')
        const load = (attackDeck: unknown) =>
            parseImport(JSON.stringify({ campaigns: [{ ...campaign, attackDeck }] }), [])[0]
                ?.attackDeck
        expect(load('full')).toEqual(fullAttackDeck())
        expect(load({ mode: 'draw', revealed: ['plus2', 'plus2'] })).toEqual(fullAttackDeck('draw'))
        expect(load({ mode: 'record', revealed: ['plus3'] })).toEqual(fullAttackDeck())
        expect(load({ mode: 'record', revealed: ['joker'] })).toEqual(fullAttackDeck())
        expect(load({ mode: 'odd', revealed: ['zero'] })).toEqual({
            mode: 'record',
            revealed: ['zero'],
            reshuffledBy: null
        })
    })

    it('keeps the deck in a share link, and reads a link made without it', async () => {
        const { state, id } = setup()
        const used = reveal(state, id, 'plus1')
        const [campaign] = used.campaigns
        if (!campaign) throw new Error('No campaign')
        const open = async (shared: Campaign) =>
            parseShared(await decodeShare(await encodeShare(shared)), [])
        expect((await open(campaign)).attackDeck).toEqual(deckOf(used))
        expect((await open(without(campaign) as Campaign)).attackDeck).toEqual(fullAttackDeck())
    })
})

describe('enemy attack deck when a hero is removed', () => {
    const remove = (state: AppData, id: string, characterId: string) =>
        reducer(state, { type: 'character/remove', campaignId: id, characterId })

    it('keeps the undo of a card when the hero that owns the step leaves', () => {
        const { state, id } = setup()
        const [first, second] = state.campaigns[0]?.characters ?? []
        if (!first || !second) throw new Error('No heroes')
        const used = reveal(state, id, 'plus1')
        expect(used.campaigns[0]?.undo[0]?.characterId).toBe(first.id)
        const removed = remove(used, id, first.id)
        const undone = reducer(removed, { type: 'campaign/undo', campaignId: id })
        expect(deckOf(undone)).toEqual(fullAttackDeck())
        expect(undone.campaigns[0]?.characters.map((hero) => hero.id)).toEqual([second.id])
    })

    it('undoes the end of the adventure, deck included, when the hero that owns the deck leaves', () => {
        const { state, id } = setup()
        const [first, second] = state.campaigns[0]?.characters ?? []
        if (!first || !second) throw new Error('No heroes')
        // Both heroes have work, so the end of the adventure gives each hero a step of one group.
        const used = [first, second].reduce(
            (data, hero) =>
                reducer(data, {
                    type: 'free/draw',
                    campaignId: id,
                    characterId: hero.id,
                    runes: [RuneType.Fire]
                }),
            reveal(state, id, 'plus1')
        )
        const ended = reducer(used, { type: 'campaign/end-adventure', campaignId: id })
        const owner = ended.campaigns[0]?.undo.find((entry) => entry.attackDeck)?.characterId
        const removed = remove(ended, id, owner ?? first.id)
        const undone = reducer(removed, { type: 'campaign/undo', campaignId: id })
        expect(deckOf(undone).revealed).toEqual(['plus1'])
    })

    it('drops the deck steps when no hero remains', () => {
        const { state, id } = setup()
        const [first, second] = state.campaigns[0]?.characters ?? []
        if (!first || !second) throw new Error('No heroes')
        const used = reveal(state, id, 'plus1')
        const none = remove(remove(used, id, first.id), id, second.id)
        expect(none.campaigns[0]?.undo).toEqual([])
    })
})
