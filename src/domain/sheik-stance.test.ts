import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, customCharacter } from './campaign'
import {
    DEFAULT_SHEIK_STANCE,
    SHEIK_STANCES,
    changeSheikStance,
    hasSheikStance,
    parseSheikStance,
    resetSheikStance
} from './sheik-stance'

const roster = (name: CharacterName) => {
    const template = charMap.get(name)
    if (!template) throw new Error(`${name} is not in the roster`)
    return characterFromTemplate(template)
}

describe('Sheik stance', () => {
    it('belongs to Dora of the roster only (LS p.3)', () => {
        expect(hasSheikStance(roster(CharacterName.Dora))).toBe(true)
        expect(hasSheikStance(roster(CharacterName.Maelling))).toBe(false)
        expect(hasSheikStance(customCharacter('Dora'))).toBe(false)
    })

    it('has 3 stances and starts on Vulnerable for every new hero', () => {
        expect(SHEIK_STANCES).toEqual(['Vulnerable', 'Aggressive', 'Defensive'])
        expect(DEFAULT_SHEIK_STANCE).toBe('Vulnerable')
        expect(roster(CharacterName.Dora).sheikStance).toBe('Vulnerable')
        expect(customCharacter('Ulf').sheikStance).toBe('Vulnerable')
    })

    it('changes to any stance; the same stance, or another hero, changes nothing', () => {
        const dora = roster(CharacterName.Dora)
        const aggressive = changeSheikStance(dora, 'Aggressive')
        expect(aggressive.sheikStance).toBe('Aggressive')
        expect(changeSheikStance(aggressive, 'Defensive').sheikStance).toBe('Defensive')
        expect(changeSheikStance(dora, 'Vulnerable')).toBe(dora)
        const other = roster(CharacterName.Maelling)
        expect(changeSheikStance(other, 'Aggressive')).toBe(other)
    })

    it('goes back to Vulnerable at the end of the adventure (LS p.3)', () => {
        const dora = changeSheikStance(roster(CharacterName.Dora), 'Defensive')
        expect(resetSheikStance(dora).sheikStance).toBe('Vulnerable')
        const fresh = roster(CharacterName.Dora)
        expect(resetSheikStance(fresh)).toBe(fresh)
    })

    it('reads a saved value: an unknown one is Vulnerable', () => {
        expect(parseSheikStance('Defensive', CharacterName.Dora)).toBe('Defensive')
        expect(parseSheikStance('Berserk', CharacterName.Dora)).toBe('Vulnerable')
        expect(parseSheikStance(undefined, CharacterName.Dora)).toBe('Vulnerable')
        expect(parseSheikStance('Defensive', CharacterName.Maelling)).toBe('Vulnerable')
    })
})
