import { describe, expect, it } from 'vitest'
import { everyFeatureCampaign } from '../test/every-feature-campaign'
import { packCampaign, SHARE_KEYS, unpackCampaign, type Json } from './share-format-2'

const keysOf = (value: unknown): string[] => {
    if (Array.isArray(value)) return value.flatMap(keysOf)
    if (typeof value !== 'object' || value === null) return []
    return Object.entries(value).flatMap(([key, item]) => [key, ...keysOf(item)])
}

const textsOf = (value: unknown): string[] => {
    if (typeof value === 'string') return [value]
    if (Array.isArray(value)) return value.flatMap(textsOf)
    if (typeof value !== 'object' || value === null) return []
    return Object.values(value).flatMap(textsOf)
}

const json = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json

describe('share link format 2', () => {
    it('has a short key for every key of a campaign with every feature', () => {
        const missing = new Set(keysOf(everyFeatureCampaign()))
        for (const key of SHARE_KEYS) missing.delete(key)
        expect([...missing]).toEqual([])
    })

    it('lists each key once', () => {
        expect(new Set(SHARE_KEYS).size).toBe(SHARE_KEYS.length)
    })

    it('leaves no id in the packed campaign but the id of the campaign', () => {
        const campaign = everyFeatureCampaign()
        const packed = JSON.stringify(packCampaign(json(campaign)))
        const ids = textsOf(campaign).filter((text) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(text))
        expect(ids.length).toBeGreaterThan(20)
        expect(ids.filter((id) => packed.includes(id))).toEqual([campaign.id])
    })

    it('gives the same id to every token of the same id, and keeps the texts', () => {
        const campaign = {
            id: 'c',
            name: '~ a name',
            notes: '~~',
            characters: [{ id: 'h1', name: 'A' }],
            activeCharacterId: 'h1',
            combats: [{ id: 'x', heroes: [{ characterId: 'h1', usedItems: ['i'] }] }],
            partyTests: [{ id: 'p', heroes: ['h1'] }],
            journal: { keywords: ['h1', '~'] }
        }
        const packed = packCampaign(json(campaign))
        let next = 0
        const fresh = new Map<string, string>()
        const unpacked = unpackCampaign(json(packed), (token) => {
            const id = fresh.get(token) ?? `new-${String(next++)}`
            fresh.set(token, id)
            return id
        })
        expect(unpacked).toEqual({
            id: 'c',
            name: '~ a name',
            notes: '~~',
            characters: [{ id: 'new-0', name: 'A' }],
            activeCharacterId: 'new-0',
            combats: [{ id: 'new-1', heroes: [{ characterId: 'new-0', usedItems: ['new-2'] }] }],
            partyTests: [{ id: 'new-3', heroes: ['new-0'] }],
            // A keyword is text, even when it looks like an id.
            journal: { keywords: ['h1', '~'] }
        })
    })

    it('keeps a key that is not in the table as it is', () => {
        const packed = packCampaign({ id: 'c', someNewField: 1 })
        expect(packed).toHaveProperty('someNewField', 1)
        expect(unpackCampaign(packed, () => '')).toEqual({ id: 'c', someNewField: 1 })
    })

    it('refuses a key that is not in the table and is a short key', () => {
        expect(() => packCampaign({ id: 'c', a: 1 })).toThrow('short key')
    })

    it('leaves out the values the import rebuilds', () => {
        const packed = JSON.stringify(
            unpackCampaign(packCampaign(json(everyFeatureCampaign())), (token) => token)
        )
        expect(packed).not.toContain('"undo"')
        expect(packed).not.toContain('"log"')
        expect(packed).not.toContain('"count":0')
        expect(packed).not.toContain('"customName":null,"level":"I"')
    })
})
