/**
 * Share links: a campaign compressed into the hash of the app address, so no server receives it.
 * The payload is the format version, then the campaign as JSON, compressed with deflate (zlib,
 * RFC 1950, with its checksum) and written in base64url (RFC 4648, section 5, no padding).
 * - Format 1 (`1.`, ADR 0002): the JSON of the campaign as it is saved.
 * - Format 2 (`2.`, ADR 0003): the same campaign in a shorter shape (share-format-2.ts). New links
 *   use it; links of format 1 keep opening.
 * Opening a link imports the campaign through the validation of a JSON import (parseImport).
 *
 * Compression Streams: https://compression.spec.whatwg.org/ (a truncated input or data after the
 * end of the compressed stream is a TypeError) and
 * https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream (Baseline since May 2023).
 */
import { newId } from '../domain/campaign'
import type { Campaign } from '../types'
import { packCampaign, unpackCampaign, type Json } from './share-format-2'
import { INVALID_JSON, NO_CAMPAIGN, parseCampaign, parseImport } from './storage'

const FORMAT_1 = '1.'
const FORMAT_2 = '2.'
const FORMAT: CompressionFormat = 'deflate'

/** The route of a share link, after the hash. */
export const SHARE_ROUTE = '/share'

/**
 * Longer than any real campaign link (a QR code holds at most 2,953 bytes): a longer payload is
 * refused before any work.
 */
const MAX_PAYLOAD_LENGTH = 20_000

/** The most bytes a payload may unpack to, so a small link cannot fill the memory. */
const MAX_JSON_BYTES = 2 * 1024 * 1024

export const DAMAGED_LINK = 'This link is damaged or incomplete.'
/** A payload with a format version this app does not know: a later version of the app made it. */
export const NEWER_LINK = 'This link needs a newer version of the app.'
const ONE_CAMPAIGN = 'A share link holds one campaign.'

/**
 * The campaign as a link shares it: the draw log of each hero and the undo steps stay on this
 * device. The luck stats live apart from the log, so they go with the campaign.
 */
const shared = (campaign: Campaign): Campaign => ({
    ...campaign,
    undo: [],
    characters: campaign.characters.map((hero) => ({ ...hero, log: [] }))
})

/** The size of each write to a stream: a cancel on the readable side stops the next write. */
const WRITE_SLICE = 1024

/** Runs bytes through a compression or decompression stream, with a cap on the output size. */
const transform = async (
    bytes: Uint8Array<ArrayBuffer>,
    stream: CompressionStream | DecompressionStream,
    maxBytes = Infinity
): Promise<Uint8Array> => {
    const writer = stream.writable.getWriter()
    // Small slices, each awaited: once the reader below cancels at the cap, the stream errors,
    // the next write rejects and the rest of the input is never unpacked.
    void (async () => {
        try {
            for (let index = 0; index < bytes.length; index += WRITE_SLICE)
                await writer.write(bytes.subarray(index, index + WRITE_SLICE))
            await writer.close()
        } catch {
            // A stream error also shows on the readable side, read below; a cancel is ours.
        }
    })()
    const reader = stream.readable.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > maxBytes) {
            await reader.cancel().catch(() => undefined)
            throw new Error('Too much data.')
        }
        chunks.push(value)
    }
    const result = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
        result.set(chunk, offset)
        offset += chunk.byteLength
    }
    return result
}

const toBase64Url = (bytes: Uint8Array): string => {
    let binary = ''
    // In slices: String.fromCharCode takes a limited number of arguments.
    for (let index = 0; index < bytes.length; index += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> => {
    // A length of 4n + 1 is never valid base64.
    if (!/^[A-Za-z0-9_-]+$/.test(text) || text.length % 4 === 1) throw new Error('Not base64url.')
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index)
    return bytes
}

/** A fresh id for each id token of a link of format 2, the same id for the same token. */
const freshIds = (): ((token: string) => string) => {
    const ids = new Map<string, string>()
    return (token) => {
        const id = ids.get(token) ?? newId()
        ids.set(token, id)
        return id
    }
}

const compressed = async (json: string): Promise<string> =>
    toBase64Url(await transform(new TextEncoder().encode(json), new CompressionStream(FORMAT)))

/**
 * The campaign as an import reads it, with each id replaced by its place among the ids of the
 * campaign (`id` fields below the campaign), wherever the id shows: two imports compare equal
 * apart from ids when their ids are the same and refer to the same things. The id of the
 * campaign is compared as it is.
 */
const apartFromIds = (campaign: Campaign): string => {
    const places = new Map<string, number>()
    const collect = (value: unknown, root: boolean) => {
        if (Array.isArray(value)) for (const item of value) collect(item, false)
        else if (typeof value === 'object' && value !== null)
            for (const [key, item] of Object.entries(value)) {
                if (key === 'id' && !root && typeof item === 'string' && !places.has(item))
                    places.set(item, places.size)
                collect(item, false)
            }
    }
    collect(campaign, true)
    return JSON.stringify(campaign, (_key, value: unknown) => {
        if (typeof value !== 'string') return value
        const place = places.get(value)
        // An object: no text of the campaign can look the same.
        return place === undefined ? value : { id: place }
    })
}

/**
 * The JSON of the campaign in format 2, or null when format 2 would not import it as format 1
 * does: the packed campaign is unpacked with fresh ids and both are read as an import reads them.
 * They must be equal apart from ids, or the link stays in format 1. A text equal to an id of the
 * campaign is such a case (no reference changes, but the check cannot tell).
 */
const packed = (json: string): string | null => {
    try {
        const packedJson = JSON.stringify(packCampaign(JSON.parse(json) as Json))
        const unpacked = unpackCampaign(JSON.parse(packedJson) as Json, freshIds())
        const expected = apartFromIds(parseCampaign(JSON.parse(json)))
        return apartFromIds(parseCampaign(unpacked)) === expected ? packedJson : null
    } catch {
        return null
    }
}

/** The payload of a share link of this campaign: the part after `#/share/`. */
export const encodeShare = async (campaign: Campaign): Promise<string> => {
    const json = JSON.stringify(shared(campaign))
    const short = packed(json)
    return short === null
        ? `${FORMAT_1}${await compressed(json)}`
        : `${FORMAT_2}${await compressed(short)}`
}

/**
 * The JSON a payload holds, in the shape of format 1. A payload of format 2 gets a fresh id for
 * each of its id tokens. A payload with an unknown format version throws NEWER_LINK, and a
 * payload that is not a whole share link throws DAMAGED_LINK. Both formats have the same caps:
 * the payload length, and the size of the JSON once unpacked.
 */
export const decodeShare = async (payload: string): Promise<string> => {
    const format = [FORMAT_1, FORMAT_2].find((prefix) => payload.startsWith(prefix))
    if (format === undefined && /^\d+\./.test(payload)) throw new Error(NEWER_LINK)
    try {
        if (format === undefined || payload.length > MAX_PAYLOAD_LENGTH)
            throw new Error('Not a share payload.')
        const bytes = fromBase64Url(payload.slice(format.length))
        const json = new TextDecoder('utf-8', { fatal: true }).decode(
            await transform(bytes, new DecompressionStream(FORMAT), MAX_JSON_BYTES)
        )
        if (format === FORMAT_1) return json
        // Format 2: the long keys and fresh ids make the JSON longer, under the same cap.
        const unpacked = JSON.stringify(unpackCampaign(JSON.parse(json) as Json, freshIds()))
        if (new TextEncoder().encode(unpacked).byteLength > MAX_JSON_BYTES)
            throw new Error('Too much data.')
        return unpacked
    } catch (error) {
        throw new Error(DAMAGED_LINK, { cause: error })
    }
}

/**
 * The campaign of a decoded link, through the validation of a JSON import: a campaign whose id is
 * in use gets a new id and name, so an import never replaces a campaign.
 */
export const parseShared = (raw: string, existingIds: string[]): Campaign => {
    let campaigns: Campaign[]
    try {
        campaigns = parseImport(raw, existingIds)
    } catch (error) {
        // The words of parseImport speak of a file: a link that is not JSON is a damaged link.
        // Its other messages (a missing name, invalid runes) say what is wrong and stay.
        if (error instanceof Error && error.message === INVALID_JSON)
            throw new Error(DAMAGED_LINK, { cause: error })
        if (error instanceof Error && error.message === NO_CAMPAIGN)
            throw new Error(ONE_CAMPAIGN, { cause: error })
        throw error
    }
    const [campaign] = campaigns
    if (!campaign || campaigns.length !== 1) throw new Error(ONE_CAMPAIGN)
    return campaign
}

/** The share link of a payload, from the address of the app (any route of the app). */
export const shareUrl = (href: string, payload: string): string =>
    `${href.split('#')[0] ?? href}#${SHARE_ROUTE}/${payload}`
