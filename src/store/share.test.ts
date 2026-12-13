import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign } from '../domain/campaign'
import { emptyLuck } from '../domain/luck'
import type { Campaign } from '../types'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared, shareUrl } from './share'

/** A campaign with a free draw of each hero: draw logs, luck stats and undo steps. */
const played = (): Campaign => {
    const [first, second] = DEFAULT_CHARACTERS
    if (!first || !second) throw new Error('The roster is empty')
    const campaign = createCampaign('Winter of Giants', [
        characterFromTemplate(first),
        characterFromTemplate(second)
    ])
    let data = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    for (const hero of campaign.characters)
        data = reducer(data, {
            type: 'free/draw',
            campaignId: campaign.id,
            characterId: hero.id,
            runes: [RuneType.Fire, RuneType.Dark]
        })
    data = reducer(data, {
        type: 'campaign/update',
        campaignId: campaign.id,
        changes: { notes: 'The giants wake: ünïcødé ✦' }
    })
    const [result] = data.campaigns
    if (!result) throw new Error('No campaign')
    return result
}

/** Builds a payload of the share format from raw bytes, to forge damaged links. */
const payloadOf = async (bytes: Uint8Array<ArrayBuffer>, format: CompressionFormat = 'deflate') => {
    const compressed = new Uint8Array(
        await new Response(
            new Response(bytes).body?.pipeThrough(new CompressionStream(format)) ?? null
        ).arrayBuffer()
    )
    let binary = ''
    for (const byte of compressed) binary += String.fromCharCode(byte)
    return `1.${btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
}

const share = async (campaign: Campaign, existingIds: string[] = []) =>
    parseShared(await decodeShare(await encodeShare(campaign)), existingIds)

describe('share link', () => {
    it('a shared campaign imports equal to the original, without the draw logs and undo steps', async () => {
        const campaign = played()
        expect(campaign.characters.every((hero) => hero.log.length > 0)).toBe(true)
        expect(campaign.undo.length).toBeGreaterThan(0)
        expect(await share(campaign)).toEqual({
            ...campaign,
            undo: [],
            characters: campaign.characters.map((hero) => ({ ...hero, log: [] }))
        })
    })

    it('keeps the luck stats, which live apart from the log', async () => {
        const campaign = played()
        const imported = await share(campaign)
        expect(imported.characters.map((hero) => hero.luck)).toEqual(
            campaign.characters.map((hero) => hero.luck)
        )
        expect(imported.characters[0]?.luck).not.toEqual(emptyLuck())
    })

    it('makes a payload of URL-safe characters only, with a format version', async () => {
        expect(await encodeShare(played())).toMatch(/^1\.[A-Za-z0-9_-]+$/)
    })

    it('gives a new id and name to a campaign whose id is in use, as a JSON import does', async () => {
        const campaign = played()
        const imported = await share(campaign, [campaign.id])
        expect(imported.id).not.toBe(campaign.id)
        expect(imported.name).toBe('Winter of Giants (imported)')
    })

    it('builds the link after the hash of the app address, so no server receives it', () => {
        expect(shareUrl('https://example.org/app/', '1.abc')).toBe(
            'https://example.org/app/#/share/1.abc'
        )
        expect(shareUrl('https://example.org/app/#/c/42/share', '1.abc')).toBe(
            'https://example.org/app/#/share/1.abc'
        )
    })

    describe('rejects a bad link', () => {
        const damaged = 'This link is damaged or incomplete.'

        it('a truncated link', async () => {
            const payload = await encodeShare(played())
            await expect(decodeShare(payload.slice(0, -12))).rejects.toThrow(damaged)
        })

        it.each([
            ['empty', ''],
            ['no version', 'abcdef'],
            ['an unknown version', '9.eJzLSM3JyQcABiwCFQ'],
            ['characters outside base64url', '1.eJz+LSM3/JyQcABiwCFQ=='],
            ['bytes that are not deflate', '1.AQIDBAUGBwgJ']
        ])('%s', async (_name, payload) => {
            await expect(decodeShare(payload)).rejects.toThrow(damaged)
        })

        it('data after the end of the compressed campaign', async () => {
            const payload = await encodeShare(played())
            await expect(decodeShare(`${payload}AAAA`)).rejects.toThrow(damaged)
        })

        it('text that is not UTF-8', async () => {
            await expect(
                decodeShare(await payloadOf(new Uint8Array([0xff, 0xfe, 0xfd])))
            ).rejects.toThrow(damaged)
        })

        it('a payload that unpacks to more than the limit (a compression bomb)', async () => {
            const bomb = await payloadOf(new Uint8Array(3 * 1024 * 1024).fill(32))
            expect(bomb.length).toBeLessThan(10_000)
            await expect(decodeShare(bomb)).rejects.toThrow(damaged)
        })

        it('a payload longer than any real link', async () => {
            await expect(decodeShare(`1.${'A'.repeat(300_000)}`)).rejects.toThrow(damaged)
        })

        it('JSON that is not a campaign: the validation of a JSON import says why', async () => {
            const raw = await decodeShare(
                await payloadOf(new TextEncoder().encode(JSON.stringify({ name: '' })))
            )
            expect(() => parseShared(raw, [])).toThrow('The campaign name is missing.')
        })

        it('text that is not JSON', async () => {
            const raw = await decodeShare(await payloadOf(new TextEncoder().encode('{nope')))
            expect(() => parseShared(raw, [])).toThrow(damaged)
        })

        it('more than one campaign', async () => {
            const campaign = played()
            const raw = await decodeShare(
                await payloadOf(new TextEncoder().encode(JSON.stringify([campaign, campaign])))
            )
            expect(() => parseShared(raw, [])).toThrow('A share link holds one campaign.')
        })
    })
})
