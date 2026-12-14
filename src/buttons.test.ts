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

    // The enabled state. A disabled button keeps these colors at opacity 0.38 (under 3:1), as every
    // secondary button already does: WCAG exempts inactive controls from the contrast ratio.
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

/** The index after the string or template literal that starts at `start`. */
const literalEnd = (text: string, start: number): number => {
    const quote = text[start]
    for (let at = start + 1; at < text.length; at++) {
        if (text[at] === '\\') at++
        else if (text[at] === quote) return at + 1
        else if (quote === '`' && text.startsWith('${', at)) at = blockEnd(text, at + 1) - 1
    }
    return text.length
}

/** The index after the {...} block that starts at `start`. */
const blockEnd = (text: string, start: number): number => {
    let depth = 0
    for (let at = start; at < text.length; at++) {
        const char = text[at]
        if (char === "'" || char === '"' || char === '`') at = literalEnd(text, at) - 1
        else if (char === '{' || char === '(' || char === '[') depth++
        else if (char === '}' || char === ')' || char === ']') {
            depth--
            if (depth === 0) return at + 1
        }
    }
    return text.length
}

/** The indexes of the top-level `?` and `:` of a ternary, or null. */
const ternary = (text: string): [number, number] | null => {
    let question = -1
    let nested = 0
    for (let at = 0; at < text.length; at++) {
        const char = text[at]
        if (char === "'" || char === '"' || char === '`') at = literalEnd(text, at) - 1
        else if (char === '{' || char === '(' || char === '[') at = blockEnd(text, at) - 1
        else if (char === '?' && (text[at + 1] === '.' || text[at + 1] === '?')) at++
        else if (char === '?') {
            if (question < 0) question = at
            else nested++
        } else if (char === ':' && question >= 0) {
            if (nested === 0) return [question, at]
            nested--
        }
    }
    return null
}

/**
 * Each class string that a className expression can give: a string, a template literal (each
 * branch of a ternary inside it), or a ternary of those. A part held in a variable or returned
 * by a call cannot be read here: it counts as no class, so its button classes go unchecked.
 */
const classStrings = (expression: string): string[] => {
    let text = expression.trim()
    if (text.startsWith('{') && blockEnd(text, 0) === text.length) text = text.slice(1, -1).trim()
    const split = ternary(text)
    if (split)
        return [
            ...classStrings(text.slice(split[0] + 1, split[1])),
            ...classStrings(text.slice(split[1] + 1))
        ]
    const quote = text[0]
    if ((quote === "'" || quote === '"') && literalEnd(text, 0) === text.length)
        return [text.slice(1, -1)]
    if (quote !== '`' || literalEnd(text, 0) !== text.length) return ['']
    let results = ['']
    let part = 1
    for (let at = 1; at < text.length - 1; at++) {
        if (!text.startsWith('${', at)) continue
        const end = blockEnd(text, at + 1)
        const statics = text.slice(part, at)
        const options = classStrings(text.slice(at + 1, end))
        results = results.flatMap((head) => options.map((option) => head + statics + option))
        part = end
        at = end - 1
    }
    return results.map((head) => head + text.slice(part, -1))
}

const hasButtonClass = (classes: string): boolean => classes.split(/\s+/).includes('button')

/** True when one of the class strings of the expression has the button class and no variant. */
const lacksVariant = (expression: string): boolean =>
    classStrings(expression).some(
        (classes) =>
            hasButtonClass(classes) && !classes.split(/\s+/).some((name) => VARIANTS.includes(name))
    )

describe('the variant check', () => {
    it.each([
        "'button button-small'",
        "{cond ? 'button button-primary' : 'button'}",
        "{`button ${on ? 'button-primary' : ''}`}",
        "{`button button-small ${a === 'b' ? 'button-quiet' : big ? 'button-danger' : 'x'}`}"
    ])('fails %s, where one branch has no variant', (expression) => {
        expect(lacksVariant(expression)).toBe(true)
    })

    it.each([
        "'button button-quiet button-small'",
        "{cond ? 'button button-primary' : 'button button-secondary'}",
        "{`button button-small ${mode === 'win' ? 'button-primary' : 'button-danger'}`}",
        "{`button button-quiet ${on ? 'is-on' : ''}`}",
        "{`drawn-rune-card is-button${on ? ' is-chosen' : ''}`}"
    ])('passes %s', (expression) => {
        expect(lacksVariant(expression)).toBe(false)
    })
})

describe('the buttons of the app', () => {
    const expressions = Object.entries(sources).flatMap(([file, source]) =>
        classNames(source).map((expression) => ({ file, expression }))
    )

    it('are found in the components', () => {
        expect(
            expressions.filter(({ expression }) => classStrings(expression).some(hasButtonClass))
                .length
        ).toBeGreaterThan(50)
    })

    it('each name a variant next to the button class, in every branch', () => {
        expect(
            expressions
                .filter(({ expression }) => lacksVariant(expression))
                .map(({ file, expression }) => `${file}: ${expression}`)
        ).toEqual([])
    })
})
