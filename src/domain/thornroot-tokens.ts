import type { CampaignCharacter } from '../types'

/** The Thorn Beast box holds 12 Thornroot tokens, so the whole party holds 12 at most. */
export const MAX_THORNROOT_TOKENS = 12

type ThornrootHero = Pick<CampaignCharacter, 'thornrootTokens'>

/** The Thornroot tokens held by the whole party. */
export const thornrootTotal = (heroes: readonly ThornrootHero[]): number =>
    heroes.reduce((total, hero) => total + hero.thornrootTokens, 0)

/** The Thornroot tokens left in the box: 12 minus those the party holds. */
export const thornrootLeft = (heroes: readonly ThornrootHero[]): number =>
    Math.max(MAX_THORNROOT_TOKENS - thornrootTotal(heroes), 0)

/**
 * A gain (1) or a spend (-1) of a Thornroot token by one hero. A gain needs a token left in the
 * box (`left`, from thornrootLeft); a spend needs one on the hero. Otherwise the same hero.
 */
export const changeThornrootTokens = <T extends ThornrootHero>(
    hero: T,
    delta: 1 | -1,
    left: number
): T => {
    if (delta === 1 ? left <= 0 : hero.thornrootTokens <= 0) return hero
    return { ...hero, thornrootTokens: hero.thornrootTokens + delta }
}

/** The Thornroot tokens go back to the box at the end of the adventure. */
export const clearThornrootTokens = <T extends ThornrootHero>(hero: T): T =>
    hero.thornrootTokens === 0 ? hero : { ...hero, thornrootTokens: 0 }

/**
 * Cuts the counts of a list of heroes back to the box, from the first hero on: for data that
 * holds more than 12 tokens in all (a hand-edited file). The same list when nothing changes.
 */
export const capThornrootTokens = <T extends ThornrootHero>(heroes: T[]): T[] => {
    if (thornrootTotal(heroes) <= MAX_THORNROOT_TOKENS) return heroes
    let left = MAX_THORNROOT_TOKENS
    return heroes.map((hero) => {
        const kept = Math.min(hero.thornrootTokens, left)
        left -= kept
        return kept === hero.thornrootTokens ? hero : { ...hero, thornrootTokens: kept }
    })
}
