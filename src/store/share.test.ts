import { afterEach, describe, expect, it, vi } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap, DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign } from '../domain/campaign'
import { emptyLuck } from '../domain/luck'
import { expectEqualApartFromIds, formatOneLink, idsOf } from '../test/share-links'
import { everyFeatureCampaign } from '../test/every-feature-campaign'
import type { Campaign } from '../types'
import formatOneFixture from './fixtures/share-format-1.txt?raw'
import formatTwoFixture from './fixtures/share-format-2.txt?raw'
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

/** Builds a payload of the share format from raw bytes, to forge damaged links and old links. */
const payloadOf = async (
    bytes: Uint8Array<ArrayBuffer>,
    format: CompressionFormat = 'deflate',
    version = '1.'
) => {
    const compressed = new Uint8Array(
        await new Response(
            new Response(bytes).body?.pipeThrough(new CompressionStream(format)) ?? null
        ).arrayBuffer()
    )
    let binary = ''
    for (const byte of compressed) binary += String.fromCharCode(byte)
    return `${version}${btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
}

const share = async (campaign: Campaign, existingIds: string[] = []) =>
    parseShared(await decodeShare(await encodeShare(campaign)), existingIds)

/** The campaign as a link shares it, without the draw logs and the undo steps. */
const sharedPart = (campaign: Campaign): Campaign => ({
    ...campaign,
    undo: [],
    characters: campaign.characters.map((hero) => ({ ...hero, log: [] }))
})

/** A link of format 1 opened today. */
const shareOld = async (campaign: Campaign, existingIds: string[] = []) =>
    parseShared(await decodeShare(await formatOneLink(campaign)), existingIds)

describe('share link', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('a shared campaign imports equal to the original apart from ids, without the draw logs and undo steps', async () => {
        const campaign = played()
        expect(campaign.characters.every((hero) => hero.log.length > 0)).toBe(true)
        expect(campaign.undo.length).toBeGreaterThan(0)
        expectEqualApartFromIds(await share(campaign), sharedPart(campaign))
        // A link of format 1 keeps the ids.
        expect(await shareOld(campaign)).toEqual(sharedPart(campaign))
    })

    it('a campaign with every feature imports equal to the original apart from ids', async () => {
        const campaign = everyFeatureCampaign()
        const payload = await encodeShare(campaign)
        expect(payload).toMatch(/^2\./)
        const imported = parseShared(await decodeShare(payload), [])
        // Equal to the app state as it is (the empty bag of a hero in a party test included),
        // apart from ids, the draw logs and the undo steps, and equal to the format 1 import.
        expectEqualApartFromIds(imported, sharedPart(campaign))
        expectEqualApartFromIds(imported, await shareOld(campaign))
    })

    it('two opens of the same link give different ids, so both can live on one device', async () => {
        const payload = await encodeShare(everyFeatureCampaign())
        const first = parseShared(await decodeShare(payload), [])
        const second = parseShared(await decodeShare(payload), [first.id])
        const ids = new Set(idsOf(first))
        expect(idsOf(second).some((id) => ids.has(id))).toBe(false)
        expect(second.id).not.toBe(first.id)
        expect(second.name).toBe(`${first.name} (imported)`)
    })

    it('opens a link of format 1 made before format 2 (fixture)', async () => {
        const payload = formatOneFixture.trim()
        expect(payload).toMatch(/^1\./)
        const imported = parseShared(await decodeShare(payload), [])
        expect(imported.name).toBe('Every feature ~ of the app')
        expect(imported.characters.map((hero) => hero.name)).toEqual([
            'Lydana',
            'Volgr',
            'Vorkal',
            'Ulf',
            'Maelling'
        ])
        expect(imported.combats[0]?.enemies).toHaveLength(2)
        expect(imported.enemiesOnMap).toHaveLength(1)
        expect(imported.partyTests).toHaveLength(1)
        expect(imported.characters[2]?.humTokens).toBe(3)
        expect(imported.characters[3]?.guards).toEqual([
            { health: 0, exhausted: true },
            { health: 4, exhausted: true }
        ])
        // The same campaign in format 2 imports equal to it, apart from ids.
        expectEqualApartFromIds(
            parseShared(await decodeShare(await encodeShare(imported)), []),
            imported
        )
    })

    it('opens a link of format 2 made by the first version of format 2 (fixture)', async () => {
        const payload = formatTwoFixture.trim()
        expect(payload).toMatch(/^2\./)
        const fromFormat1 = parseShared(await decodeShare(formatOneFixture.trim()), [])
        expectEqualApartFromIds(parseShared(await decodeShare(payload), []), fromFormat1)
    })

    it('a format 2 link is at least 30% shorter than the format 1 link', async () => {
        const campaign = everyFeatureCampaign()
        const format2 = await encodeShare(campaign)
        const format1 = await formatOneLink(campaign)
        expect(format2.length).toBeLessThan(format1.length * 0.7)
    })

    it('keeps a text equal to an id of the campaign: such a link stays in format 1', async () => {
        const campaign = everyFeatureCampaign()
        const [first, ...rest] = campaign.characters
        if (!first) throw new Error('No hero')
        const itemId = first.items[0]?.id ?? first.titles[0]?.id ?? ''
        expect(itemId).not.toBe('')
        const odd = { ...campaign, characters: [{ ...first, notes: itemId }, ...rest] }
        const payload = await encodeShare(odd)
        expect(payload).toMatch(/^1\./)
        expect(parseShared(await decodeShare(payload), [])).toEqual(await shareOld(odd))
    })

    it('a shared campaign with a Demon Hunter hero keeps the class', async () => {
        const campaign = played()
        const [first, ...rest] = campaign.characters
        if (!first) throw new Error('No hero')
        const hunter = {
            ...campaign,
            characters: [
                { ...first, progress: { ...first.progress, heroClass: 'Demon Hunter' } },
                ...rest
            ]
        }
        const [shared] = (await share(hunter)).characters
        expect(shared?.progress).toEqual(hunter.characters[0]?.progress)
    })

    it('opens an old link that names Hjalamr with Hjalmar, and nothing else lost', async () => {
        const campaign = played()
        const [first, ...rest] = campaign.characters
        if (!first) throw new Error('No hero')
        // A link made before the rename: the old spelling as the name and as the template.
        const old = {
            ...campaign,
            characters: [{ ...first, name: 'Hjalamr', template: 'Hjalamr' }, ...rest]
        } as unknown as Campaign
        const [hero, ...others] = (await shareOld(old)).characters
        expect(hero).toEqual({
            ...first,
            name: 'Hjalmar',
            template: CharacterName.Hjalmar,
            log: []
        })
        expect(others).toEqual(rest.map((item) => ({ ...item, log: [] })))
    })

    it('keeps the Rot tokens of Yrvvi, and opens an old link with 0', async () => {
        const yrvvi = charMap.get(CharacterName.Yrvvi)
        if (!yrvvi) throw new Error('Not in the roster')
        const campaign = createCampaign('Lost Stories', [characterFromTemplate(yrvvi)])
        const [hero] = campaign.characters
        if (!hero) throw new Error('No hero')
        const withTokens = { ...campaign, characters: [{ ...hero, rotTokens: 3 }] }
        expect((await share(withTokens)).characters[0]?.rotTokens).toBe(3)
        // A link made before Rot tokens: no Rot token field on the hero.
        const { rotTokens: _rot, ...before } = hero
        const old = { ...campaign, characters: [before] } as unknown as Campaign
        expect((await shareOld(old)).characters[0]).toEqual({ ...hero, rotTokens: 0 })
    })

    it('keeps the Companions of a hero, and opens an old link with none', async () => {
        const campaign = played()
        const [hero] = campaign.characters
        if (!hero) throw new Error('No hero')
        const companions = [
            { id: 'a', name: 'Ox', used: true },
            { id: 'b', name: '~Wulterfish', used: false }
        ]
        const shared = await share({ ...campaign, characters: [{ ...hero, companions }] })
        expect(shared.characters[0]?.companions.map(({ name, used }) => ({ name, used }))).toEqual([
            { name: 'Ox', used: true },
            { name: '~Wulterfish', used: false }
        ])
        // A link made before Companions: no Companions field on the hero.
        const { companions: _none, ...before } = hero
        const old = { ...campaign, characters: [before] } as unknown as Campaign
        expect((await shareOld(old)).characters[0]?.companions).toEqual([])
    })

    it('keeps the Hum tokens of Vorkal, and opens an old link with 0', async () => {
        const vorkal = charMap.get(CharacterName.Vorkal)
        if (!vorkal) throw new Error('Not in the roster')
        const campaign = createCampaign('Darkwoods', [characterFromTemplate(vorkal)])
        const [hero] = campaign.characters
        if (!hero) throw new Error('No hero')
        const withTokens = { ...campaign, characters: [{ ...hero, humTokens: 4 }] }
        expect((await share(withTokens)).characters[0]?.humTokens).toBe(4)
        // A link made before Hum tokens: no Hum token field on the hero.
        const { humTokens: _hum, ...before } = hero
        const old = { ...campaign, characters: [before] } as unknown as Campaign
        expect((await shareOld(old)).characters[0]).toEqual({ ...hero, humTokens: 0 })
    })

    it('keeps the Sheik stance of Dora, and opens an old link on Vulnerable', async () => {
        const dora = charMap.get(CharacterName.Dora)
        if (!dora) throw new Error('Not in the roster')
        const campaign = createCampaign('Lost Stories', [characterFromTemplate(dora)])
        const [hero] = campaign.characters
        if (!hero) throw new Error('No hero')
        const withStance = { ...campaign, characters: [{ ...hero, sheikStance: 'Aggressive' }] }
        expect((await share(withStance as Campaign)).characters[0]?.sheikStance).toBe('Aggressive')
        // A link made before the Sheik stance: no stance field on the hero.
        const { sheikStance: _stance, ...before } = hero
        const old = { ...campaign, characters: [before] } as unknown as Campaign
        expect((await shareOld(old)).characters[0]).toEqual({ ...hero, sheikStance: 'Vulnerable' })
    })

    it('keeps the guards of a Warlord, and opens an old link with 2 guards at 5', async () => {
        const ulf = charMap.get(CharacterName.Ulf)
        if (!ulf) throw new Error('Not in the roster')
        const campaign = createCampaign('Wildland', [characterFromTemplate(ulf)])
        const [hero] = campaign.characters
        if (!hero) throw new Error('No hero')
        const guards = [
            { health: 0, exhausted: true },
            { health: 3, exhausted: true }
        ]
        const withGuards = { ...campaign, characters: [{ ...hero, guards }] }
        expect((await share(withGuards)).characters[0]?.guards).toEqual(guards)
        // A link made before guards: no guard field on the hero.
        const { guards: _guards, ...before } = hero
        const old = { ...campaign, characters: [before] } as unknown as Campaign
        expect((await shareOld(old)).characters[0]).toEqual(hero)
        expect(hero.guards).toEqual([
            { health: 5, exhausted: false },
            { health: 5, exhausted: false }
        ])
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
        expect(await encodeShare(played())).toMatch(/^2\.[A-Za-z0-9_-]+$/)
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
            ['characters outside base64url', '1.eJz+LSM3/JyQcABiwCFQ=='],
            ['bytes that are not deflate', '1.AQIDBAUGBwgJ']
        ])('%s', async (_name, payload) => {
            await expect(decodeShare(payload)).rejects.toThrow(damaged)
        })

        it.each(['3.eJzLSM3JyQcABiwCFQ', '9.', '10.abc'])(
            'a link of a format this app does not know (%s): it needs a newer version',
            async (payload) => {
                await expect(decodeShare(payload)).rejects.toThrow(
                    'This link needs a newer version of the app.'
                )
            }
        )

        it('a truncated link of format 1', async () => {
            const payload = formatOneFixture.trim()
            await expect(decodeShare(payload.slice(0, -12))).rejects.toThrow(damaged)
        })

        it('data after the end of the compressed campaign', async () => {
            const payload = await encodeShare(played())
            await expect(decodeShare(`${payload}AAAA`)).rejects.toThrow(damaged)
            await expect(decodeShare(`${formatOneFixture.trim()}AAAA`)).rejects.toThrow(damaged)
        })

        it('a link with a changed character (the checksum of deflate)', async () => {
            const payload = await encodeShare(everyFeatureCampaign())
            const middle = Math.floor(payload.length / 2)
            const changed = `${payload.slice(0, middle)}${payload[middle] === 'A' ? 'B' : 'A'}${payload.slice(middle + 1)}`
            await expect(decodeShare(changed)).rejects.toThrow(damaged)
        })

        it('a link of format 2 that is not JSON', async () => {
            const payload = await payloadOf(new TextEncoder().encode('{nope'), 'deflate', '2.')
            await expect(decodeShare(payload)).rejects.toThrow(damaged)
        })

        it('a link of format 2 whose ids unpack to more than the limit', async () => {
            // 300,000 id tokens: 1.5 MB packed, under the limit; 11 MB with fresh ids.
            const tokens = new TextEncoder().encode(`[${Array(300_000).fill('"~0"').join(',')}]`)
            const payload = await payloadOf(tokens, 'deflate', '2.')
            expect(payload.length).toBeLessThan(20_000)
            const refused = decodeShare(payload)
            await expect(refused).rejects.toThrow(damaged)
            // Refused at the token cap, before the ids are built, not at the size cap after.
            await expect(refused).rejects.toHaveProperty('cause.message', 'Too many ids.')
        })

        it('text that is not UTF-8', async () => {
            await expect(
                decodeShare(await payloadOf(new Uint8Array([0xff, 0xfe, 0xfd])))
            ).rejects.toThrow(damaged)
        })

        it.each(['1.', '2.'])(
            'a payload of format %s that unpacks to more than the limit (a compression bomb)',
            async (version) => {
                const bomb = await payloadOf(
                    new Uint8Array(3 * 1024 * 1024).fill(32),
                    'deflate',
                    version
                )
                expect(bomb.length).toBeLessThan(10_000)
                await expect(decodeShare(bomb)).rejects.toThrow(damaged)
            }
        )

        it('a compression bomb stops being unpacked at the limit, not at its end', async () => {
            // A stand-in with the backpressure of the standard (a TransformStream): each input byte
            // unpacks to 1 KB, so 12 KB of input would give 12 MB, 6 times the limit.
            let consumed = 0
            class Inflate extends TransformStream<Uint8Array, Uint8Array> {
                constructor() {
                    super({
                        transform(chunk, controller) {
                            consumed += chunk.byteLength
                            for (let kb = 0; kb < chunk.byteLength; kb += 64)
                                controller.enqueue(new Uint8Array(64 * 1024))
                        }
                    })
                }
            }
            vi.stubGlobal('DecompressionStream', Inflate)
            const payload = `1.${'A'.repeat(16_000)}`
            await expect(decodeShare(payload)).rejects.toThrow(damaged)
            // The input stops a few slices after the limit, far from its 12,000 bytes.
            expect(consumed).toBeGreaterThan(2048)
            expect(consumed).toBeLessThan(4096)
        })

        it.each([
            ['2', () => encodeShare(played())],
            ['1', () => formatOneLink(played())]
        ])(
            'a payload of format %s longer than any real link, refused before any decompression',
            async (_format, encode) => {
                const payload = await encode()
                const decompress = vi.spyOn(globalThis, 'DecompressionStream')
                await expect(
                    decodeShare(`${payload}${'A'.repeat(20_001 - payload.length)}`)
                ).rejects.toThrow(damaged)
                expect(decompress).not.toHaveBeenCalled()
                await expect(decodeShare(payload)).resolves.toContain('Winter of Giants')
                expect(decompress).toHaveBeenCalledTimes(1)
            }
        )

        it('a __proto__ key does not reach the prototype of objects', async () => {
            const raw = await decodeShare(
                await payloadOf(
                    new TextEncoder().encode(
                        '{"__proto__":{"polluted":true},"name":"Proto","characters":[]}'
                    )
                )
            )
            const campaign = parseShared(raw, [])
            expect(campaign.name).toBe('Proto')
            expect(({} as Record<string, unknown>)['polluted']).toBeUndefined()
            expect(Object.getPrototypeOf(campaign)).toBe(Object.prototype)
        })

        it('a __proto__ key of a link of format 2 does not reach the prototype of objects', async () => {
            const raw = await decodeShare(
                await payloadOf(
                    new TextEncoder().encode(
                        // Long keys stay long in format 2.
                        '{"__proto__":{"polluted":true},"name":"Proto","characters":[]}'
                    ),
                    'deflate',
                    '2.'
                )
            )
            const campaign = parseShared(raw, [])
            expect(campaign.name).toBe('Proto')
            expect(({} as Record<string, unknown>)['polluted']).toBeUndefined()
            expect(Object.getPrototypeOf(campaign)).toBe(Object.prototype)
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

        it('no campaign', async () => {
            const raw = await decodeShare(await payloadOf(new TextEncoder().encode('[]')))
            expect(() => parseShared(raw, [])).toThrow('A share link holds one campaign.')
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
