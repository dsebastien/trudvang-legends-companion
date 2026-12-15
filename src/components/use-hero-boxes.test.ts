import { describe, expect, it } from 'vitest'
import { Box } from '../enums'
import { ALL_BOXES, parseHeroBoxes } from './use-hero-boxes'

describe('parseHeroBoxes', () => {
    it('reads a saved choice, in the order of the roster', () => {
        const raw = JSON.stringify({ version: 1, boxes: ['Westmark', 'Core box'] })
        expect(parseHeroBoxes(raw)).toEqual([Box.Core, Box.Westmark])
    })

    it('drops a box it does not know', () => {
        const raw = JSON.stringify({ version: 1, boxes: ['Core box', 'Nowhere'] })
        expect(parseHeroBoxes(raw)).toEqual([Box.Core])
    })

    it.each([
        ['nothing saved', null],
        ['text that is not JSON', '{oops'],
        ['a number', '3'],
        ['null', 'null'],
        ['another version', JSON.stringify({ version: 2, boxes: ['Core box'] })],
        ['no version', JSON.stringify({ boxes: ['Core box'] })],
        ['boxes that are not a list', JSON.stringify({ version: 1, boxes: 'Core box' })],
        ['an empty list', JSON.stringify({ version: 1, boxes: [] })],
        ['no known box', JSON.stringify({ version: 1, boxes: ['Nowhere'] })]
    ])('gives every box for %s', (_name, raw) => {
        expect(parseHeroBoxes(raw)).toEqual(ALL_BOXES)
    })
})
