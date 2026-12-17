import { describe, expect, it } from 'vitest'
import css from './App.css?raw'

const body = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** The declarations of every rule whose selector list holds exactly this selector. */
const declarationsOf = (selector: string): Record<string, string>[] =>
    [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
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
