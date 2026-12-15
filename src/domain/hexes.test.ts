import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, customCharacter } from './campaign'
import {
    canEndHexRound,
    canUseHex,
    setBattlecry,
    usesOf,
    canUseHexIn,
    hexLock,
    hexStep,
    canRestoreHexes,
    castHexes,
    castOdds,
    consumeHexes,
    drawSizeOf,
    endHexRound,
    forecastHexes,
    hasHexes,
    HEX_COUNT,
    HEX_TOKENS,
    hexName,
    hiddenPool,
    newHexes,
    pickHexes,
    poolOf,
    restoreHexes,
    revealedPool,
    spendBonusRunes,
    strengthenHexes,
    useHex
} from './hexes'

const sigge = () => {
    const template = charMap.get(CharacterName.Sigge)
    if (!template) throw new Error('Sigge is not in the roster')
    return characterFromTemplate(template)
}

/** A custom hero of the Warlock class, chosen by the players. */
const customWarlock = () => {
    const hero = customCharacter('Hakon')
    return { ...hero, progress: { ...hero.progress, heroClass: 'Warlock' } }
}

/** The index of the first token of a kind and value. */
const tokenOf = (kind: string, value: number) =>
    HEX_TOKENS.findIndex((hex) => hex.kind === kind && hex.value === value)

describe('Hex tokens', () => {
    it('are 12, with the counts of the owner box (WM p.5)', () => {
        expect(HEX_COUNT).toBe(12)
        const count = (kind: string, value: number) =>
            HEX_TOKENS.filter((hex) => hex.kind === kind && hex.value === value).length
        expect(count('rune', 1)).toBe(1)
        expect(count('feat', 1)).toBe(1)
        expect(count('fast-damage', 1)).toBe(1)
        expect([count('damage', 1), count('damage', 2)]).toEqual([2, 1])
        expect([count('health', 1), count('health', 2)]).toEqual([2, 1])
        expect([count('block', 1), count('block', 2)]).toEqual([2, 1])
    })

    it('belong to every hero of the Warlock class, and to no other class', () => {
        expect(hasHexes(sigge())).toBe(true)
        expect(hasHexes(customWarlock())).toBe(true)
        expect(hasHexes(customCharacter('Sigge'))).toBe(false)
        const volgr = charMap.get(CharacterName.Volgr)
        if (!volgr) throw new Error('Volgr is not in the roster')
        expect(hasHexes(characterFromTemplate(volgr))).toBe(false)
        const hero = sigge()
        expect(hasHexes({ ...hero, progress: { ...hero.progress, heroClass: 'Warrior' } })).toBe(
            false
        )
    })

    it('start in the pool: no Hex on the card, 12 in the pool', () => {
        const hero = sigge()
        expect(hero.hexes).toEqual(newHexes())
        expect(poolOf(hero.hexes)).toHaveLength(12)
        expect(hiddenPool(hero.hexes)).toHaveLength(12)
        expect(revealedPool(hero.hexes)).toEqual([])
    })
})

describe('cast', () => {
    it('puts the Hexes of the pool, face up, in the first column', () => {
        const hero = castHexes(sigge(), [3, 7])
        expect(hero.hexes.first).toEqual([
            { token: 3, used: false },
            { token: 7, used: false }
        ])
        expect(poolOf(hero.hexes)).toHaveLength(10)
        expect(poolOf(hero.hexes)).not.toContain(3)
    })

    it('picks the revealed Hex of a forecast, and a cast Hex is no longer revealed', () => {
        const forecast = forecastHexes(sigge(), [5, 6])
        const hero = castHexes(forecast, [5])
        expect(hero.hexes.revealed).toEqual([6])
        expect(hero.hexes.first.map((hex) => hex.token)).toEqual([5])
    })

    it('holds 12 Hexes at most: a cast of a token that is not in the pool does nothing', () => {
        const all = castHexes(sigge(), [...Array(12).keys()])
        expect(all.hexes.first).toHaveLength(12)
        expect(poolOf(all.hexes)).toEqual([])
        expect(castHexes(all, [0])).toBe(all)
        const hero = sigge()
        expect(castHexes(hero, [12])).toBe(hero)
        expect(castHexes(hero, [1, 1])).toBe(hero)
        expect(castHexes(hero, [])).toBe(hero)
    })

    it('does nothing for a hero who is not a Warlock', () => {
        const hero = customCharacter('Sigge')
        expect(castHexes(hero, [0])).toBe(hero)
    })
})

describe('pickHexes', () => {
    it('takes the amount at random without repeating a token, up to the candidates', () => {
        const picked = pickHexes([1, 2, 3, 4], 3, () => 0.5)
        expect(picked).toHaveLength(3)
        expect(new Set(picked).size).toBe(3)
        expect(pickHexes([1, 2], 5)).toHaveLength(2)
        expect(pickHexes([], 2)).toEqual([])
        expect(pickHexes([4, 5, 6], 1, () => 0)).toEqual([4])
        expect(pickHexes([4, 5, 6], 1, () => 0.999)).toEqual([6])
    })
})

describe('consume', () => {
    it('sends Hexes of either column back to the pool, face down', () => {
        let hero = castHexes(sigge(), [0, 1, 2])
        hero = endHexRound(hero)
        hero = castHexes(hero, [3])
        hero = consumeHexes(hero, [0, 3])
        expect(hero.hexes.first).toEqual([])
        expect(hero.hexes.second.map((hex) => hex.token)).toEqual([1, 2])
        expect(poolOf(hero.hexes)).toContain(0)
        expect(hero.hexes.revealed).toEqual([])
    })

    it('does nothing for a Hex that is not on the card', () => {
        const hero = castHexes(sigge(), [0])
        expect(consumeHexes(hero, [4])).toBe(hero)
        expect(consumeHexes(hero, [0, 0])).toBe(hero)
    })
})

describe('forecast', () => {
    it('reveals face-down Hexes of the pool, once each', () => {
        const hero = forecastHexes(sigge(), [4, 9])
        expect(revealedPool(hero.hexes)).toEqual([4, 9])
        expect(hiddenPool(hero.hexes)).toHaveLength(10)
        expect(forecastHexes(hero, [4])).toBe(hero)
    })

    it('cannot reveal a Hex on the card', () => {
        const hero = castHexes(sigge(), [4])
        expect(forecastHexes(hero, [4])).toBe(hero)
    })
})

describe('strengthen', () => {
    it('moves Hexes of the second column back to the first', () => {
        let hero = endHexRound(castHexes(sigge(), [0, 1]))
        hero = castHexes(hero, [2])
        hero = strengthenHexes(hero, [1])
        expect(hero.hexes.first.map((hex) => hex.token)).toEqual([2, 1])
        expect(hero.hexes.second.map((hex) => hex.token)).toEqual([0])
    })

    it('does nothing for a Hex of the first column', () => {
        const hero = castHexes(sigge(), [2])
        expect(strengthenHexes(hero, [2])).toBe(hero)
    })
})

describe('use', () => {
    it('flips a Hex face down, once, in either column', () => {
        let hero = castHexes(sigge(), [3, 4])
        hero = useHex(hero, 3)
        expect(hero.hexes.first).toEqual([
            { token: 3, used: true },
            { token: 4, used: false }
        ])
        expect(useHex(hero, 3)).toBe(hero)
        expect(useHex(hero, 9)).toBe(hero)
        hero = useHex(endHexRound(hero), 4)
        expect(hero.hexes.second).toEqual([
            { token: 3, used: false },
            { token: 4, used: true }
        ])
    })

    it('adds 1 rune to the next planning draw for the rune Hex, and the draw spends it', () => {
        let hero = castHexes(sigge(), [tokenOf('rune', 1), tokenOf('feat', 1)])
        expect(drawSizeOf(hero)).toBe(3)
        hero = useHex(hero, tokenOf('feat', 1))
        expect(drawSizeOf(hero)).toBe(3)
        hero = useHex(hero, tokenOf('rune', 1))
        expect(drawSizeOf(hero)).toBe(4)
        hero = spendBonusRunes(hero)
        expect(drawSizeOf(hero)).toBe(3)
        expect(spendBonusRunes(hero)).toBe(hero)
    })

    it('adds no rune for a hero who is not a Warlock, even with a bonus saved', () => {
        const hero = customCharacter('Sigge')
        expect(drawSizeOf({ ...hero, hexes: { ...hero.hexes, bonusRunes: 1 } })).toBe(3)
    })
})

describe('end round', () => {
    it('sends the second column to the pool, moves the first to the second, face up', () => {
        let hero = castHexes(sigge(), [0, 1])
        hero = endHexRound(hero)
        hero = castHexes(hero, [2, 3])
        hero = useHex(useHex(hero, 2), 0)
        hero = endHexRound(hero)
        expect(hero.hexes.first).toEqual([])
        expect(hero.hexes.second).toEqual([
            { token: 2, used: false },
            { token: 3, used: false }
        ])
        // The Hexes of the old second column are in the pool, face down.
        expect(poolOf(hero.hexes)).toEqual(expect.arrayContaining([0, 1]))
        expect(hero.hexes.revealed).toEqual([])
    })

    it('lasts 2 rounds for a Hex: cast, then second column, then back to the pool', () => {
        let hero = castHexes(sigge(), [5])
        hero = endHexRound(hero)
        expect(hero.hexes.second.map((hex) => hex.token)).toEqual([5])
        hero = endHexRound(hero)
        expect(poolOf(hero.hexes)).toContain(5)
        expect(hero.hexes.second).toEqual([])
    })

    it('loses a rune the draw did not take, and has no work on an empty card', () => {
        const rune = tokenOf('rune', 1)
        const hero = useHex(castHexes(sigge(), [rune]), rune)
        expect(endHexRound(hero).hexes.bonusRunes).toBe(0)
        const empty = sigge()
        expect(canEndHexRound(empty)).toBe(false)
        expect(endHexRound(empty)).toBe(empty)
        expect(canEndHexRound(hero)).toBe(true)
    })
})

describe('restore at the end of an adventure', () => {
    it('puts every Hex back in the pool, face down, hidden Hexes too', () => {
        const hero = forecastHexes(endHexRound(castHexes(sigge(), [0, 1])), [4])
        expect(canRestoreHexes(hero)).toBe(true)
        expect(restoreHexes(hero).hexes).toEqual(newHexes())
        const hidden = customCharacter('Sigge')
        const withHexes = { ...hidden, hexes: { ...newHexes(), first: [{ token: 0, used: true }] } }
        expect(restoreHexes(withHexes).hexes).toEqual(newHexes())
        expect(canRestoreHexes(sigge())).toBe(false)
        const fresh = sigge()
        expect(restoreHexes(fresh)).toBe(fresh)
    })
})

describe('odds of a cast', () => {
    it('count each kind of the pool: 12 tokens, 9 kinds', () => {
        const odds = castOdds(newHexes())
        expect(odds).toHaveLength(9)
        expect(odds.find((odd) => odd.name === 'Damage 1')).toEqual({
            name: 'Damage 1',
            count: 2,
            chance: 2 / 12
        })
        expect(odds.reduce((sum, odd) => sum + odd.count, 0)).toBe(12)
        expect(hexName(tokenOf('fast-damage', 1))).toBe('Fast damage 1')
    })

    it('follow the pool, and are empty when the pool is empty', () => {
        const hero = castHexes(sigge(), [3, 4])
        const odds = castOdds(hero.hexes)
        expect(odds.some((odd) => odd.name === 'Damage 1')).toBe(false)
        expect(odds.reduce((sum, odd) => sum + odd.chance, 0)).toBeCloseTo(1)
        expect(castOdds(castHexes(sigge(), [...Array(12).keys()]).hexes)).toEqual([])
    })
})

describe('step of a Hex', () => {
    it('puts the rune and feat Hexes in planning and the others in resolution (WM p.5)', () => {
        const steps = HEX_TOKENS.map((hex, token) => [hex.kind, hexStep(token)])
        for (const [kind, step] of steps)
            expect(step).toBe(kind === 'rune' || kind === 'feat' ? 'planning' : 'resolution')
    })

    it('lets a Hex work only in its step, and says why when it cannot', () => {
        const rune = tokenOf('rune', 1)
        const damage = tokenOf('damage', 2)
        expect(canUseHexIn(rune, 'planning')).toBe(true)
        for (const phase of ['waiting', 'ready', 'resolution', null] as const)
            expect(canUseHexIn(rune, phase)).toBe(false)
        expect(canUseHexIn(damage, 'resolution')).toBe(true)
        for (const phase of ['planning', 'waiting', 'ready', null] as const)
            expect(canUseHexIn(damage, phase)).toBe(false)
        expect(hexLock(rune, 'planning')).toBe('')
        expect(hexLock(rune, null)).toMatch(/planning only/)
        expect(hexLock(damage, 'planning')).toMatch(/resolution only/)
    })
})

describe('Battlecry: a second use of each Hex', () => {
    const damage = tokenOf('damage', 1)
    const rune = tokenOf('rune', 1)

    it('allows a second use only with the toggle on', () => {
        const hero = castHexes(sigge(), [damage])
        const once = useHex(hero, damage)
        expect(once.hexes.first[0]).toEqual({ token: damage, used: true })
        expect(useHex(once, damage)).toBe(once)
        const on = setBattlecry(hero, true)
        const first = useHex(on, damage)
        expect(first.hexes.first[0]).toEqual({ token: damage, used: false, uses: 1 })
        expect(canUseHex(first.hexes, first.hexes.first[0] ?? { token: 0, used: false })).toBe(true)
        const second = useHex(first, damage)
        expect(second.hexes.first[0]).toEqual({ token: damage, used: true, uses: 2 })
        expect(useHex(second, damage)).toBe(second)
        expect(usesOf(second.hexes.first[0] ?? { token: 0, used: false })).toBe(2)
    })

    it('adds 1 rune to the next planning draw for each use of the rune Hex', () => {
        let hero = setBattlecry(castHexes(sigge(), [rune]), true)
        hero = useHex(useHex(hero, rune), rune)
        expect(hero.hexes.bonusRunes).toBe(2)
        expect(drawSizeOf(hero)).toBe(5)
    })

    it('turns face down a Hex used once when it goes off, and face up again when it goes on', () => {
        let hero = useHex(setBattlecry(castHexes(sigge(), [damage]), true), damage)
        hero = setBattlecry(hero, false)
        expect(hero.hexes.first[0]).toEqual({ token: damage, used: true })
        hero = setBattlecry(hero, true)
        expect(hero.hexes.first[0]).toEqual({ token: damage, used: false, uses: 1 })
    })

    it('is turned off by End round and by restore, and changes nothing for other classes', () => {
        const on = setBattlecry(sigge(), true)
        expect(canEndHexRound(on)).toBe(true)
        expect(endHexRound(on).hexes.battlecry).toBe(false)
        expect(canRestoreHexes(on)).toBe(true)
        expect(restoreHexes(on).hexes).toEqual(newHexes())
        expect(setBattlecry(on, true)).toBe(on)
        const template = charMap.get(CharacterName.Volgr)
        if (!template) throw new Error('Volgr is not in the roster')
        const volgr = characterFromTemplate(template)
        expect(setBattlecry(volgr, true)).toBe(volgr)
    })
})
