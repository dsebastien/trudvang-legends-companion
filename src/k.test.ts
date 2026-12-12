import { describe, expect, it } from 'vitest'
import { charMap, DEFAULT_CHARACTERS } from './k'

describe('character lookup', () => {
    it('indexes every default character from the canonical list', () => {
        expect(charMap.size).toBe(DEFAULT_CHARACTERS.length)
        for (const character of DEFAULT_CHARACTERS) {
            expect(charMap.get(character.name)).toBe(character)
        }
    })
})
