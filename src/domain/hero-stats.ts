import { HERO_FEATS, type FeatCard, type HeroFeats } from '../data/feats'
import { HERO_MAX_HEALTH } from '../data/health'
import { Box, RuneType } from '../enums'
import { DEFAULT_CHARACTERS, runeOrder } from '../k'
import type { Character, FeatLevel } from '../types'

/*
 * The numbers of the Heroes page, computed from the catalog: the roster (src/k.ts), the max
 * health, and the 4 feats of each hero. The class feats, the Ultimates, the items and the story
 * cards are out: the class feats are the same for every hero of a class.
 */

export const HERO_LEVELS: readonly FeatLevel[] = ['I', 'II', 'Legendary']

/** The runes of the columns of the table, in the order of the app. */
export const SHARE_RUNES: readonly RuneType[] = runeOrder

/** What the table counts for a hero at one level, and what "Strong at" can name. */
export type Measure = 'damage' | 'block' | 'health' | 'healing' | 'chronicle' | 'fast'

/** The order of the measures: it breaks the ties of "Strong at". */
export const MEASURES: readonly Measure[] = [
    'damage',
    'block',
    'health',
    'healing',
    'chronicle',
    'fast'
]

export type HeroRole = 'damage' | 'defense' | 'support'

/** The order of the roles: it breaks the ties between 2 equal scores. */
export const ROLES: readonly HeroRole[] = ['damage', 'defense', 'support']

export type RoleScores = Record<HeroRole, number>

export type HeroStats = {
    maxHealth: number
    /** The share of each rune type in the starting bag, from 0 to 1. */
    shares: Record<RuneType, number>
    damage: number
    block: number
    fast: number
    healing: number
    chronicle: number
    /** Each score scaled from 0 (the lowest hero of the roster with data) to 1 (the highest). */
    scores: RoleScores
    role: HeroRole
    /** The overall score, from 0 to the sum of the weights: see `overallOf`. */
    overall: number
    /** The overall rank among the heroes scaled over: 1 is the best, equal scores share a rank. */
    rank: number
    /** At most 2 phrases: the measures where the hero ranks best among the heroes scaled over. */
    strongAt: string[]
}

/** One row of the table. `stats` is null for a hero with no card data: "no data". */
export type HeroRow = {
    name: Character['name']
    box: Box
    heroClass: string | null
    stats: HeroStats | null
}

/*
 * The standard wordings of the catalog. A gain of health reads "gain N health", "+N health", "N
 * more health" or "Heal ... by N". A gain of Chronicle points reads "gain N Chronicle points",
 * "+N Chronicle points", "for N Chronicle points" (a trade) or "pays N Chronicle points". A cost
 * ("2 Chronicle points: ...", "Lose 1 health") and a Chronicle token are not a gain of points.
 */
const HEALING = /\bgains? \d+ health\b|\+\d+ health\b|\b\d+ more health\b|\bheal\b/i
const CHRONICLE =
    /\bgains? \d+ Chronicle points?\b|\+\d+ Chronicle points?\b|\bfor \d+ Chronicle points?\b|\bpays \d+ Chronicle points?\b|\band \d+ Chronicle points?\b|^\d+ Chronicle points? per\b|\bgives? [^:]*?\b\d+ Chronicle points?\b/i

const linesOf = (card: FeatCard): readonly string[] => card.values?.effects ?? []

/** The card gains health: any of its effect lines has the standard wording. */
export const heals = (card: FeatCard): boolean => linesOf(card).some((line) => HEALING.test(line))

/** The card gains Chronicle points: any of its effect lines has the standard wording. */
export const givesChronicle = (card: FeatCard): boolean =>
    linesOf(card).some((line) => CHRONICLE.test(line))

/** The damage of a card, times the number of times it is dealt, and its block. */
export const damageOf = (card: FeatCard): number =>
    (card.values?.damage ?? 0) * (card.values?.times ?? 1)

export const blockOf = (card: FeatCard): number => card.values?.block ?? 0

type Raw = {
    maxHealth: number
    shares: Record<RuneType, number>
    damage: number
    block: number
    fast: number
    healing: number
    chronicle: number
}

/** The data the numbers come from. A test gives its own, to show a hero with no data. */
export type HeroCatalog = {
    roster: readonly Character[]
    health: Partial<Record<Character['name'], number>>
    feats: Partial<Record<Character['name'], HeroFeats>>
}

const CATALOG: HeroCatalog = {
    roster: DEFAULT_CHARACTERS,
    health: HERO_MAX_HEALTH,
    feats: HERO_FEATS
}

const rawStats = (hero: Character, level: FeatLevel, catalog: HeroCatalog): Raw | null => {
    const maxHealth = catalog.health[hero.name]
    const feats = catalog.feats[hero.name]?.feats
    if (maxHealth === undefined || !hero.runes || !feats || feats.length === 0) return null
    const cards: FeatCard[] = []
    for (const feat of feats) {
        if (!feat) return null
        cards.push(feat[level])
    }
    const total = hero.runes.reduce((sum, rune) => sum + rune.count, 0)
    const shares = Object.fromEntries(
        Object.values(RuneType).map((type) => [
            type,
            total === 0 ? 0 : (hero.runes?.find((rune) => rune.type === type)?.count ?? 0) / total
        ])
    ) as Record<RuneType, number>
    return {
        maxHealth,
        shares,
        damage: sum(cards.map(damageOf)),
        block: sum(cards.map(blockOf)),
        fast: cards.filter((card) => card.values?.fast === true).length,
        healing: cards.filter(heals).length,
        chronicle: cards.filter(givesChronicle).length
    }
}

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0)

/** The scores of the role, before scaling. */
const rawScores = (raw: Raw): RoleScores => ({
    damage: raw.damage,
    defense: raw.block + raw.maxHealth,
    support: raw.healing + raw.chronicle + raw.fast
})

const scaler = (values: readonly number[]): ((value: number) => number) => {
    const low = Math.min(...values)
    const high = Math.max(...values)
    return (value) => (high === low ? 0 : (value - low) / (high - low))
}

/** The role is the largest score; the order damage, defense, support breaks a tie. */
export const roleOf = (scores: RoleScores): HeroRole => {
    let best: HeroRole = 'damage'
    for (const role of ROLES) if (scores[role] > scores[best]) best = role
    return best
}

const TOP: Record<Measure, string> = {
    damage: 'most damage',
    block: 'most block',
    health: 'most health',
    healing: 'most healing',
    chronicle: 'most Chronicle points',
    fast: 'most Fast cards'
}

const HIGH: Record<Measure, string> = {
    damage: 'high damage',
    block: 'high block',
    health: 'high health',
    healing: 'much healing',
    chronicle: 'many Chronicle points',
    fast: 'many Fast cards'
}

const valueOf = (raw: Raw, measure: Measure): number =>
    measure === 'health' ? raw.maxHealth : raw[measure]

/**
 * The 2 measures where the hero ranks best among the heroes scaled over, in plain words. A rank is 1 plus the
 * number of heroes with a larger value, so the heroes that tie share a rank. "Most" needs the top
 * value shared by at most 3 heroes. "High" needs a place in the top quarter of the roster. A
 * measure the hero shares with more than a quarter of the roster, and a measure at 0, is not
 * named. The measure order breaks the ties between 2 ranks.
 */
const strongAtOf = (raw: Raw, all: readonly Raw[]): string[] => {
    const quarter = all.length / 4
    return MEASURES.flatMap((measure) => {
        const value = valueOf(raw, measure)
        if (value <= 0) return []
        const rank = 1 + all.filter((other) => valueOf(other, measure) > value).length
        const sharing = all.filter((other) => valueOf(other, measure) === value).length
        if (sharing > quarter) return []
        if (rank === 1 && sharing <= 3) return [{ phrase: TOP[measure], rank }]
        return rank <= quarter ? [{ phrase: HIGH[measure], rank }] : []
    })
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 2)
        .map(({ phrase }) => phrase)
}

/**
 * The weights of the overall score. Damage and block count double: they are what a hero does and
 * what a hero stops. Max health and the 3 support counts count once. The rune shares are out: a
 * rune type is neither better nor worse.
 */
export const OVERALL_WEIGHTS: Readonly<Record<Measure, number>> = {
    damage: 2,
    block: 2,
    health: 1,
    healing: 1,
    chronicle: 1,
    fast: 1
}

/** The overall score: the measures, each scaled from 0 to 1 over the roster, times the weights. */
export const overallOf = (scaled: Record<Measure, number>): number =>
    // Rounded to 9 decimals, so that equal scores reached from different measures are equal.
    Math.round(
        MEASURES.reduce((total, measure) => total + OVERALL_WEIGHTS[measure] * scaled[measure], 0) *
            1e9
    ) / 1e9

/** The heroes of the chosen boxes, in the order of the roster. */
export const heroesOfBoxes = (
    boxes: readonly Box[],
    roster: readonly Character[] = CATALOG.roster
): Character[] => roster.filter((hero) => boxes.includes(hero.box))

/**
 * The rows of the table at one level, in the order of `heroes`. The scaled scores and "Strong at"
 * rank the heroes of that list only (the roster of the catalog when none is given).
 */
export const heroRows = (
    level: FeatLevel,
    catalog: HeroCatalog = CATALOG,
    heroes: readonly Character[] = catalog.roster
): HeroRow[] => {
    const raws = heroes.map((hero) => rawStats(hero, level, catalog))
    const known = raws.filter((raw): raw is Raw => raw !== null)
    const scale = {
        damage: scaler(known.map((raw) => rawScores(raw).damage)),
        defense: scaler(known.map((raw) => rawScores(raw).defense)),
        support: scaler(known.map((raw) => rawScores(raw).support))
    }
    const measureScale = Object.fromEntries(
        MEASURES.map((measure) => [measure, scaler(known.map((raw) => valueOf(raw, measure)))])
    ) as Record<Measure, (value: number) => number>
    const overallOfRaw = (raw: Raw): number =>
        overallOf(
            Object.fromEntries(
                MEASURES.map((measure) => [measure, measureScale[measure](valueOf(raw, measure))])
            ) as Record<Measure, number>
        )
    const overalls = known.map(overallOfRaw)
    return heroes.map((hero, index): HeroRow => {
        const raw = raws[index]
        const base = { name: hero.name, box: hero.box, heroClass: hero.heroClass }
        if (!raw) return { ...base, stats: null }
        const own = rawScores(raw)
        const scores: RoleScores = {
            damage: scale.damage(own.damage),
            defense: scale.defense(own.defense),
            support: scale.support(own.support)
        }
        const overall = overallOfRaw(raw)
        return {
            ...base,
            stats: {
                ...raw,
                scores,
                role: roleOf(scores),
                overall,
                rank: 1 + overalls.filter((other) => other > overall).length,
                strongAt: strongAtOf(raw, known)
            }
        }
    })
}

export type SortKey =
    | 'hero'
    | 'class'
    | 'box'
    | 'health'
    | 'damage'
    | 'block'
    | 'fast'
    | 'healing'
    | 'chronicle'
    | 'role'
    | 'rank'
    | 'strongAt'
    | `share-${RuneType}`

export type SortDirection = 'ascending' | 'descending'

/** A column that sorts as text: its first click goes from A to Z. The others go from high to low. */
export const isTextKey = (key: SortKey): boolean =>
    key === 'hero' || key === 'class' || key === 'box' || key === 'role' || key === 'strongAt'

const numberOf = (row: HeroRow & { stats: HeroStats }, key: SortKey): number => {
    const { stats } = row
    const rune = SHARE_RUNES.find((type) => `share-${type}` === key)
    if (rune) return stats.shares[rune]
    if (key === 'health') return stats.maxHealth
    if (key === 'rank') return stats.rank
    if (key === 'damage' || key === 'block' || key === 'fast') return stats[key]
    if (key === 'healing' || key === 'chronicle') return stats[key]
    return 0
}

const textOf = (row: HeroRow & { stats: HeroStats }, key: SortKey): string => {
    if (key === 'hero') return row.name
    if (key === 'class') return row.heroClass ?? ''
    if (key === 'box') return String(Object.values(Box).indexOf(row.box)).padStart(2, '0')
    if (key === 'role') return String(ROLES.indexOf(row.stats.role))
    return row.stats.strongAt.join(', ')
}

/**
 * The rows sorted on a column, both ways. The sort is stable (equal rows keep the order of the
 * roster) and a hero with no data stays at the end whatever the direction. The box sorts in the
 * order of the roster, the role in the order damage, defense, support.
 */
export const sortRows = (
    rows: readonly HeroRow[],
    key: SortKey,
    direction: SortDirection
): HeroRow[] => {
    const sign = direction === 'ascending' ? 1 : -1
    const withData = rows.filter((row): row is HeroRow & { stats: HeroStats } => row.stats !== null)
    const without = rows.filter((row) => row.stats === null)
    const sorted = [...withData].sort((a, b) =>
        isTextKey(key)
            ? sign * textOf(a, key).localeCompare(textOf(b, key))
            : sign * (numberOf(a, key) - numberOf(b, key))
    )
    return [...sorted, ...without]
}
