import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RuneType } from '../enums'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import { drawRunes, freshBag } from '../domain/bag'
import { emptyLuck } from '../domain/luck'
import { emptyProgress } from '../domain/progress'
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

    it('keeps the undo steps in local storage but leaves them out of exports and imports', () => {
        const campaign = sample()
        const hero = campaign.characters[0]
        if (!hero) throw new Error('No hero')
        const withUndo = {
            ...campaign,
            undo: [
                {
                    id: 'u1',
                    characterId: hero.id,
                    kind: 'draw' as const,
                    runes: hero.runes,
                    bag: freshBag(hero.runes),
                    log: [],
                    luck: emptyLuck(),
                    progress: emptyProgress()
                }
            ]
        }
        saveAppData({ campaigns: [withUndo] })
        expect(loadAppData().campaigns[0]?.undo).toHaveLength(1)
        const file = exportFile([withUndo])
        expect(file.campaigns[0]?.undo).toEqual([])
        expect(parseImport(JSON.stringify(withUndo), [])[0]?.undo).toEqual([])
    })

    it('reads a save from before the journal and the luck stats', () => {
        const campaign = sample()
        const { journal: _journal, undo: _undo, ...rest } = campaign
        const old = {
            ...rest,
            characters: rest.characters.map(({ luck: _luck, ...character }) => character)
        }
        const [imported] = parseImport(JSON.stringify(old), [])
        expect(imported?.journal).toEqual({ sessions: [], quests: [], keywords: [] })
        expect(imported?.characters[0]?.luck).toEqual(emptyLuck())
    })

    it('keeps the journal through an export and an import', () => {
        const campaign = {
            ...sample(),
            journal: {
                sessions: [{ id: 's1', date: '2026-12-12', title: 'Night one', notes: 'Wolves' }],
                quests: [{ id: 'q1', title: 'Find the giant', done: true }],
                keywords: ['oath', 'oath', 'raven']
            }
        }
        const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
        expect(imported?.journal.sessions).toEqual(campaign.journal.sessions)
        expect(imported?.journal.quests).toEqual(campaign.journal.quests)
        expect(imported?.journal.keywords).toEqual(['oath', 'raven'])
    })

    it('keeps undo steps of XP, level ups and the Ultimate feat through a reload', () => {
        const campaign = sample()
        const hero = campaign.characters[0]
        if (!hero) throw new Error('No hero')
        const step = (kind: 'xp' | 'level-up' | 'ultimate', id: string) => ({
            id,
            characterId: hero.id,
            kind,
            runes: hero.runes,
            bag: hero.bag,
            log: [],
            luck: emptyLuck(),
            progress: emptyProgress()
        })
        saveAppData({
            campaigns: [
                {
                    ...campaign,
                    undo: [step('xp', 'a'), step('level-up', 'b'), step('ultimate', 'c')]
                }
            ]
        })
        expect(loadAppData().campaigns[0]?.undo.map((entry) => entry.kind)).toEqual([
            'xp',
            'level-up',
            'ultimate'
        ])
    })

    it('drops a class that the app does not know', () => {
        const campaign = sample()
        const [first, ...rest] = campaign.characters
        if (!first) throw new Error('No hero')
        const odd = {
            ...campaign,
            characters: [
                { ...first, progress: { ...first.progress, heroClass: 'Pirate' } },
                ...rest
            ]
        }
        expect(
            parseImport(JSON.stringify(odd), [])[0]?.characters[0]?.progress.heroClass
        ).toBeNull()
    })
})
