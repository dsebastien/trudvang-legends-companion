import { describe, expect, it } from 'vitest'
import css from './App.css?raw'

const sources = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true
})

/** The declarations of the first rule whose selector is exactly `selector`. */
const declarations = (selector: string): Record<string, string> => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = new RegExp(`^${escaped}\\s*\\{([^}]*)\\}`, 'm').exec(css)
    if (!match?.[1]) throw new Error(`No rule for ${selector} in App.css`)
    const result: Record<string, string> = {}
    for (const line of match[1].replace(/\/\*[\s\S]*?\*\//g, '').split(';')) {
        const colon = line.indexOf(':')
        if (colon > 0) result[line.slice(0, colon).trim()] = line.slice(colon + 1).trim()
    }
    return result
}

const root = declarations(':root')

/** A hex color, with the custom properties of :root resolved. */
const hex = (value: string | undefined): string => {
    const name = /^var\((--[\w-]+)\)$/.exec(value ?? '')?.[1]
    const resolved = name ? root[name] : value
    if (!resolved || !/^#[0-9a-f]{6}$/i.test(resolved))
        throw new Error(`Not a 6-digit hex color: ${value ?? 'nothing'}`)
    return resolved
}

/** The relative luminance of a hex color (WCAG 2). */
const luminance = (color: string): number => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
        const channel = parseInt(color.slice(start, start + 2), 16) / 255
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a: string, b: string): number => {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
    return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)
}

describe('a button with no variant class', () => {
    const button = declarations('.button')

    it('has a dark background of its own, not the light grey of the browser', () => {
        expect(luminance(hex(button['background']))).toBeLessThan(0.05)
    })

    it('has text that reaches the AA contrast ratio on that background', () => {
        expect(contrast(hex(button['color']), hex(button['background']))).toBeGreaterThanOrEqual(
            4.5
        )
    })

    it('has the look of the secondary button', () => {
        const secondary = declarations('.button-secondary')
        expect([button['background'], button['color'], button['border']]).toEqual([
            secondary['background'],
            secondary['color'],
            `1px solid ${secondary['border-color'] ?? 'no color'}`
        ])
    })
})

const VARIANTS = ['button-primary', 'button-secondary', 'button-quiet', 'button-danger']

/** The text of each className attribute of a source: a string, or the whole {...} expression. */
const classNames = (source: string): string[] => {
    const found: string[] = []
    for (const match of source.matchAll(/className=(['{])/g)) {
        const start = match.index + 'className='.length
        if (match[1] === "'") {
            found.push(source.slice(start, source.indexOf("'", start + 1) + 1))
            continue
        }
        let depth = 0
        for (let at = start; at < source.length; at++) {
            if (source[at] === '{') depth++
            if (source[at] === '}') depth--
            if (depth === 0) {
                found.push(source.slice(start, at + 1))
                break
            }
        }
    }
    return found
}

describe('the buttons of the app', () => {
    const withButtonClass = Object.entries(sources).flatMap(([file, source]) =>
        classNames(source)
            .filter((value) => /(^|[\s'`])button(?=[\s'`]|$)/.test(value))
            .map((value) => `${file}: ${value}`)
    )

    it('are found in the components', () => {
        expect(withButtonClass.length).toBeGreaterThan(50)
    })

    it('each name a variant next to the button class', () => {
        expect(
            withButtonClass.filter((entry) => !VARIANTS.some((variant) => entry.includes(variant)))
        ).toEqual([])
    })
})
