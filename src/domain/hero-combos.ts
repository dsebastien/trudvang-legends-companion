import { RuneType } from '../enums'
import { runeOrder } from '../k'
import { type HeroRole, type HeroRow, type HeroStats } from './hero-stats'

/*
 * The party combos of the Heroes page: the best parties of 2, 3 and 4 heroes among the heroes
 * given (the heroes of the box filter). It is an aid, not a rule of the game. The one rule it
 * uses is R p.8: no 2 heroes of a party share a class.
 */

export const PARTY_SIZES = [2, 3, 4] as const
export type PartySize = (typeof PARTY_SIZES)[number]

/** How many parties the page shows for each size. */
export const TOP_PARTIES = 5

export type PartyHero = { name: string; heroClass: string | null }

export type Party = {
    heroes: PartyHero[]
    /** The count of distinct main rune types. */
    runeTypes: number
    /** The count of distinct roles. */
    roles: number
    /** The sum of the overall scores of the heroes. */
    overall: number
    /** The 3 counts in plain words. */
    reason: string
}

type Candidate = PartyHero & { main: RuneType; role: HeroRole; overall: number }

/**
 * The main rune type of a hero: the largest share of the starting bag that is not Dark. A tie
 * goes to the first of the rune order of the app (Wild, Earth, Fire, Water, Wind). Wild counts as
 * its own type.
 */
export const mainRuneOf = (shares: HeroStats['shares']): RuneType => {
    let best: RuneType = RuneType.Wild
    let bestShare = -1
    for (const rune of runeOrder) {
        if (rune === RuneType.Dark) continue
        if (shares[rune] > bestShare) {
            best = rune
            bestShare = shares[rune]
        }
    }
    return best
}

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`

const reasonOf = (runeTypes: number, roles: number, overall: number): string =>
    `${plural(runeTypes, 'rune type')}, ${plural(roles, 'role')}, overall ${overall.toFixed(1)}`

/** Does the first party beat the second? The counts, then the sum of the scores. */
const beats = (a: Party, b: Party): boolean =>
    a.runeTypes !== b.runeTypes
        ? a.runeTypes > b.runeTypes
        : a.roles !== b.roles
          ? a.roles > b.roles
          : a.overall > b.overall

/** A party needs at least 1 damage hero and at least 1 defense or support hero. */
const balanced = (roles: ReadonlySet<HeroRole>): boolean =>
    roles.has('damage') && (roles.has('defense') || roles.has('support'))

/**
 * The top parties of each size. A party has no 2 heroes of one class (a hero with no class never
 * clashes), at least 1 damage hero and at least 1 defense or support hero. The ranking is the
 * count of distinct main rune types, then the count of distinct roles, then the sum of the
 * overall scores. Equal parties keep the order of the rows. A hero with no data is out. The sets
 * are walked once, with the class check done as each hero joins, so the 66,000 sets of 4 among
 * 37 heroes stay fast.
 */
export const partyCombos = (
    rows: readonly HeroRow[],
    top: number = TOP_PARTIES
): Record<PartySize, Party[]> => {
    const heroes: Candidate[] = rows.flatMap((row) =>
        row.stats
            ? [
                  {
                      name: row.name,
                      heroClass: row.heroClass,
                      main: mainRuneOf(row.stats.shares),
                      role: row.stats.role,
                      overall: row.stats.overall
                  }
              ]
            : []
    )
    const result: Record<PartySize, Party[]> = { 2: [], 3: [], 4: [] }
    const chosen: Candidate[] = []
    const classes = new Set<string>()

    const keep = (list: Party[]): Party | null => {
        const runeTypes = new Set(chosen.map((hero) => hero.main)).size
        const roleSet = new Set(chosen.map((hero) => hero.role))
        if (!balanced(roleSet)) return null
        const overall =
            Math.round(chosen.reduce((total, hero) => total + hero.overall, 0) * 1e9) / 1e9
        const full = list.length >= top
        const last = list[list.length - 1]
        const party: Party = {
            heroes: chosen.map(({ name, heroClass }) => ({ name, heroClass })),
            runeTypes,
            roles: roleSet.size,
            overall,
            reason: reasonOf(runeTypes, roleSet.size, overall)
        }
        return full && last && !beats(party, last) ? null : party
    }

    const walk = (from: number) => {
        const size = chosen.length
        if (size >= 2) {
            const list = result[size as PartySize]
            const party = keep(list)
            if (party) {
                // Insert after every party that is as good or better: earlier rows win ties.
                let at = list.length
                while (at > 0 && beats(party, list.at(at - 1) ?? party)) at--
                list.splice(at, 0, party)
                if (list.length > top) list.pop()
            }
        }
        if (size === PARTY_SIZES[PARTY_SIZES.length - 1]) return
        for (let index = from; index < heroes.length; index++) {
            const hero = heroes.at(index)
            if (!hero) continue
            if (hero.heroClass !== null && classes.has(hero.heroClass)) continue
            chosen.push(hero)
            if (hero.heroClass !== null) classes.add(hero.heroClass)
            walk(index + 1)
            if (hero.heroClass !== null) classes.delete(hero.heroClass)
            chosen.pop()
        }
    }
    walk(0)
    return result
}

/** The heroes with card data: the only ones a party can use. */
export const heroesWithData = (rows: readonly HeroRow[]): number =>
    rows.filter((row) => row.stats !== null).length
