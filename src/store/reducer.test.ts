import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { DEFAULT_CHARACTERS } from '../k'
import { isBagConsistent } from '../domain/bag'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import type { AppData } from '../types'
import { reducer } from './reducer'

const setup = () => {
    const [first] = DEFAULT_CHARACTERS
    if (!first) throw new Error('The roster is empty')
    const hero = characterFromTemplate(first)
    const other = customCharacter('Ulf')
    const campaign = createCampaign('Winter', [hero, other])
    const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    return { state, campaign, hero, other }
}

describe('reducer', () => {
    it('creates a campaign with the first character active', () => {
        const { state, hero } = setup()
        expect(state.campaigns).toHaveLength(1)
        expect(state.campaigns[0]?.activeCharacterId).toBe(hero.id)
    })

    it('switches the active character', () => {
        const { state, campaign, other } = setup()
        const next = reducer(state, {
            type: 'character/select',
            campaignId: campaign.id,
            characterId: other.id
        })
        expect(next.campaigns[0]?.activeCharacterId).toBe(other.id)
        expect(
            reducer(next, {
                type: 'character/select',
                campaignId: campaign.id,
                characterId: 'nope'
            })
        ).toBe(next)
    })

    it('changes the bag contents and keeps the live bag consistent', () => {
        const { state, campaign, other } = setup()
        const ids = { campaignId: campaign.id, characterId: other.id }
        let next = reducer(state, { type: 'character/rune', ...ids, rune: RuneType.Fire, delta: 1 })
        next = reducer(next, { type: 'character/rune', ...ids, rune: RuneType.Fire, delta: 1 })
        next = reducer(next, { type: 'character/rune', ...ids, rune: RuneType.Dark, delta: -1 })
        const ulf = next.campaigns[0]?.characters[1]
        expect(ulf?.runes.find((rune) => rune.type === RuneType.Fire)?.count).toBe(2)
        expect(ulf?.runes.find((rune) => rune.type === RuneType.Dark)?.count).toBe(0)
        expect(ulf && isBagConsistent(ulf.bag, ulf.runes)).toBe(true)
    })

    it('resets a roster character to its default bag', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const changed = reducer(state, {
            type: 'character/rune',
            ...ids,
            rune: RuneType.Wild,
            delta: 1
        })
        const reset = reducer(changed, { type: 'character/reset-runes', ...ids })
        expect(reset.campaigns[0]?.characters[0]?.runes).toEqual(hero.runes)
    })

    it('removes the active character and picks another', () => {
        const { state, campaign, hero, other } = setup()
        const next = reducer(state, {
            type: 'character/remove',
            campaignId: campaign.id,
            characterId: hero.id
        })
        expect(next.campaigns[0]?.characters).toHaveLength(1)
        expect(next.campaigns[0]?.activeCharacterId).toBe(other.id)
    })

    it('moves a character in the party order', () => {
        const { state, campaign, other } = setup()
        const next = reducer(state, {
            type: 'character/move',
            campaignId: campaign.id,
            characterId: other.id,
            offset: -1
        })
        expect(next.campaigns[0]?.characters[0]?.id).toBe(other.id)
    })

    it('deletes a campaign', () => {
        const { state, campaign } = setup()
        expect(
            reducer(state, { type: 'campaign/delete', campaignId: campaign.id }).campaigns
        ).toEqual([])
    })
})
