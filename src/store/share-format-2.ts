/**
 * Format 2 of a share link (ADR 0003): the JSON of the campaign in a shorter shape, before the
 * compression. Three changes, each undone on import:
 * - The ids of the campaign (random UUIDs, which do not compress) become short tokens: `~` and a
 *   number. Every place that holds an id or a reference to one gets the same token, and the
 *   import gives each token a fresh id. The id of the campaign stays, so a link of a campaign
 *   already on the device imports as a new campaign, as in format 1. A text that starts with `~`
 *   gets one more `~`.
 * - The keys of the objects become short keys from a fixed table (SHARE_KEYS).
 * - Values that the import rebuilds are left out: the draw logs and undo steps (empty in a link),
 *   rune counts and luck counts at 0, feats with no name of their own at Level I, guards at full
 *   health and refreshed, Hexes all in the pool.
 * share.ts checks each packed campaign against the format 1 import before it uses format 2.
 */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
type JsonObject = Record<string, Json>

/**
 * The keys of the saved campaign, the most frequent first: each gets a short key from its place
 * in the list. Append only: a link made by one version of the app must open in every later one,
 * so a key never moves and never leaves. A key that is not in the list stays as it is.
 */
export const SHARE_KEYS: readonly string[] = [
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
    'fromMap',
    'sheikStance',
    'rotTokens',
    'companions',
    'used',
    'hexes',
    'first',
    'second',
    'token',
    'bonusRunes',
    'thornrootTokens',
    'thornBeast',
    'battlecry',
    'uses'
]

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** A short text for a number: 1 character up to 61, then 2 characters. */
const shortText = (index: number): string =>
    index < DIGITS.length
        ? (DIGITS[index] ?? '')
        : `${DIGITS[Math.floor(index / DIGITS.length) - 1] ?? ''}${DIGITS[index % DIGITS.length] ?? ''}`

const SHORT_KEYS = new Map(SHARE_KEYS.map((key, index) => [key, shortText(index)]))
const LONG_KEYS = new Map(SHARE_KEYS.map((key, index) => [shortText(index), key]))

/** The sign of an id token. A text that starts with it gets one more. */
const TOKEN = '~'

/** The keys whose text, or list of texts, refers to ids of the campaign. */
const REFERENCE_KEYS = new Set([
    'id',
    'characterId',
    'kindId',
    'activeCharacterId',
    'heroes',
    'usedItems'
])

const isObject = (value: Json | undefined): value is JsonObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

/** The objects of a list, each changed by `change`; other values stay. */
const eachObject = (
    value: Json | undefined,
    change: (item: JsonObject) => Json
): Json | undefined =>
    Array.isArray(value) ? value.map((item) => (isObject(item) ? change(item) : item)) : value

/** An object without the keys whose value is undefined. */
const defined = (object: Record<string, Json | undefined>): JsonObject =>
    Object.fromEntries(
        Object.entries(object).filter((entry): entry is [string, Json] => entry[1] !== undefined)
    )

/** The runes of a list with a count other than 0. */
const nonZeroRunes = (value: Json | undefined): Json | undefined =>
    Array.isArray(value) ? value.filter((rune) => !(isObject(rune) && rune['count'] === 0)) : value

/** A tally without its counts at 0. */
const nonZeroTally = (value: Json | undefined): Json | undefined =>
    isObject(value)
        ? Object.fromEntries(Object.entries(value).filter(([, count]) => count !== 0))
        : value

const isDefaultFeat = (feat: JsonObject): boolean =>
    Object.keys(feat).length === 3 &&
    typeof feat['slot'] === 'string' &&
    feat['customName'] === null &&
    feat['level'] === 'I'

const isDefaultGuards = (value: Json | undefined): boolean =>
    Array.isArray(value) &&
    value.length === 2 &&
    value.every(
        (guard) =>
            isObject(guard) &&
            Object.keys(guard).length === 2 &&
            guard['health'] === 5 &&
            guard['exhausted'] === false
    )

const isDefaultHexes = (value: Json | undefined): boolean =>
    isObject(value) &&
    ['first', 'second', 'revealed'].every((key) => {
        const list = value[key]
        return Array.isArray(list) && list.length === 0
    }) &&
    value['bonusRunes'] === 0 &&
    (value['battlecry'] === undefined || value['battlecry'] === false)

const compactHero = (hero: JsonObject): JsonObject => {
    const { log: _log, guards, hexes, luck, progress, companions, thornrootTokens, ...rest } = hero
    return defined({
        ...rest,
        runes: nonZeroRunes(hero['runes']),
        gained: nonZeroRunes(hero['gained']),
        luck: isObject(luck)
            ? defined({
                  ...luck,
                  drawn: nonZeroTally(luck['drawn']),
                  expected: nonZeroTally(luck['expected'])
              })
            : luck,
        progress: isObject(progress)
            ? defined({
                  ...progress,
                  feats: Array.isArray(progress['feats'])
                      ? progress['feats'].filter((feat) => !(isObject(feat) && isDefaultFeat(feat)))
                      : progress['feats']
              })
            : progress,
        guards: isDefaultGuards(guards) ? undefined : guards,
        companions: Array.isArray(companions) && companions.length === 0 ? undefined : companions,
        hexes: isDefaultHexes(hexes) ? undefined : hexes,
        thornrootTokens: thornrootTokens === 0 ? undefined : thornrootTokens
    })
}

/** The campaign without the values the import rebuilds. */
const compact = (campaign: JsonObject): JsonObject => {
    const { undo: _undo, thornBeast, ...rest } = campaign
    return defined({
        ...rest,
        thornBeast: thornBeast === false ? undefined : thornBeast,
        characters: eachObject(campaign['characters'], compactHero)
    })
}

/** The texts at the keys of REFERENCE_KEYS: ids, or references to ids. */
const referencesOf = (value: Json, key: string | null): string[] => {
    if (typeof value === 'string') return key !== null && REFERENCE_KEYS.has(key) ? [value] : []
    if (Array.isArray(value)) return value.flatMap((item) => referencesOf(item, key))
    if (isObject(value))
        return Object.entries(value).flatMap(([name, item]) => referencesOf(item, name))
    return []
}

const escaped = (text: string): string => (text.startsWith(TOKEN) ? `${TOKEN}${text}` : text)

/**
 * The campaign of a link in format 2, from the JSON of the campaign as format 1 holds it. Throws
 * when a key of the campaign is not in SHARE_KEYS and is the short key of another one.
 */
export const packCampaign = (campaign: Json): Json => {
    if (!isObject(campaign)) throw new Error('A campaign is an object.')
    const { id: campaignId, ...rest } = compact(campaign)
    const tokens = new Map<string, string>()
    for (const id of referencesOf(rest, null))
        if (!tokens.has(id)) tokens.set(id, `${TOKEN}${shortText(tokens.size)}`)
    const pack = (value: Json, key: string | null): Json => {
        if (typeof value === 'string') {
            const token = key !== null && REFERENCE_KEYS.has(key) ? tokens.get(value) : undefined
            return token ?? escaped(value)
        }
        if (Array.isArray(value)) return value.map((item) => pack(item, key))
        if (!isObject(value)) return value
        return Object.fromEntries(
            Object.entries(value).map(([name, item]) => {
                if (!SHORT_KEYS.has(name) && LONG_KEYS.has(name))
                    throw new Error(`The key ${name} is a short key.`)
                return [SHORT_KEYS.get(name) ?? name, pack(item, name)]
            })
        )
    }
    // The id of the campaign stays as it is, first, as in format 1.
    const packed = pack(rest, null) as JsonObject
    return campaignId === undefined
        ? packed
        : { [SHORT_KEYS.get('id') ?? 'id']: pack(campaignId, null), ...packed }
}

/**
 * The most id tokens a link of format 2 may hold, counting each use: more than 500 times the 33
 * of the campaign with every feature of the tests. Each token becomes a 36-character id, so a
 * small link of tokens alone could unpack to megabytes: past this count it is refused at once.
 */
export const MAX_ID_TOKENS = 20_000

export const TOO_MANY_IDS = 'Too many ids.'

/**
 * The JSON of the campaign of a link in format 2, in the shape of format 1: long keys, and an id
 * from `idOf` for each token (the same id for the same token). The import then rebuilds the
 * values that the link leaves out and validates the whole campaign. Throws TOO_MANY_IDS past
 * MAX_ID_TOKENS tokens.
 */
export const unpackCampaign = (value: Json, idOf: (token: string) => string): Json => {
    let tokens = 0
    const unpack = (item: Json): Json => {
        if (typeof item === 'string') {
            if (item.startsWith(`${TOKEN}${TOKEN}`)) return item.slice(TOKEN.length)
            if (!item.startsWith(TOKEN)) return item
            if (++tokens > MAX_ID_TOKENS) throw new Error(TOO_MANY_IDS)
            return idOf(item.slice(TOKEN.length))
        }
        if (Array.isArray(item)) return item.map(unpack)
        if (!isObject(item)) return item
        // fromEntries defines own keys: a "__proto__" key stays a key, as in JSON.parse.
        return Object.fromEntries(
            Object.entries(item).map(([key, child]) => [LONG_KEYS.get(key) ?? key, unpack(child)])
        )
    }
    return unpack(value)
}
