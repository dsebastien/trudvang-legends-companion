import type { Campaign, CampaignCharacter, HeroTest, OutcomePair, PartyTest } from '../types'
import { combatOf } from './combat'
import { successChance, testResult } from './hero-test'

/** The 4 outcome pairs of a test (R p.21), in the order the picker shows them. */
export const OUTCOME_PAIRS: OutcomePair[] = ['any', 'all', 'single', 'each']

export const isOutcomePair = (value: unknown): value is OutcomePair =>
    typeof value === 'string' && (OUTCOME_PAIRS as string[]).includes(value)

/** The outcome of the party that applies: the first of the pair ('success') or the second. */
export type PartyOutcome = 'success' | 'failure'

/** The words of each outcome of a pair. 'each' has no outcome of the party. */
export const OUTCOMES: Record<Exclude<OutcomePair, 'each'>, Record<PartyOutcome, string>> = {
    any: { success: 'At least 1 hero succeeds', failure: 'All heroes fail' },
    all: { success: 'All heroes succeed', failure: 'At least 1 hero fails' },
    single: { success: 'The hero succeeds', failure: 'The hero fails' }
}

/** The name of each outcome pair, as the picker shows it. */
export const OUTCOME_PAIR_LABELS: Record<OutcomePair, string> = {
    any: 'At least 1 succeeds / all fail',
    all: 'All succeed / at least 1 fails',
    single: 'A single hero: succeeds / fails',
    each: 'Each hero on their own'
}

/** A party test holds 1 hero or more; "a single hero" holds exactly 1 (R p.21). */
export const canHoldHeroes = (pair: OutcomePair, count: number): boolean =>
    pair === 'single' ? count === 1 : count >= 1

/**
 * The chance of each outcome of the party, from the chance of success of each hero. The bags are
 * separate, so the draws are independent: at least 1 succeeds is 1 minus the product of the
 * chances to fail, all succeed is the product of the chances. A hero who has drawn counts with a
 * chance of 1 (succeeded) or 0 (failed). Null for 'each': no outcome of the party.
 */
export const outcomeChances = (
    pair: OutcomePair,
    chances: number[]
): Record<PartyOutcome, number> | null => {
    if (pair === 'each') return null
    const success =
        pair === 'any'
            ? 1 - chances.reduce((product, chance) => product * (1 - chance), 1)
            : chances.reduce((product, chance) => product * chance, 1)
    return { success, failure: 1 - success }
}

/**
 * The outcome that applies, from the result of each hero (true: succeeded, null: not drawn yet).
 * Null until every hero has drawn, and for 'each'.
 */
export const partyOutcome = (
    pair: OutcomePair,
    results: (boolean | null)[]
): PartyOutcome | null => {
    if (pair === 'each' || results.some((result) => result === null)) return null
    const success =
        pair === 'any' ? results.some((result) => result) : results.every((result) => result)
    return success ? 'success' : 'failure'
}

type TestHero = Pick<CampaignCharacter, 'test' | 'bag'>

/** The result of a hero in a party test: null until the hero has drawn. */
export const heroResult = (hero: TestHero, test: HeroTest): boolean | null =>
    hero.test === null ? null : testResult(test, hero.bag.drawn).success

/**
 * The chance of success of a hero in a party test: the exact chance of a draw from every rune of
 * the bag before the draw, then 1 or 0 once the hero has drawn.
 */
export const heroChance = (hero: TestHero, test: HeroTest): number => {
    const result = heroResult(hero, test)
    if (result !== null) return result ? 1 : 0
    return successChance([...hero.bag.inBag, ...hero.bag.drawn], test.type, test.difficulty)
}

/** The party test a hero takes part in, or undefined. */
export const partyTestOf = (campaign: Campaign, characterId: string): PartyTest | undefined =>
    campaign.partyTests.find((test) => test.heroes.includes(characterId))

/** A hero joins a party test when in no combat, no test and no other party test. */
export const canJoinPartyTest = (campaign: Campaign, character: CampaignCharacter): boolean =>
    !combatOf(campaign, character.id) && !character.test && !partyTestOf(campaign, character.id)

/** The number of a new party test: the lowest number that no running party test holds, from 1. */
export const nextPartyTestNumber = (tests: PartyTest[]): number => {
    let number = 1
    while (tests.some((test) => test.number === number)) number++
    return number
}
