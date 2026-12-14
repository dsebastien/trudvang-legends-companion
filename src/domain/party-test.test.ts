import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import type { Campaign, CampaignCharacter, Combat, HeroTest, PartyTest } from '../types'
import { characterFromTemplate, createCampaign } from './campaign'
import { partyTestOf } from './combat'
import {
    canHoldHeroes,
    canJoinPartyTest,
    heroChance,
    heroResult,
    isOutcomePair,
    nextPartyTestNumber,
    OUTCOME_PAIRS,
    outcomeChances,
    partyOutcome
} from './party-test'

const { Dark, Earth, Fire } = RuneType

const strength3: HeroTest = { type: 'Strength', difficulty: 3 }

const volgr = (): CampaignCharacter => {
    const template = charMap.get(CharacterName.Volgr)
    if (!template) throw new Error('Volgr is not in the roster')
    return characterFromTemplate(template)
}

/** Volgr after a test draw: the runes drawn are on the table, the rest in the bag. */
const drawn = (hero: CampaignCharacter, runes: RuneType[]): CampaignCharacter => {
    const inBag = [...hero.bag.inBag]
    for (const rune of runes) inBag.splice(inBag.indexOf(rune), 1)
    return { ...hero, test: strength3, bag: { inBag, drawn: runes, mode: 'test' } }
}

const partyTest = (heroes: string[], number = 1): PartyTest => ({
    id: `test-${number}`,
    number,
    heroes,
    test: strength3,
    outcome: 'any'
})

describe('outcome pairs', () => {
    it('knows the 4 outcome pairs of the rulebook', () => {
        expect(OUTCOME_PAIRS).toEqual(['any', 'all', 'single', 'each'])
        expect(OUTCOME_PAIRS.every(isOutcomePair)).toBe(true)
        expect(isOutcomePair('mandatory')).toBe(false)
        expect(isOutcomePair(undefined)).toBe(false)
    })

    it('holds 1 hero or more, and exactly 1 hero for a single hero', () => {
        expect(canHoldHeroes('any', 0)).toBe(false)
        expect(canHoldHeroes('any', 1)).toBe(true)
        expect(canHoldHeroes('all', 3)).toBe(true)
        expect(canHoldHeroes('each', 4)).toBe(true)
        expect(canHoldHeroes('single', 1)).toBe(true)
        expect(canHoldHeroes('single', 2)).toBe(false)
        expect(canHoldHeroes('single', 0)).toBe(false)
    })
})

describe('the chance of each outcome', () => {
    it('at least 1 hero succeeds: 1 minus the product of the chances to fail', () => {
        // Chances 0.5 and 0.2, so chances to fail 0.5 and 0.8: 1 - 0.5 x 0.8 = 0.6; all fail: 0.4.
        const chances = outcomeChances('any', [0.5, 0.2])
        expect(chances?.success).toBeCloseTo(0.6)
        expect(chances?.failure).toBeCloseTo(0.4)
        // Chances 0.5 and 0.8, so chances to fail 0.5 and 0.2: 1 - 0.5 x 0.2 = 0.9; all fail: 0.1.
        const higher = outcomeChances('any', [0.5, 0.8])
        expect(higher?.success).toBeCloseTo(0.9)
        expect(higher?.failure).toBeCloseTo(0.1)
    })

    it('all heroes succeed: the product of the chances', () => {
        // 0.5 x 0.2 = 0.1; at least 1 fails: 0.9.
        const chances = outcomeChances('all', [0.5, 0.2])
        expect(chances?.success).toBeCloseTo(0.1)
        expect(chances?.failure).toBeCloseTo(0.9)
        // 0.5 x 0.8 = 0.4; at least 1 fails: 0.6.
        const higher = outcomeChances('all', [0.5, 0.8])
        expect(higher?.success).toBeCloseTo(0.4)
        expect(higher?.failure).toBeCloseTo(0.6)
    })

    it('a single hero: the chance of that hero', () => {
        const chances = outcomeChances('single', [0.3])
        expect(chances?.success).toBeCloseTo(0.3)
        expect(chances?.failure).toBeCloseTo(0.7)
    })

    it('a hero who has drawn counts as succeeded (1) or failed (0)', () => {
        // One hero failed (chance 0, chance to fail 1), the other at 0.5: at least 1 succeeds is
        // 1 - 1 x 0.5 = 0.5, and all succeed is 0 x 0.5 = 0.
        expect(outcomeChances('any', [0, 0.5])?.success).toBeCloseTo(0.5)
        expect(outcomeChances('all', [0, 0.5])?.success).toBe(0)
        // One hero succeeded: at least 1 succeeds is sure.
        expect(outcomeChances('any', [1, 0.5])?.success).toBe(1)
    })

    it('has no party outcome when each hero is on their own', () => {
        expect(outcomeChances('each', [0.5, 0.2])).toBeNull()
    })
})

describe('the outcome that applies', () => {
    it('waits until every hero has drawn', () => {
        expect(partyOutcome('any', [true, null])).toBeNull()
        expect(partyOutcome('all', [null])).toBeNull()
    })

    it('reads the outcome of each pair from the results', () => {
        expect(partyOutcome('any', [false, true])).toBe('success')
        expect(partyOutcome('any', [false, false])).toBe('failure')
        expect(partyOutcome('all', [true, true])).toBe('success')
        expect(partyOutcome('all', [true, false])).toBe('failure')
        expect(partyOutcome('single', [true])).toBe('success')
        expect(partyOutcome('single', [false])).toBe('failure')
    })

    it('has no party outcome when each hero is on their own', () => {
        expect(partyOutcome('each', [true, false])).toBeNull()
    })
})

describe('each hero of a party test', () => {
    it('has no result before the draw, and the chance of the test from the bag', () => {
        const hero = volgr()
        expect(heroResult(hero, strength3)).toBeNull()
        // Strength 3 from Volgr's 15 runes (4 Fire, no Wild): 1485 / 6435.
        expect(heroChance(hero, strength3)).toBeCloseTo(1485 / 6435)
    })

    it('succeeds or fails once drawn, and the chance follows the result', () => {
        const success = drawn(volgr(), [Fire, Fire, Fire, Earth, Dark, Dark, Dark])
        expect(heroResult(success, strength3)).toBe(true)
        expect(heroChance(success, strength3)).toBe(1)
        const failure = drawn(volgr(), [Fire, Fire, Earth, Earth, Dark, Dark, Dark])
        expect(heroResult(failure, strength3)).toBe(false)
        expect(heroChance(failure, strength3)).toBe(0)
    })
})

describe('who takes part', () => {
    const setup = () => {
        const a = volgr()
        const b = volgr()
        const c = volgr()
        const campaign: Campaign = {
            ...createCampaign('Winter', [a, b, c]),
            partyTests: [partyTest([a.id])]
        }
        return { a, b, c, campaign }
    }

    it('finds the party test of a hero', () => {
        const { a, b, campaign } = setup()
        expect(partyTestOf(campaign, a.id)?.id).toBe('test-1')
        expect(partyTestOf(campaign, b.id)).toBeUndefined()
    })

    it('takes a hero in no test, no party test and no combat', () => {
        const { a, b, c, campaign } = setup()
        const combat: Combat = { id: 'combat', number: 1, heroes: [] }
        const inCombat: Campaign = {
            ...campaign,
            combats: [
                {
                    ...combat,
                    heroes: [
                        {
                            characterId: c.id,
                            onFeats: [],
                            toPlace: [],
                            missTrack: [],
                            groups: 0,
                            leftovers: [],
                            stopped: false,
                            featMode: 'pick',
                            featCards: [],
                            extraFeats: 0
                        }
                    ]
                }
            ]
        }
        expect(canJoinPartyTest(inCombat, a)).toBe(false)
        expect(canJoinPartyTest(inCombat, b)).toBe(true)
        expect(canJoinPartyTest(inCombat, { ...b, test: strength3 })).toBe(false)
        expect(canJoinPartyTest(inCombat, c)).toBe(false)
    })

    it('numbers a new party test with the lowest free number', () => {
        expect(nextPartyTestNumber([])).toBe(1)
        expect(nextPartyTestNumber([partyTest([], 1), partyTest([], 3)])).toBe(2)
    })
})
