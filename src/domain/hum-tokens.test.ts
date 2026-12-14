import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, customCharacter } from './campaign'
import { changeHumTokens, clearHumTokens, hasHumTokens, MAX_HUM_TOKENS } from './hum-tokens'

const roster = (name: CharacterName) => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster`)
    return characterFromTemplate(template)
}

describe('Hum tokens', () => {
    it('belong to Vorkal of the roster only (DW p.4)', () => {
        expect(hasHumTokens(roster(CharacterName.Vorkal))).toBe(true)
        expect(hasHumTokens(roster(CharacterName.Maelling))).toBe(false)
        // A custom hero with the same name is not the roster hero.
        expect(hasHumTokens(customCharacter('Vorkal'))).toBe(false)
    })

    it('start at 0 for every new hero', () => {
        expect(roster(CharacterName.Vorkal).humTokens).toBe(0)
        expect(customCharacter('Ulf').humTokens).toBe(0)
    })

    it('go from 0 to 6: a gain stops at 6 and a loss at 0', () => {
        expect(MAX_HUM_TOKENS).toBe(6)
        let vorkal = roster(CharacterName.Vorkal)
        // A loss at 0 changes nothing.
        expect(changeHumTokens(vorkal, -1)).toBe(vorkal)
        for (let gain = 1; gain <= MAX_HUM_TOKENS; gain++) {
            vorkal = changeHumTokens(vorkal, 1)
            expect(vorkal.humTokens).toBe(gain)
        }
        // A gain above 6 is lost (DW p.4).
        expect(changeHumTokens(vorkal, 1)).toBe(vorkal)
        expect(changeHumTokens(vorkal, -1).humTokens).toBe(5)
    })

    it('do not move for another hero', () => {
        const maelling = roster(CharacterName.Maelling)
        expect(changeHumTokens(maelling, 1)).toBe(maelling)
    })

    it('leave at the end of the adventure (DW p.4)', () => {
        const vorkal = changeHumTokens(changeHumTokens(roster(CharacterName.Vorkal), 1), 1)
        expect(clearHumTokens(vorkal).humTokens).toBe(0)
        const none = roster(CharacterName.Vorkal)
        expect(clearHumTokens(none)).toBe(none)
    })
})
