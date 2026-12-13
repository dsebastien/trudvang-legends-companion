/**
 * Share links: a campaign compressed into the hash of the app address, so no server receives it.
 * The payload is `1.` (the format version) then the campaign as JSON, compressed with deflate
 * (zlib, RFC 1950, with its checksum) and written in base64url (RFC 4648, section 5, no padding).
 * Opening a link imports the campaign through the validation of a JSON import (parseImport).
 *
 * Compression Streams: https://compression.spec.whatwg.org/ (a truncated input or data after the
 * end of the compressed stream is a TypeError) and
 * https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream (Baseline since May 2023).
 */
import type { Campaign } from '../types'
import { parseImport } from './storage'

const VERSION_PREFIX = '1.'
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

/** The payload of a share link of this campaign: the part after `#/share/`. */
export const encodeShare = async (campaign: Campaign): Promise<string> => {
    const json = new TextEncoder().encode(JSON.stringify(shared(campaign)))
    return `${VERSION_PREFIX}${toBase64Url(await transform(json, new CompressionStream(FORMAT)))}`
}

/** The JSON a payload holds. A payload that is not a whole share link throws DAMAGED_LINK. */
export const decodeShare = async (payload: string): Promise<string> => {
    try {
        if (!payload.startsWith(VERSION_PREFIX) || payload.length > MAX_PAYLOAD_LENGTH)
            throw new Error('Not a share payload.')
        const bytes = fromBase64Url(payload.slice(VERSION_PREFIX.length))
        const json = await transform(bytes, new DecompressionStream(FORMAT), MAX_JSON_BYTES)
        return new TextDecoder('utf-8', { fatal: true }).decode(json)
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
        if (error instanceof Error && error.message === 'The file is not valid JSON.')
            throw new Error(DAMAGED_LINK, { cause: error })
        if (error instanceof Error && error.message === 'The file holds no campaign.')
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
