import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RuneType } from '../enums'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import { drawRunes } from '../domain/bag'
import {
    exportFile,
    exportFileName,
    loadAppData,
    parseImport,
    saveAppData,
    STORAGE_KEY
} from './storage'

const sample = () => {
    const [first, second] = DEFAULT_CHARACTERS
    if (!first || !second) throw new Error('The roster is empty')
    const hero = characterFromTemplate(first)
    hero.bag = drawRunes(hero.bag, 3, 'draw', () => 0).bag
    return createCampaign('Winter', [hero, characterFromTemplate(second), customCharacter('Ulf')])
}

describe('storage', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('starts empty when nothing is saved', () => {
        expect(loadAppData()).toEqual({ campaigns: [] })
    })

    it('saves and loads campaigns with their live bags', () => {
        const campaign = sample()
        saveAppData({ campaigns: [campaign] })
        expect(loadAppData()).toEqual({ campaigns: [campaign] })
    })

    it('keeps a copy of unreadable data instead of losing it', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
        localStorage.setItem(STORAGE_KEY, '{broken')
        expect(loadAppData()).toEqual({ campaigns: [] })
        expect(error).toHaveBeenCalled()
        const backup = Object.keys(localStorage).find((key) =>
            key.startsWith(`${STORAGE_KEY}:unreadable:`)
        )
        expect(backup && localStorage.getItem(backup)).toBe('{broken')
    })

    it('rebuilds a live bag that does not match the bag contents', () => {
        const campaign = sample()
        const hero = campaign.characters[0]
        if (!hero) throw new Error('No hero')
        hero.bag = { inBag: [RuneType.Wild], drawn: [], mode: null }
        const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
        const bag = imported?.characters[0]?.bag
        expect(bag?.drawn).toEqual([])
        expect(bag?.inBag).toHaveLength(15)
    })

    it('imports an export file and renames a campaign whose id is in use', () => {
        const campaign = sample()
        const raw = JSON.stringify(exportFile([campaign]))
        const fresh = parseImport(raw, [])
        expect(fresh).toEqual([campaign])
        const again = parseImport(raw, [campaign.id])
        expect(again[0]?.id).not.toBe(campaign.id)
        expect(again[0]?.name).toBe('Winter (imported)')
    })

    it('imports one bare campaign', () => {
        const campaign = sample()
        expect(parseImport(JSON.stringify(campaign), [])).toHaveLength(1)
    })

    it.each([
        ['{nope', 'The file is not valid JSON.'],
        ['[]', 'The file holds no campaign.'],
        [JSON.stringify({ name: '' }), 'The campaign name is missing.'],
        [
            JSON.stringify({
                name: 'X',
                characters: [{ name: 'A', runes: [{ type: 'Fire', count: -1 }] }]
            }),
            'The runes of A are not valid.'
        ]
    ])('rejects an invalid import: %s', (raw, message) => {
        expect(() => parseImport(raw, [])).toThrow(message)
    })

    it('names export files after the campaign and the date', () => {
        expect(exportFileName('Winter of Giants!', new Date('2026-12-12T10:00:00Z'))).toBe(
            'trudvang-winter-of-giants-2026-12-12.json'
        )
    })
})
