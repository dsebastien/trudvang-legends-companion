import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, customCharacter } from './campaign'
import {
    changeRotTokens,
    clearRotTokens,
    hasRotTokens,
    MAX_ROT_TOKENS,
    rotPool
} from './rot-tokens'

const roster = (name: CharacterName) => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster`)
    return characterFromTemplate(template)
}

describe('Rot tokens', () => {
    it('belong to Yrvvi of the roster only (LS p.3)', () => {
        expect(hasRotTokens(roster(CharacterName.Yrvvi))).toBe(true)
        expect(hasRotTokens(roster(CharacterName.Maelling))).toBe(false)
        // A custom hero with the same name is not the roster hero.
        expect(hasRotTokens(customCharacter('Yrvvi'))).toBe(false)
    })

    it('start at 0 for every new hero, with all 4 in the pool', () => {
        expect(roster(CharacterName.Yrvvi).rotTokens).toBe(0)
        expect(customCharacter('Ulf').rotTokens).toBe(0)
        expect(rotPool(0)).toBe(4)
    })

    it('go from 0 to 4: a gain stops at 4 and a discard at 0, and the pool is 4 minus the tokens', () => {
        expect(MAX_ROT_TOKENS).toBe(4)
        let yrvvi = roster(CharacterName.Yrvvi)
        expect(changeRotTokens(yrvvi, -1)).toBe(yrvvi)
        for (let gain = 1; gain <= MAX_ROT_TOKENS; gain++) {
            yrvvi = changeRotTokens(yrvvi, 1)
            expect(yrvvi.rotTokens).toBe(gain)
            expect(rotPool(yrvvi.rotTokens)).toBe(MAX_ROT_TOKENS - gain)
        }
        // No token left in the pool: nothing happens (LS p.3).
        expect(changeRotTokens(yrvvi, 1)).toBe(yrvvi)
        expect(changeRotTokens(yrvvi, -1).rotTokens).toBe(3)
    })

    it('do not move for another hero', () => {
        const maelling = roster(CharacterName.Maelling)
        expect(changeRotTokens(maelling, 1)).toBe(maelling)
    })

    it('go back to the pool at the end of the adventure', () => {
        const yrvvi = changeRotTokens(changeRotTokens(roster(CharacterName.Yrvvi), 1), 1)
        expect(clearRotTokens(yrvvi).rotTokens).toBe(0)
        const none = roster(CharacterName.Yrvvi)
        expect(clearRotTokens(none)).toBe(none)
    })
})
