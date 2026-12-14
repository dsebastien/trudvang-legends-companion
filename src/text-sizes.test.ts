import { describe, expect, it } from 'vitest'
import css from './App.css?raw'

/** The smallest font size of any text, in CSS pixels: small labels stay readable at the table. */
const TEXT_FLOOR = 11
/** The root font size: App.css sets none, so the browser default applies. */
const ROOT_SIZE = 16

/** Each font size of App.css, with its line, from `font-size` and from the `font` shorthand. */
const fontSizes = (): { line: number; value: string }[] =>
    css
        .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
        .split('\n')
        .flatMap((text, index) => {
            const match = /^\s*font(-size)?\s*:\s*([^;]+);/.exec(text)
            return match?.[2] && match[2] !== 'inherit'
                ? [{ line: index + 1, value: match[2].trim() }]
                : []
        })

/** Each length of a value in CSS pixels; a length with no fixed size (em, %, vw) is NaN. */
const lengths = (value: string): number[] =>
    [...value.matchAll(/(\d*\.?\d+)(rem|px|em|%)(?![\w-])/g)].map(([, number, unit]) =>
        unit === 'rem' ? Number(number) * ROOT_SIZE : unit === 'px' ? Number(number) : NaN
    )

describe('text sizes', () => {
    it(`keeps every font size of App.css at ${String(TEXT_FLOOR)} px or more`, () => {
        const sizes = fontSizes()
        expect(sizes.length).toBeGreaterThan(100)
        const tooSmall = sizes.filter(({ value }) =>
            lengths(value).some((size) => !(size >= TEXT_FLOOR))
        )
        expect(tooSmall).toEqual([])
    })
})
