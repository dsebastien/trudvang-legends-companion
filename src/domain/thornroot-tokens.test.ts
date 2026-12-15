import { describe, expect, it } from 'vitest'
import {
    capThornrootTokens,
    changeThornrootTokens,
    clearThornrootTokens,
    MAX_THORNROOT_TOKENS,
    thornrootLeft,
    thornrootTotal
} from './thornroot-tokens'

const hero = (thornrootTokens: number) => ({ thornrootTokens })

describe('Thornroot tokens', () => {
    it('counts what the party holds and what is left in the box of 12', () => {
        expect(MAX_THORNROOT_TOKENS).toBe(12)
        expect(thornrootTotal([hero(3), hero(0), hero(4)])).toBe(7)
        expect(thornrootLeft([hero(3), hero(0), hero(4)])).toBe(5)
        expect(thornrootLeft([])).toBe(12)
        expect(thornrootLeft([hero(12)])).toBe(0)
    })

    it('gains one token while the box has one, and spends one down to 0', () => {
        expect(changeThornrootTokens(hero(0), 1, 12)).toEqual(hero(1))
        expect(changeThornrootTokens(hero(5), -1, 0)).toEqual(hero(4))
        const none = hero(0)
        expect(changeThornrootTokens(none, -1, 12)).toBe(none)
    })

    it('stops a gain when the box is empty', () => {
        const holder = hero(4)
        expect(changeThornrootTokens(holder, 1, 0)).toBe(holder)
        expect(changeThornrootTokens(holder, 1, 1)).toEqual(hero(5))
    })

    it('puts the tokens back in the box', () => {
        expect(clearThornrootTokens(hero(5))).toEqual(hero(0))
        const none = hero(0)
        expect(clearThornrootTokens(none)).toBe(none)
    })

    it('cuts a party past the box back to 12, from the first hero on', () => {
        expect(capThornrootTokens([hero(8), hero(8), hero(2)])).toEqual([hero(8), hero(4), hero(0)])
        const fine = [hero(6), hero(6)]
        expect(capThornrootTokens(fine)).toBe(fine)
    })
})
