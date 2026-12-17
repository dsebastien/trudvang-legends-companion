import { describe, expect, it } from 'vitest'
import css from './App.css?raw'
import { TAP_FLOOR, TAP_TARGETS } from './test/tap-targets'

type Rule = { selectors: string[]; declarations: Record<string, string> }

/** Every rule of App.css, the rules inside a media query included: their sizes apply at a width. */
const rules: Rule[] = [
    ...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)
].map(([, selectors = '', body = '']) => ({
    selectors: selectors
        .split(',')
        .map((selector) => selector.trim())
        .filter(Boolean),
    declarations: Object.fromEntries(
        body
            .split(';')
            .map((line) => line.split(':').map((part) => part.trim()))
            .filter((pair): pair is [string, string] => pair.length === 2 && pair[0] !== '')
    )
}))

const hitAreas = TAP_TARGETS.filter(({ hitArea }) => hitArea)
const floored = TAP_TARGETS.filter(({ hitArea }) => !hitArea)

const tokens = (compound: string): string[] => compound.match(/[.#]?[\w-]+/g) ?? []

/**
 * True when a selector of a rule targets the control: its last part holds every class (or the
 * element) of the last part of the control selector, and the parts before come before it.
 */
const targets = (ruleSelector: string, control: string): boolean => {
    const ruleParts = ruleSelector.split(/\s*[\s>+~]\s*/).filter(Boolean)
    const controlParts = control.split(/\s+/)
    const last = tokens(ruleParts.at(-1)?.replace(/::?[\w-]+(\([^)]*\))?/g, '') ?? '')
    if (!tokens(controlParts.at(-1) ?? '').every((token) => last.includes(token))) return false
    const before = ruleParts.slice(0, -1).flatMap(tokens)
    return controlParts
        .slice(0, -1)
        .flatMap(tokens)
        .every((token) => before.includes(token))
}

/**
 * The size in pixels of a declaration, or null for a value with no px. The test reads only the px
 * values of the sizes (height and min-height, and the widths of a square target): a size in rem,
 * var() or clamp() escapes it. The snapshot tool covers the size measured in the page:
 * `npm run snapshot -- --targets 44`.
 */
const pixels = (value: string | undefined): number | null => {
    const match = /(-?[\d.]+)px/.exec(value ?? '')
    return match?.[1] ? Number(match[1]) : null
}

describe('the tap targets of the one-hand panels', () => {
    it.each(floored)('$selector is declared at least 44 px high', ({ selector }) => {
        const heights = rules
            .filter((rule) => rule.selectors.some((item) => targets(item, selector)))
            .flatMap((rule) => [rule.declarations['height'], rule.declarations['min-height']])
            .map(pixels)
        expect(heights.some((height) => height !== null && height >= TAP_FLOOR)).toBe(true)
    })

    it.each(floored)('$selector never goes under 44 px, at any width', ({ selector, square }) => {
        const sizes = ['height', 'min-height', 'max-height']
        if (square) sizes.push('width', 'min-width', 'max-width', 'flex-basis')
        const under = rules.flatMap((rule) => {
            const selectors = rule.selectors.filter((item) => targets(item, selector))
            if (selectors.length === 0) return []
            // The basis of "flex: 0 0 42px".
            const flex = square ? rule.declarations['flex'] : undefined
            return [...sizes.map((size) => [size, rule.declarations[size]]), ['flex', flex]]
                .filter(([size, value]) => {
                    const px = pixels(size === 'flex' ? value?.split(/\s+/)[2] : value)
                    return px !== null && px < TAP_FLOOR
                })
                .map(([size, value]) => `${selectors.join(', ')} { ${size ?? ''}: ${value ?? ''} }`)
        })
        expect(under).toEqual([])
    })

    it.each(hitAreas)(
        '$selector looks small and has a hit area of at least 44 x 44 px',
        ({ selector }) => {
            const own = rules.filter((rule) =>
                rule.selectors.some((item) => targets(item, selector) && !item.includes('::'))
            )
            const area = rules.filter((rule) =>
                rule.selectors.some((item) => targets(item, selector) && item.endsWith('::after'))
            )
            const heights = own.map((rule) => pixels(rule.declarations['min-height']))
            expect(heights.some((height) => height !== null && height < TAP_FLOOR)).toBe(true)
            const sides = (name: string) => area.map((rule) => pixels(rule.declarations[name]))
            expect(sides('height').some((side) => side !== null && side >= TAP_FLOOR)).toBe(true)
            const declared = (name: string) => area.map((rule) => rule.declarations[name])
            expect(declared('position')).toContain('absolute')
            // Centered on the control, and as wide as its border box (the 1px borders added).
            expect(declared('top')).toContain('50%')
            expect(declared('left')).toContain('50%')
            expect(declared('transform')).toContain('translate(-50%, -50%)')
            expect(declared('width')).toContain('calc(100% + 2px)')
            expect(sides('min-width').some((side) => side !== null && side >= TAP_FLOOR)).toBe(true)
        }
    )

    it('finds the rules of a control inside a part, and not those of another control', () => {
        expect(targets('.free-draw-actions .target-stepper button', '.target-stepper button')).toBe(
            true
        )
        expect(targets('.hero-setup .rune-adjust-button.x:hover', '.rune-adjust-button')).toBe(true)
        expect(targets('.target-stepper span', '.target-stepper button')).toBe(false)
        expect(targets('.button-small', '.button')).toBe(false)
    })
})
