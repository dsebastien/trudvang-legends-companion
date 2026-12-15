import { describe, expect, it } from 'vitest'
import type { Companion } from '../types'
import {
    addCompanion,
    hasUsedCompanion,
    MAX_COMPANIONS,
    MAX_COMPANION_NAME,
    readyCompanions,
    removeCompanion,
    renameCompanion,
    setCompanionUsed
} from './companions'

const hero = (companions: Companion[] = []) => ({ companions })

describe('Companions', () => {
    it('adds a ready Companion with a trimmed name', () => {
        const next = addCompanion(hero(), 'a', '  Ox  ')
        expect(next.companions).toEqual([{ id: 'a', name: 'Ox', used: false }])
    })

    it('ignores an empty name and stops at the cap', () => {
        const empty = hero()
        expect(addCompanion(empty, 'a', '   ')).toBe(empty)
        const full = hero(
            Array.from({ length: MAX_COMPANIONS }, (_, i) => ({
                id: `c${i}`,
                name: 'x',
                used: false
            }))
        )
        expect(addCompanion(full, 'z', 'One more')).toBe(full)
    })

    it('cuts a long name', () => {
        const next = addCompanion(hero(), 'a', 'x'.repeat(200))
        expect(next.companions[0]?.name).toHaveLength(MAX_COMPANION_NAME)
    })

    it('renames, and leaves an empty or equal name alone', () => {
        const start = hero([{ id: 'a', name: 'Ox', used: true }])
        expect(renameCompanion(start, 'a', 'Wulterfish').companions).toEqual([
            { id: 'a', name: 'Wulterfish', used: true }
        ])
        expect(renameCompanion(start, 'a', ' ')).toBe(start)
        expect(renameCompanion(start, 'a', 'Ox')).toBe(start)
        expect(renameCompanion(start, 'zz', 'Y')).toBe(start)
    })

    it('removes a Companion', () => {
        const start = hero([{ id: 'a', name: 'Ox', used: false }])
        expect(removeCompanion(start, 'a').companions).toEqual([])
        expect(removeCompanion(start, 'b')).toBe(start)
    })

    it('uses and readies a Companion at any time, once each way', () => {
        const start = hero([{ id: 'a', name: 'Ox', used: false }])
        const used = setCompanionUsed(start, 'a', true)
        expect(used.companions[0]?.used).toBe(true)
        expect(setCompanionUsed(used, 'a', true)).toBe(used)
        expect(setCompanionUsed(used, 'a', false).companions[0]?.used).toBe(false)
        expect(setCompanionUsed(start, 'a', false)).toBe(start)
    })

    it('readies every Companion, and changes nothing when none is used', () => {
        const start = hero([
            { id: 'a', name: 'Ox', used: true },
            { id: 'b', name: 'Wulterfish', used: false }
        ])
        expect(hasUsedCompanion(start)).toBe(true)
        expect(readyCompanions(start).companions.every((item) => !item.used)).toBe(true)
        const idle = hero([{ id: 'b', name: 'W', used: false }])
        expect(readyCompanions(idle)).toBe(idle)
    })
})
