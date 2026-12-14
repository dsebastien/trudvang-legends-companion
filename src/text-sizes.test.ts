import { describe, expect, it } from 'vitest'
import css from './App.css?raw'

/** The smallest font size of any text, in CSS pixels: small labels stay readable at the table. */
const TEXT_FLOOR = 11
/** The root font size: App.css sets none, so the browser default applies. */
const ROOT_SIZE = 16

type Declaration = { line: number; property: 'font' | 'font-size'; value: string }

/**
 * Each `font-size` and `font` declaration of a style sheet, with its line, wherever it stands on
 * the line (after a brace or another declaration too).
 */
const fontDeclarations = (sheet: string): Declaration[] => {
    // Blank the comments but keep their line breaks, so the lines stay right.
    const text = sheet.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
    return [...text.matchAll(/(?<![\w-])(font(?:-size)?)\s*:\s*([^;}]+)/g)].map((match) => ({
        line: text.slice(0, match.index).split('\n').length,
        property: match[1] === 'font' ? 'font' : 'font-size',
        value: (match[2] ?? '').trim()
    }))
}

/** A length in CSS pixels, or null for anything but a number of px or rem. */
const pixels = (length: string): number | null => {
    const match = /^(\d*\.?\d+)(rem|px)$/.exec(length.trim())
    if (!match) return null
    return Number(match[1]) * (match[2] === 'rem' ? ROOT_SIZE : 1)
}

const atFloor = (length: string | undefined): boolean => {
    const size = length === undefined ? null : pixels(length)
    return size !== null && size >= TEXT_FLOOR
}

/**
 * True when the value sets a font size of the floor or more. Only `inherit`, a px or rem length,
 * or a clamp() whose minimum and maximum are such lengths pass: a keyword (small, smaller), a
 * var(), an em, a percent or a calc() cannot be checked here, so it fails.
 */
const keepsFloor = (property: Declaration['property'], value: string): boolean => {
    if (value === 'inherit') return true
    const size =
        property === 'font-size'
            ? value
            : // The size of the shorthand: the length before the family, or before "/line-height".
              /(?:^|\s)([^\s/]+)(?:\/\S+)?\s+[^\s]+(?:,.*)?$/.exec(value)?.[1]
    if (size === undefined) return false
    const clamp = /^clamp\(([^,]+),([^,]+),([^,]+)\)$/.exec(size)
    if (clamp) return atFloor(clamp[1]) && atFloor(clamp[3])
    return atFloor(size)
}

/** The font declarations of a style sheet that may set a size under the floor. */
const tooSmall = (sheet: string): Declaration[] =>
    fontDeclarations(sheet).filter(({ property, value }) => !keepsFloor(property, value))

describe('text sizes', () => {
    it(`keeps every font size of App.css at ${String(TEXT_FLOOR)} px or more`, () => {
        expect(fontDeclarations(css).length).toBeGreaterThan(100)
        expect(tooSmall(css)).toEqual([])
    })

    it('passes sizes at the floor or more, inherit and a clamp() with such bounds', () => {
        const sheet = [
            '.a { font-size: 0.6875rem; }',
            '.b { font-size: 11px; }',
            '.c { font: inherit; }',
            '.d { font-size: clamp(2rem, 7vw, 3rem); }',
            '.e { font: 700 0.8rem/1.2 Roboto, sans-serif; }'
        ].join('\n')
        expect(fontDeclarations(sheet)).toHaveLength(5)
        expect(tooSmall(sheet)).toEqual([])
    })

    it('fails a size under the floor or one it cannot check, wherever it stands', () => {
        const sheet = [
            '.a { font-size: 0.6rem; }',
            '.b { color: red; font-size: 10px }',
            '.c { font-size: smaller; }',
            '.d { font-size: x-small; }',
            '.e { font-size: var(--size); }',
            '.f { font-size: calc(10 * 1); }',
            '.g { font-size: 0.9em; }',
            '.h { font-size: 80%; }',
            '.i { font-size: clamp(0.5rem, 2vw, 1rem); }',
            '.j { font: 600 0.6rem Roboto; }',
            '.k { margin: 0; } .l { font-size: 9px; }'
        ].join('\n')
        expect(tooSmall(sheet).map(({ line }) => line)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    })
})
