import { describe, expect, it } from 'vitest'
import { everyFeatureCampaign } from '../test/every-feature-campaign'
import {
    MAX_ID_TOKENS,
    packCampaign,
    SHARE_KEYS,
    TOO_MANY_IDS,
    unpackCampaign,
    type Json
} from './share-format-2'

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

/**
 * The key table of the first release of format 2, written out: a short key is the place of its
 * key in the table, so links already made break if a key moves, changes or leaves. Only keys
 * appended after these pass.
 */
const FIRST_SHARE_KEYS = [
    'type',
    'count',
    'slot',
    'customName',
    'level',
    'id',
    'health',
    'exhausted',
    'drawn',
    'Wild',
    'Earth',
    'Fire',
    'Water',
    'Wind',
    'Dark',
    'heroClass',
    'notes',
    'featMode',
    'group',
    'name',
    'mode',
    'statuses',
    'runes',
    'test',
    'template',
    'gained',
    'titles',
    'items',
    'bag',
    'inBag',
    'log',
    'luck',
    'expected',
    'progress',
    'xp',
    'totalXp',
    'feats',
    'ultimate',
    'levelUps',
    'featDeck',
    'deck',
    'discard',
    'maxHealth',
    'chroniclePoints',
    'humTokens',
    'guards',
    'kind',
    'characterId',
    'onFeats',
    'toPlace',
    'missTrack',
    'groups',
    'leftovers',
    'stopped',
    'featCards',
    'extraFeats',
    'title',
    'done',
    'createdAt',
    'updatedAt',
    'activeCharacterId',
    'characters',
    'journal',
    'sessions',
    'quests',
    'keywords',
    'undo',
    'combats',
    'attackDeck',
    'revealed',
    'reshuffledBy',
    'enemyKinds',
    'enemiesOnMap',
    'partyTests',
    'number',
    'heroes',
    'date',
    'attack',
    'defense',
    'chronicle',
    'kindId',
    'damage',
    'defeated',
    'ability1',
    'ability2',
    'boss',
    'elite',
    'on',
    'card',
    'zone',
    'heroCardMiss',
    'moved',
    'aspect',
    'side',
    'resolution',
    'featLevels',
    'enemies',
    'hero-0',
    'hero-1',
    'hero-2',
    'hero-3',
    'class-0',
    'class-1',
    'class-2',
    'class-3',
    'difficulty',
    'active',
    'mandatory',
    'attacks',
    'outcome',
    'at',
    'to',
    'cost',
    'instant',
    'effects',
    'usedItems',
    'pending',
    'stays',
    'discarded',
    'fromMap'
]

const json = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json

describe('share link format 2', () => {
    it('has a short key for every key of a campaign with every feature', () => {
        const missing = new Set(keysOf(everyFeatureCampaign()))
        for (const key of SHARE_KEYS) missing.delete(key)
        expect([...missing]).toEqual([])
    })

    it('keeps the key table of the links already made: new keys only go at the end', () => {
        expect(SHARE_KEYS.slice(0, FIRST_SHARE_KEYS.length)).toEqual(FIRST_SHARE_KEYS)
    })

    it('appends the Sheik stance, Rot tokens and Companion keys after the first keys', () => {
        const at = SHARE_KEYS.indexOf('sheikStance')
        expect(SHARE_KEYS.slice(at, at + 4)).toEqual([
            'sheikStance',
            'rotTokens',
            'companions',
            'used'
        ])
    })

    it('appends the Hexes keys after the Companion keys, then the Thorn Beast keys', () => {
        const at = SHARE_KEYS.indexOf('used')
        expect(SHARE_KEYS.slice(at + 1)).toEqual([
            'hexes',
            'first',
            'second',
            'token',
            'bonusRunes',
            'thornrootTokens',
            'thornBeast',
            'battlecry',
            'uses'
        ])
    })

    it('refuses a link with more id tokens than the cap, far above a real campaign', () => {
        const packed = JSON.stringify(packCampaign(json(everyFeatureCampaign())))
        const tokens = packed.match(/"~[^~"]/g) ?? []
        expect(tokens.length).toBeGreaterThan(20)
        expect(MAX_ID_TOKENS).toBeGreaterThanOrEqual(tokens.length * 500)
        let made = 0
        const idOf = () => `id-${String(made++)}`
        expect(unpackCampaign(Array<Json>(MAX_ID_TOKENS).fill('~0'), idOf)).toHaveLength(
            MAX_ID_TOKENS
        )
        made = 0
        expect(() => unpackCampaign(Array<Json>(MAX_ID_TOKENS + 1).fill('~0'), idOf)).toThrow(
            TOO_MANY_IDS
        )
        // Refused at the first token past the cap: no id is made after it.
        expect(made).toBe(MAX_ID_TOKENS)
        // A text that starts with the escape sign is not a token.
        expect(unpackCampaign(Array<Json>(MAX_ID_TOKENS + 1).fill('~~0'), idOf)).toHaveLength(
            MAX_ID_TOKENS + 1
        )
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
