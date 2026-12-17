import { describe, expect, it } from 'vitest'
import css from './App.css?raw'

const strip = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '')
const body = strip(css)

/** The declarations of every rule whose selector list holds exactly this selector. */
const declarationsOf = (selector: string, text = body): Record<string, string>[] =>
    [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, selectors = '']) =>
            selectors.split(',').some((item) => item.trim().replace(/\s+/g, ' ') === selector)
        )
        .map(([, , block = '']) =>
            Object.fromEntries(
                block
                    .split(';')
                    .map((line) => line.split(':').map((part) => part.trim()))
                    .filter((pair): pair is [string, string] => pair.length === 2)
            )
        )

const valueOf = (selector: string, property: string): string[] =>
    declarationsOf(selector).flatMap((rule) => (rule[property] ? [rule[property]] : []))

// The states of a slot in a card in hand: the class of each one.
const states = ['', '.is-filled', '.is-target', '.is-dual', '.is-button', '.is-chosen']

describe('the rune slots of a feat card in hand', () => {
    it('have one frame height, whatever the state', () => {
        expect(valueOf('.feat-hand .rune-slot', 'height')).toEqual(['44px'])
        for (const state of states.filter(Boolean)) {
            const selector = `.feat-hand .rune-slot${state}`
            for (const property of ['height', 'min-height', 'max-height'])
                expect(valueOf(selector, property), `${selector} ${property}`).toEqual([])
        }
    })

    it('are a 44 px circle, or a 44 px high pill when dual', () => {
        expect(valueOf('.feat-hand .rune-slot:not(.is-dual)', 'width')).toEqual(['44px'])
        expect(valueOf('.feat-hand .rune-slot.is-dual', 'width')).toEqual([])
    })

    it('hold a 22 px rune, whatever the state', () => {
        expect(valueOf('.feat-hand .rune-slot .rune-image', 'width')).toEqual(['22px'])
        expect(valueOf('.feat-hand .rune-slot .rune-image', 'height')).toEqual(['22px'])
        for (const state of states.filter(Boolean))
            expect(valueOf(`.feat-hand .rune-slot${state} .rune-image`, 'width')).toEqual([])
    })

    it('keep the size of the slots outside the hand', () => {
        expect(valueOf('.rune-slot .rune-image', 'width')).toEqual(['18px'])
    })
})

const sizeProperties = ['height', 'min-height', 'max-height', 'width', 'min-width', 'max-width']
// The sizes that the rules outside the hand may set, and that the hand rules override.
const allowedOutside = new Set([
    '.rune-slot .rune-image|width|18px',
    '.rune-slot .rune-image|height|18px',
    '.rune-slot.is-filled .rune-image|width|22px',
    '.rune-slot.is-filled .rune-image|height|22px',
    '.rune-slot.is-button|min-width|44px',
    '.rune-slot.is-button|min-height|44px'
])

/** The rules that could change the size of a slot of the hand behind the hand rules. */
const sizeViolations = (text: string): string[] =>
    [...strip(text).matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors = '', block = '']) => {
        const declarations = block
            .split(';')
            .map((line) => line.split(':').map((part) => part.trim()))
            .filter((pair): pair is [string, string] => pair.length === 2)
        return selectors
            .split(',')
            .map((item) => item.trim().replace(/\s+/g, ' '))
            .filter((item) => item.includes('.rune-slot') && !item.startsWith('.feat-hand '))
            .flatMap((item) =>
                declarations.flatMap(([property, value]) => {
                    const sizes =
                        sizeProperties.includes(property) ||
                        (item.endsWith('.rune-image') && ['width', 'height'].includes(property))
                    // A border or a padding changes the frame of a slot: only the 1 px border stays.
                    const border =
                        (property === 'border-width' || property === 'border') &&
                        !/^1px\b/.test(value)
                    const key = `${item}|${property}|${value}`
                    return (sizes && !allowedOutside.has(key)) || border ? [key] : []
                })
            )
    })

describe('the rune slot rules outside the hand', () => {
    it('set no size and no border width that the hand rules would not override', () => {
        expect(sizeViolations(css)).toEqual([])
    })

    it('catch a state rule that sets a height, a rune size or a border width', () => {
        expect(sizeViolations(`${css}\n.rune-slot.is-target { height: 30px }`)).toHaveLength(1)
        expect(sizeViolations(`${css}\n.rune-slot.is-filled { width: 28px }`)).toHaveLength(1)
        expect(
            sizeViolations(`${css}\n.rune-slot.is-dual .rune-image { width: 18px }`)
        ).toHaveLength(1)
        expect(sizeViolations(`${css}\n.rune-slot.is-target { border-width: 3px }`)).toHaveLength(1)
    })
})

describe('the state rules of the hand', () => {
    it('change neither the padding nor the border width', () => {
        const hand = [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(
            ([, selectors = '', block = '']) =>
                selectors
                    .split(',')
                    .map((item) => item.trim().replace(/\s+/g, ' '))
                    .filter((item) => item.startsWith('.feat-hand .rune-slot.is-'))
                    .filter(() => /(^|;|\s)(padding|border-width|border)\s*:/.test(block))
        )
        expect(hand).toEqual([])
    })
})
