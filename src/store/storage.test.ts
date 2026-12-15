import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap, DEFAULT_CHARACTERS } from '../k'
import {
    characterFromTemplate,
    createCampaign,
    customCharacter,
    logEntry
} from '../domain/campaign'
import { freeDraw, freshBag, isBagConsistent, pickRunes, takeOut } from '../domain/bag'
import { gainRune } from '../domain/bag-contents'
import { addDraw, emptyLuck } from '../domain/luck'
import { MAX_UNDO_ENTRIES, newId } from '../domain/campaign'
import { reducer } from './reducer'
import { emptyProgress, FEAT_SLOTS, renameFeat } from '../domain/progress'
import { fullFeatDeck } from '../domain/feat-deck'
import type { AppData, Campaign, CampaignCharacter, FeatCardId } from '../types'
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
    hero.bag = freeDraw(hero.bag, pickRunes(hero.bag.inBag, 3, () => 0).picked) ?? hero.bag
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
                    gained: hero.gained,
                    bag: freshBag(hero.runes),
                    log: [],
                    luck: emptyLuck(),
                    progress: emptyProgress(),
                    exhausted: false,
                    featDeck: hero.featDeck,
                    featMode: hero.featMode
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
            gained: hero.gained,
            bag: hero.bag,
            log: [],
            luck: emptyLuck(),
            progress: emptyProgress(),
            exhausted: false,
            featDeck: hero.featDeck,
            featMode: hero.featMode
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

    it('reads an old save: the bag contents become the starting runes, with no gained rune', () => {
        const campaign = sample()
        const old = {
            ...campaign,
            characters: campaign.characters.map(({ gained: _gained, ...character }) => character),
            undo: campaign.characters.map((character) => ({
                id: `u-${character.id}`,
                characterId: character.id,
                kind: 'edit',
                runes: character.runes,
                bag: character.bag,
                log: [],
                luck: emptyLuck(),
                progress: emptyProgress()
            }))
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
        const [loaded] = loadAppData().campaigns
        const hero = loaded?.characters[0]
        expect(hero?.runes).toEqual(campaign.characters[0]?.runes)
        expect(hero?.gained.every((rune) => rune.count === 0)).toBe(true)
        // The live bag of the old save, with 3 runes on the table, is kept.
        expect(hero?.bag).toEqual(campaign.characters[0]?.bag)
        expect(loaded?.undo).toHaveLength(3)
        expect(loaded?.undo[0]?.gained.every((rune) => rune.count === 0)).toBe(true)

        const [imported] = parseImport(JSON.stringify({ campaigns: [old] }), [])
        expect(imported?.characters[0]?.runes).toEqual(campaign.characters[0]?.runes)
        expect(imported?.characters[0]?.gained.every((rune) => rune.count === 0)).toBe(true)
    })

    it('keeps the gained runes through an export, an import and a reload, with their undo', () => {
        const campaign = sample()
        const [hero, second] = campaign.characters
        if (!hero || !second) throw new Error('No hero')
        const gained = [
            gainRune(gainRune(hero, RuneType.Wild), RuneType.Fire),
            gainRune(second, RuneType.Dark)
        ]
        // An End adventure undo group whose snapshots hold the heroes with no gained rune.
        const step = (before: typeof hero) => ({
            id: `u-${before.id}`,
            characterId: before.id,
            kind: 'end-adventure' as const,
            group: 'g',
            runes: before.runes,
            gained: before.gained,
            bag: before.bag,
            log: [],
            luck: emptyLuck(),
            progress: emptyProgress(),
            exhausted: false,
            featDeck: before.featDeck,
            featMode: before.featMode
        })
        const withGained = {
            ...campaign,
            characters: [...gained, ...campaign.characters.slice(2)],
            undo: [step(hero), step(second)]
        }
        const [imported] = parseImport(JSON.stringify(exportFile([withGained])), [])
        expect(imported?.characters[0]?.gained).toEqual(gained[0]?.gained)
        expect(imported?.characters[0]?.bag).toEqual(gained[0]?.bag)

        saveAppData({ campaigns: [withGained] })
        const [loaded] = loadAppData().campaigns
        if (!loaded) throw new Error('Nothing loaded')
        expect(loaded.characters[0]?.gained).toEqual(gained[0]?.gained)
        expect(loaded.undo.map((entry) => [entry.kind, entry.group])).toEqual([
            ['end-adventure', 'g'],
            ['end-adventure', 'g']
        ])
        const undone = reducer(
            { campaigns: [loaded] },
            {
                type: 'campaign/undo',
                campaignId: loaded.id
            }
        )
        const [first, other] = undone.campaigns[0]?.characters ?? []
        expect(first?.gained).toEqual(hero.gained)
        expect(first?.bag).toEqual(hero.bag)
        expect(other?.gained).toEqual(second.gained)
        expect(other?.bag).toEqual(second.bag)
        expect(undone.campaigns[0]?.undo).toEqual([])
    })

    it('drops a whole undo group that the undo limit would cut', () => {
        const campaign = sample()
        const ids = campaign.characters.map((character) => character.id)
        const [hero] = campaign.characters
        if (!hero) throw new Error('No hero')
        const step = (id: string, characterId: string, group?: string) => ({
            id,
            characterId,
            kind: group ? ('end-adventure' as const) : ('draw' as const),
            ...(group ? { group } : {}),
            runes: hero.runes,
            gained: hero.gained,
            bag: freshBag(hero.runes),
            log: [],
            luck: emptyLuck(),
            progress: emptyProgress(),
            exhausted: false,
            featDeck: hero.featDeck,
            featMode: hero.featMode
        })
        const undo = [
            ...ids.map((characterId, index) => step(`g${index}`, characterId, 'g')),
            ...Array.from({ length: MAX_UNDO_ENTRIES - 1 }, (_, index) =>
                step(`s${index}`, hero.id)
            )
        ]
        saveAppData({ campaigns: [{ ...campaign, undo }] })
        const loaded = loadAppData().campaigns[0]?.undo ?? []
        expect(loaded.map((entry) => entry.id)).toEqual(
            undo.slice(ids.length).map((entry) => entry.id)
        )
    })

    it('loads back a Demon Hunter hero unchanged from a save and from an export file', () => {
        const campaign = sample()
        const [first, ...rest] = campaign.characters
        if (!first) throw new Error('No hero')
        const hunter = {
            ...campaign,
            characters: [
                { ...first, progress: { ...first.progress, heroClass: 'Demon Hunter' } },
                ...rest
            ]
        }
        saveAppData({ campaigns: [hunter] })
        expect(loadAppData()).toEqual({ campaigns: [hunter] })
        expect(parseImport(JSON.stringify(exportFile([hunter])), [])).toEqual([hunter])
    })

    describe('the old spelling Hjalamr', () => {
        /** A campaign saved before the rename: Hjalmar under his old name, and 3 typed names. */
        const oldCampaign = () => {
            const hjalmar = DEFAULT_CHARACTERS.find((item) => item.name === CharacterName.Hjalmar)
            if (!hjalmar) throw new Error('Hjalmar is not in the roster')
            const campaign = createCampaign('Lost Stories', [
                characterFromTemplate(hjalmar),
                customCharacter('Hjalamr'),
                customCharacter('Hjalamr the Bold'),
                customCharacter('hjalamr')
            ])
            const json = JSON.parse(JSON.stringify(campaign)) as {
                characters: { name: string; template: string | null }[]
            }
            const [hero] = json.characters
            if (!hero) throw new Error('No hero')
            hero.name = 'Hjalamr'
            hero.template = 'Hjalamr'
            return { campaign, json }
        }

        const expectRenamed = (loaded: Campaign | undefined, campaign: Campaign) => {
            expect(loaded?.characters.map((hero) => [hero.name, hero.template])).toEqual([
                ['Hjalmar', CharacterName.Hjalmar],
                ['Hjalmar', null],
                ['Hjalamr the Bold', null],
                ['hjalamr', null]
            ])
            // Nothing else changes: the bag, the starting item, the progress.
            expect(loaded?.characters[0]).toEqual(campaign.characters[0])
            expect(loaded?.characters.slice(2)).toEqual(campaign.characters.slice(2))
        }

        it('loads an old save that names Hjalamr as Hjalmar', () => {
            const { campaign, json } = oldCampaign()
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [json] }))
            expectRenamed(loadAppData().campaigns[0], campaign)
        })

        it('imports an old export file that names Hjalamr as Hjalmar', () => {
            const { campaign, json } = oldCampaign()
            const file = { ...exportFile([campaign]), campaigns: [json] }
            expectRenamed(parseImport(JSON.stringify(file), [])[0], campaign)
        })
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

    describe('free draw and the old free mode', () => {
        const { Dark, Earth, Fire, Water, Wind } = RuneType
        /** Lydana: 2 Earth, 2 Fire, 3 Water, 3 Wind, 5 Dark. */
        const lydana = () => {
            const [first] = DEFAULT_CHARACTERS
            if (!first) throw new Error('The roster is empty')
            return characterFromTemplate(first)
        }
        /** A bag of the old free mode: runes on the table with no combat and no test. */
        const oldFreeMode = (
            hero: CampaignCharacter,
            mode: 'draw' | 'test',
            drawn: RuneType[]
        ) => ({
            ...hero,
            bag: { inBag: takeOut(hero.bag.inBag, drawn) ?? [], drawn, mode }
        })

        it('puts the runes of an old Draw 3 or Test 7 back in the bag on load and on import', () => {
            const [, second] = DEFAULT_CHARACTERS
            if (!second) throw new Error('The roster is empty')
            const other = characterFromTemplate(second)
            const old = createCampaign('Winter', [
                oldFreeMode(lydana(), 'draw', [Dark, Fire, Water]),
                oldFreeMode(other, 'test', other.bag.inBag.slice(0, 7))
            ])
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            for (const campaign of [
                loadAppData().campaigns[0],
                parseImport(JSON.stringify(exportFile([old])), [])[0]
            ]) {
                for (const hero of campaign?.characters ?? []) {
                    expect(hero.bag.drawn).toEqual([])
                    expect(hero.bag.mode).toBeNull()
                }
                expect(campaign?.characters[0]?.bag.inBag).toHaveLength(15)
                // The log stays as it was: the return is not a draw of the players.
                expect(campaign?.characters[0]?.log).toEqual([])
            }
        })

        it('keeps the runes of a saved combat and of a saved test on the table', () => {
            const heroes = DEFAULT_CHARACTERS.slice(0, 3).map(characterFromTemplate)
            const [fighter, drawer, tester] = heroes
            if (!fighter || !drawer || !tester) throw new Error('No heroes')
            const campaign = createCampaign('Winter', heroes)
            const ids = (characterId: string) => ({ campaignId: campaign.id, characterId })
            let state: AppData = { campaigns: [campaign] }
            state = reducer(state, { type: 'combat/start', combatId: newId(), ...ids(fighter.id) })
            state = reducer(state, {
                type: 'combat/draw',
                ...ids(fighter.id),
                runes: [Dark, Earth, Wind]
            })
            state = reducer(state, {
                type: 'test/draw',
                ...ids(tester.id),
                test: { type: 'Agility', difficulty: 2 },
                runes: tester.bag.inBag.slice(0, 7)
            })
            const played = state.campaigns[0]
            if (!played) throw new Error('No campaign')
            // The second hero has runes of the old free mode on the table.
            const old = {
                ...played,
                characters: played.characters.map((hero) =>
                    hero.id === drawer.id
                        ? oldFreeMode(hero, 'draw', hero.bag.inBag.slice(0, 2))
                        : hero
                )
            }
            saveAppData({ campaigns: [old] })
            const [loaded] = loadAppData().campaigns
            const [a, b, c] = loaded?.characters ?? []
            expect(a?.bag).toEqual(played.characters[0]?.bag)
            expect(loaded?.combats).toEqual(played.combats)
            expect(b?.bag.drawn).toEqual([])
            expect(b?.bag.inBag).toHaveLength(drawer.bag.inBag.length)
            expect(c?.bag).toEqual(played.characters[2]?.bag)
            expect(c?.test).toEqual({ type: 'Agility', difficulty: 2 })
        })

        it.each([
            {
                kind: 'reset' as const,
                mode: 'draw' as const,
                before: [Earth, Earth, Fire],
                after: [] as RuneType[]
            },
            {
                kind: 'exhaust' as const,
                mode: 'draw' as const,
                before: [Water, Earth, Earth, Fire],
                after: [Water]
            },
            {
                kind: 'reset' as const,
                mode: 'test' as const,
                before: [Earth, Earth, Fire, Fire, Water, Water, Water],
                after: [] as RuneType[]
            }
        ])(
            'undoes an old $kind step whose bag holds runes of the old $mode mode',
            ({ kind, mode, before, after }) => {
                // The old free mode: a draw, then Put all back or Exhaust 3, saved with its undo step.
                const fresh = lydana()
                const drew = oldFreeMode(fresh, mode, before)
                const drawLog = logEntry(mode === 'test' ? 'test' : 'draw', before)
                const luck = addDraw(emptyLuck(), fresh.bag.inBag, before)
                const returned = before.slice(after.length)
                const hero = {
                    ...oldFreeMode(fresh, mode, after),
                    log: [logEntry(kind, returned), drawLog],
                    luck
                }
                const old = {
                    ...createCampaign('Winter', [hero]),
                    undo: [
                        {
                            id: 'u1',
                            characterId: hero.id,
                            kind,
                            runes: hero.runes,
                            gained: hero.gained,
                            bag: drew.bag,
                            log: [drawLog],
                            luck,
                            progress: hero.progress,
                            exhausted: false
                        }
                    ]
                }
                localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
                const [loaded] = loadAppData().campaigns
                if (!loaded) throw new Error('No campaign')
                // The runes of the old mode on the table go back in the bag; the undo step stays.
                expect(loaded.characters[0]?.bag.drawn).toEqual([])
                expect(loaded.undo.map((entry) => entry.kind)).toEqual([kind])

                const ids = { campaignId: loaded.id, characterId: hero.id }
                const undone = reducer(
                    { campaigns: [loaded] },
                    { type: 'campaign/undo', campaignId: loaded.id }
                )
                const back = undone.campaigns[0]?.characters[0]
                expect(back?.bag).toEqual(drew.bag)
                expect(back?.log).toEqual([drawLog])
                expect(back?.luck).toEqual(luck)
                expect(back && isBagConsistent(back.bag, back.runes)).toBe(true)

                // The runes on the table act as a free draw: Put all back takes them.
                const putBack = reducer(undone, { type: 'free/return-all', ...ids })
                const clean = putBack.campaigns[0]?.characters[0]
                expect(clean?.bag.drawn).toEqual([])
                expect(clean?.bag.inBag).toHaveLength(15)
                expect(clean?.log[0]).toEqual(expect.objectContaining({ kind: 'reset' }))
                expect(clean?.log[0]?.runes).toEqual(before)

                // A reload puts them back too.
                saveAppData(undone)
                const reloaded = loadAppData().campaigns[0]?.characters[0]
                expect(reloaded?.bag.drawn).toEqual([])
                expect(reloaded?.bag.inBag).toHaveLength(15)
                expect(reloaded?.log).toEqual([drawLog])
            }
        )

        it('keeps a free draw and its undo steps through a reload and an export', () => {
            const hero = lydana()
            const campaign = createCampaign('Winter', [hero])
            const ids = { campaignId: campaign.id, characterId: hero.id }
            let state: AppData = { campaigns: [campaign] }
            // 9 runes: no 7-rune limit.
            const runes = [Earth, Earth, Fire, Fire, Water, Water, Water, Wind, Dark]
            state = reducer(state, { type: 'free/draw', ...ids, runes })
            state = reducer(state, { type: 'free/return', ...ids, index: 0 })
            const [played] = state.campaigns
            if (!played) throw new Error('No campaign')

            saveAppData(state)
            const [loaded] = loadAppData().campaigns
            expect(loaded?.characters[0]?.bag).toEqual(played.characters[0]?.bag)
            expect(loaded?.characters[0]?.bag.drawn).toHaveLength(8)
            expect(loaded?.characters[0]?.log.map((entry) => entry.kind)).toEqual([
                'return',
                'free'
            ])
            expect(loaded?.undo).toEqual(played.undo)
            expect(loaded?.undo.map((entry) => entry.kind)).toEqual(['free', 'return'])

            const [imported] = parseImport(JSON.stringify(exportFile([played])), [])
            expect(imported?.characters[0]?.bag).toEqual(played.characters[0]?.bag)
            expect(imported?.characters[0]?.log).toEqual(played.characters[0]?.log)
        })
    })

    describe('combat', () => {
        const { Dark, Fire, Water, Wind } = RuneType
        /** A campaign whose first hero is in a combat: 1 group drawn, Fire moved to the Miss track. */
        const inCombat = (): Campaign => {
            const campaign = sample()
            const hero = campaign.characters[0]
            if (!hero) throw new Error('No hero')
            const ids = { campaignId: campaign.id, characterId: hero.id }
            let state: AppData = { campaigns: [campaign] }
            state = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
            state = reducer(state, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
            state = reducer(state, { type: 'combat/move', ...ids, from: 'feats', index: 0 })
            const result = state.campaigns[0]
            if (!result) throw new Error('No campaign')
            return result
        }

        /** The campaign as an app from before several combats saved it: one `combat` field. */
        const singleCombatSave = (campaign: Campaign) => {
            const { combats, undo, ...rest } = campaign
            const old = (list: Campaign['combats']) => {
                const [first] = list
                return first ? { heroes: first.heroes } : null
            }
            return {
                ...rest,
                combat: old(combats),
                undo: undo.map(({ combats: before, ...entry }) =>
                    before === undefined ? entry : { ...entry, combat: old(before) }
                )
            }
        }

        it('reads a save from before combats with no combat', () => {
            const { combats: _combats, ...old } = sample()
            const [imported] = parseImport(JSON.stringify(old), [])
            expect(imported?.combats).toEqual([])
        })

        it('reads a save with one combat field as a list of one combat, undo steps included', () => {
            const campaign = inCombat()
            const old = singleCombatSave(campaign)
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            expect(loaded?.combats).toHaveLength(1)
            expect(loaded?.combats[0]?.heroes).toEqual(campaign.combats[0]?.heroes)
            expect(loaded?.combats[0]?.id).toEqual(expect.any(String))
            // The start step kept "no combat", the other steps the combat before them.
            expect(loaded?.undo.map((entry) => entry.combats?.length)).toEqual([0, 1, 1])
            expect(loaded?.undo[2]?.combats?.[0]?.heroes).toEqual(
                campaign.undo[2]?.combats?.[0]?.heroes
            )
            const [imported] = parseImport(JSON.stringify(old), [])
            expect(imported?.combats[0]?.heroes).toEqual(campaign.combats[0]?.heroes)
        })

        it('reads a planning saved before feat cards: picked by the players, no card yet', () => {
            const campaign = inCombat()
            const old = {
                ...campaign,
                combats: campaign.combats.map((combat) => ({
                    ...combat,
                    heroes: combat.heroes.map(
                        ({ featMode: _mode, featCards: _cards, extraFeats: _extra, ...rest }) =>
                            rest
                    )
                }))
            }
            const [imported] = parseImport(JSON.stringify(old), [])
            expect(imported?.combats[0]?.heroes[0]).toMatchObject({
                featMode: 'pick',
                featCards: [],
                extraFeats: 0
            })
        })

        it('keeps the feat cards of a planning, and drops the cards it cannot read', () => {
            const campaign = inCombat()
            const withCards = (featCards: unknown, extraFeats: unknown) => ({
                ...campaign,
                combats: campaign.combats.map((combat) => ({
                    ...combat,
                    heroes: combat.heroes.map((planning) => ({
                        ...planning,
                        featMode: 'draw',
                        featCards,
                        extraFeats
                    }))
                }))
            })
            const [kept] = parseImport(
                JSON.stringify(withCards(['hero-1', 'ultimate', 'class-3'], 1)),
                []
            )
            expect(kept?.combats[0]?.heroes[0]).toMatchObject({
                featMode: 'draw',
                featCards: ['hero-1', 'ultimate', 'class-3'],
                extraFeats: 1
            })
            const [cleaned] = parseImport(
                JSON.stringify(withCards(['hero-1', 'hero-1', 'nope', 7], -2)),
                []
            )
            expect(cleaned?.combats[0]?.heroes[0]).toMatchObject({
                featCards: ['hero-1'],
                extraFeats: 0
            })
        })

        it('keeps the level of each card in hand, and reads a planning with none as the current level', () => {
            const campaign = inCombat()
            const withLevels = (featLevels: unknown) => ({
                ...campaign,
                combats: campaign.combats.map((combat) => ({
                    ...combat,
                    heroes: combat.heroes.map((planning) => ({
                        ...planning,
                        featMode: 'draw',
                        featCards: ['hero-1', 'class-3'],
                        featLevels
                    }))
                }))
            })
            const [kept] = parseImport(
                JSON.stringify(withLevels({ 'hero-1': 'II', 'class-3': 'Legendary' })),
                []
            )
            expect(kept?.combats[0]?.heroes[0]?.featLevels).toEqual({
                'hero-1': 'II',
                'class-3': 'Legendary'
            })
            // A level it cannot read, a card not in hand, and a value that is no record: dropped.
            const [cleaned] = parseImport(
                JSON.stringify(withLevels({ 'hero-1': 'III', 'hero-2': 'II', 'class-3': 'I' })),
                []
            )
            expect(cleaned?.combats[0]?.heroes[0]?.featLevels).toEqual({ 'class-3': 'I' })
            const [none] = parseImport(JSON.stringify(withLevels('II')), [])
            expect(none?.combats[0]?.heroes[0]).not.toHaveProperty('featLevels')
            // A save from before the levels has none.
            const [old] = parseImport(JSON.stringify(withLevels(undefined)), [])
            expect(old?.combats[0]?.heroes[0]).not.toHaveProperty('featLevels')
        })

        it('reads heroes saved before feat decks: a full deck, the Ultimate feat in it, pick mode', () => {
            const campaign = sample()
            const old = {
                ...campaign,
                characters: campaign.characters.map(
                    ({ featDeck: _deck, featMode: _mode, ...character }, index) =>
                        index === 1
                            ? {
                                  ...character,
                                  progress: { ...character.progress, ultimate: 'Rage' }
                              }
                            : character
                ),
                undo: []
            }
            const [imported] = parseImport(JSON.stringify(old), [])
            const [first, second] = imported?.characters ?? []
            expect(first?.featDeck).toEqual(fullFeatDeck(emptyProgress()))
            expect(first?.featMode).toBe('pick')
            expect(second?.featDeck.deck).toEqual([...FEAT_SLOTS, 'ultimate'])
        })

        it('keeps the feat decks, the feat modes and the cards in hand through a reload and an export', () => {
            const campaign = sample()
            const [hero] = campaign.characters
            if (!hero) throw new Error('No hero')
            const ids = { campaignId: campaign.id, characterId: hero.id }
            const draw = (state: AppData, cards: FeatCardId[]) =>
                reducer(state, {
                    type: 'combat/start',
                    combatId: newId(),
                    ...ids,
                    featModes: { [hero.id]: 'draw' },
                    drawnFeats: { [hero.id]: cards }
                })
            let state: AppData = { campaigns: [campaign] }
            state = draw(state, ['hero-0', 'hero-1', 'class-0', 'class-1'])
            state = reducer(state, {
                type: 'combat/end',
                campaignId: campaign.id,
                combatId: state.campaigns[0]?.combats[0]?.id ?? '',
                end: 'over'
            })
            state = draw(state, ['hero-2', 'hero-3', 'class-2', 'class-3'])
            state = reducer(state, { type: 'combat/more-feat', ...ids, card: 'class-0' })
            const [played] = state.campaigns
            if (!played) throw new Error('No campaign')
            // The deck pile ran out: the discard pile became the deck (R p.25).
            expect(played.characters[0]?.featDeck).toEqual({
                deck: ['hero-0', 'hero-1', 'class-1'],
                discard: []
            })

            saveAppData(state)
            const [loaded] = loadAppData().campaigns
            expect(loaded).toEqual(played)
            const [imported] = parseImport(JSON.stringify(exportFile([played])), [])
            expect(imported?.characters).toEqual(played.characters)
            expect(imported?.combats).toEqual(played.combats)
        })

        it('mends a feat deck that does not match the hero, with the cards in hand left out', () => {
            const campaign = inCombat()
            const withDeck = (featDeck: unknown, featMode: unknown) => ({
                ...campaign,
                characters: campaign.characters.map((character, index) =>
                    index === 0 ? { ...character, featDeck, featMode } : character
                ),
                combats: campaign.combats.map((combat) => ({
                    ...combat,
                    heroes: combat.heroes.map((planning) => ({
                        ...planning,
                        featMode: 'draw',
                        featCards: ['hero-0', 'class-3']
                    }))
                }))
            })
            const [imported] = parseImport(
                JSON.stringify(
                    withDeck(
                        {
                            deck: ['hero-0', 'hero-1', 'hero-1', 'nope', 'ultimate'],
                            discard: ['class-0', 'hero-1']
                        },
                        'sideways'
                    )
                ),
                []
            )
            expect(imported?.characters[0]?.featDeck).toEqual({
                deck: ['hero-1', 'hero-2', 'hero-3', 'class-1', 'class-2'],
                discard: ['class-0']
            })
            expect(imported?.characters[0]?.featMode).toBe('pick')
            const [unreadable] = parseImport(JSON.stringify(withDeck('lost', 'draw')), [])
            expect(unreadable?.characters[0]?.featDeck).toEqual({
                deck: ['hero-1', 'hero-2', 'hero-3', 'class-0', 'class-1', 'class-2'],
                discard: []
            })
            expect(unreadable?.characters[0]?.featMode).toBe('draw')
        })

        it('reads undo steps saved before feat decks with the deck and the mode of the hero now', () => {
            const campaign = inCombat()
            const hero = campaign.characters[0]
            if (!hero) throw new Error('No hero')
            const old = {
                ...campaign,
                undo: campaign.undo.map(({ featDeck: _deck, featMode: _mode, ...entry }) => entry)
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            expect(loaded?.undo).toHaveLength(campaign.undo.length)
            expect(loaded?.undo.every((entry) => entry.featMode === hero.featMode)).toBe(true)
            expect(loaded?.undo[0]?.featDeck).toEqual(hero.featDeck)
        })

        it('loads an old combat whose heroes are all done ready for resolution, not in it', () => {
            const campaign = inCombat()
            const hero = campaign.characters[0]
            if (!hero) throw new Error('No hero')
            const stopped = reducer(
                { campaigns: [campaign] },
                { type: 'combat/stop', campaignId: campaign.id, characterId: hero.id }
            ).campaigns[0]
            if (!stopped) throw new Error('No campaign')
            const old = singleCombatSave(stopped)
            const [imported] = parseImport(JSON.stringify(old), [])
            expect(imported?.combats[0]?.resolution).toBeUndefined()
            expect(imported?.combats[0]?.heroes[0]?.stopped).toBe(true)
        })

        it('keeps two combats and the resolution of one through a reload and an export', () => {
            const campaign = inCombat()
            const [, second, third] = campaign.characters
            if (!second || !third) throw new Error('No party')
            const ids = (id: string) => ({ campaignId: campaign.id, characterId: id })
            let state: AppData = { campaigns: [campaign] }
            state = reducer(state, {
                type: 'combat/start',
                combatId: newId(),
                ...ids(second.id),
                others: [third.id]
            })
            state = reducer(state, { type: 'combat/stop', ...ids(second.id) })
            state = reducer(state, { type: 'combat/stop', ...ids(third.id) })
            state = reducer(state, {
                type: 'combat/resolve',
                campaignId: campaign.id,
                combatId: state.campaigns[0]?.combats[1]?.id ?? ''
            })
            const [both] = state.campaigns
            if (!both) throw new Error('No campaign')
            expect(both.combats).toHaveLength(2)
            expect(both.combats[1]?.resolution).toHaveLength(2)

            saveAppData(state)
            const [loaded] = loadAppData().campaigns
            expect(loaded?.combats).toEqual(both.combats)
            expect(loaded?.undo).toEqual(both.undo)
            expect(loaded?.undo.at(-1)?.kind).toBe('combat-resolve')
            const [imported] = parseImport(JSON.stringify(exportFile([both])), [])
            expect(imported?.combats).toEqual(both.combats)
        })

        it('numbers the combats of old data in list order, and keeps saved numbers', () => {
            const campaign = inCombat()
            const second = campaign.characters[1]
            if (!second) throw new Error('No hero')
            const both = reducer(
                { campaigns: [campaign] },
                {
                    type: 'combat/start',
                    combatId: newId(),
                    campaignId: campaign.id,
                    characterId: second.id
                }
            ).campaigns[0]
            if (!both) throw new Error('No campaign')
            const old = {
                ...both,
                combats: both.combats.map(({ number: _number, ...combat }) => combat)
            }
            const [imported] = parseImport(JSON.stringify(old), [])
            expect(imported?.combats.map((combat) => combat.number)).toEqual([1, 2])
            // Saved numbers stay; a number used twice goes to the lowest free one.
            const saved = {
                ...both,
                combats: both.combats.map((combat) => ({ ...combat, number: 4 }))
            }
            const [read] = parseImport(JSON.stringify(saved), [])
            expect(read?.combats.map((combat) => combat.number)).toEqual([4, 1])
        })

        it('keeps a hero in one combat only and drops a resolution that does not match', () => {
            const campaign = inCombat()
            const [first] = campaign.combats
            if (!first) throw new Error('No combat')
            const twice = { ...campaign, combats: [first, { ...first, id: 'again' }] }
            const [imported] = parseImport(JSON.stringify(twice), [])
            expect(imported?.combats).toEqual([first])
            // The hero still plans: a saved resolution is not valid.
            const early = {
                ...campaign,
                combats: [
                    {
                        ...first,
                        resolution: [
                            {
                                characterId: first.heroes[0]?.characterId,
                                zone: 'negative',
                                heroCardMiss: true
                            }
                        ]
                    }
                ]
            }
            const [read] = parseImport(JSON.stringify(early), [])
            expect(read?.combats[0]?.resolution).toBeUndefined()
        })

        it('keeps a combat in progress through a reload', () => {
            const campaign = inCombat()
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded?.combats).toEqual(campaign.combats)
            expect(loaded?.characters[0]?.bag).toEqual(campaign.characters[0]?.bag)
        })

        it('keeps the combat undo steps through a reload', () => {
            const campaign = inCombat()
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded?.undo.map((entry) => entry.kind)).toEqual([
                'combat-start',
                'combat-draw',
                'combat-move'
            ])
            expect(loaded?.undo).toEqual(campaign.undo)
        })

        it('keeps the undo step of a combat over through a reload', () => {
            const campaign = inCombat()
            const ended = reducer(
                { campaigns: [campaign] },
                {
                    type: 'combat/end',
                    campaignId: campaign.id,
                    combatId: campaign.combats[0]?.id ?? '',
                    end: 'over'
                }
            ).campaigns[0]
            if (!ended) throw new Error('No campaign')
            saveAppData({ campaigns: [ended] })
            const [loaded] = loadAppData().campaigns
            expect(loaded?.combats).toEqual([])
            expect(loaded?.undo).toEqual(ended.undo)
            expect(loaded?.undo.at(-1)?.kind).toBe('combat-end')
            expect(loaded?.undo.at(-1)?.combats).toEqual(campaign.combats)
        })

        it('keeps the undo step of enemies defeated through a reload, and undoes it', () => {
            const campaign = inCombat()
            const ended = reducer(
                { campaigns: [campaign] },
                {
                    type: 'combat/end',
                    campaignId: campaign.id,
                    combatId: campaign.combats[0]?.id ?? '',
                    end: 'victory'
                }
            ).campaigns[0]
            if (!ended) throw new Error('No campaign')
            expect(ended.characters[0]?.progress.xp).toBe(1)
            saveAppData({ campaigns: [ended] })
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            expect(loaded.undo).toEqual(ended.undo)
            expect(loaded.undo.at(-1)?.kind).toBe('combat-victory')
            const undone = reducer(
                { campaigns: [loaded] },
                { type: 'campaign/undo', campaignId: loaded.id }
            ).campaigns[0]
            expect(undone?.combats).toEqual(campaign.combats)
            expect(undone?.characters[0]?.progress.xp).toBe(0)
            expect(undone?.characters[0]?.bag).toEqual(campaign.characters[0]?.bag)
        })

        it('keeps a combat through an export and an import', () => {
            const campaign = inCombat()
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.combats).toEqual(campaign.combats)
        })

        it('drops the planning of a hero whose runes on the table do not match', () => {
            const campaign = inCombat()
            const [hero, ...rest] = campaign.characters
            if (!hero) throw new Error('No hero')
            const broken = {
                ...campaign,
                characters: [{ ...hero, bag: freshBag(hero.runes) }, ...rest]
            }
            const [imported] = parseImport(JSON.stringify(broken), [])
            expect(imported?.combats).toEqual([])
        })

        /**
         * Volgr in a combat with feat cards drawn in the app: Fire on the first slot of Shield
         * Bash, a Wind rune still to place, a Dark rune on the Miss track.
         */
        const onSlots = (): Campaign => {
            const volgr = DEFAULT_CHARACTERS.find(
                (character) => character.name === CharacterName.Volgr
            )
            if (!volgr) throw new Error('No Volgr')
            const hero = characterFromTemplate(volgr)
            const campaign = createCampaign('Winter', [hero])
            const ids = { campaignId: campaign.id, characterId: hero.id }
            let state: AppData = { campaigns: [campaign] }
            state = reducer(state, {
                type: 'combat/start',
                combatId: newId(),
                ...ids,
                featModes: { [hero.id]: 'draw' },
                drawnFeats: { [hero.id]: ['hero-0', 'hero-2', 'class-0', 'class-2'] }
            })
            state = reducer(state, { type: 'combat/draw', ...ids, runes: [Fire, Dark, Wind] })
            state = reducer(state, {
                type: 'combat/place',
                ...ids,
                source: { from: 'toPlace', index: 0 },
                to: { card: 'hero-0', slot: 0 }
            })
            const result = state.campaigns[0]
            if (!result) throw new Error('No campaign')
            return result
        }
        /** The campaign with the planning of its hero changed. */
        const withPlanning = (campaign: Campaign, change: (planning: object) => object) => ({
            ...campaign,
            combats: campaign.combats.map((combat) => ({
                ...combat,
                heroes: combat.heroes.map(change)
            }))
        })

        it('keeps the runes on rune slots and the runes to place through a reload and an export', () => {
            const campaign = onSlots()
            expect(campaign.combats[0]?.heroes[0]).toMatchObject({
                onFeats: [{ type: Fire, group: 1, on: { card: 'hero-0', slot: 0 } }],
                toPlace: [{ type: Wind, group: 1 }]
            })
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded?.combats).toEqual(campaign.combats)
            expect(loaded?.undo).toEqual(campaign.undo)
            expect(loaded?.undo.at(-1)?.kind).toBe('rune-place')
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.combats).toEqual(campaign.combats)
        })

        /** Volgr with Fire on the first slot of Shield Bash, then Shield Bash discarded. */
        const discarded = (): Campaign => {
            const volgr = DEFAULT_CHARACTERS.find(
                (character) => character.name === CharacterName.Volgr
            )
            if (!volgr) throw new Error('No Volgr')
            const hero = characterFromTemplate(volgr)
            const campaign = createCampaign('Winter', [hero])
            const ids = { campaignId: campaign.id, characterId: hero.id }
            let state: AppData = { campaigns: [campaign] }
            state = reducer(state, {
                type: 'combat/start',
                combatId: newId(),
                ...ids,
                featModes: { [hero.id]: 'draw' },
                drawnFeats: { [hero.id]: ['hero-0', 'hero-2', 'class-0', 'class-2'] }
            })
            state = reducer(state, { type: 'combat/draw', ...ids, runes: [Fire, Dark] })
            state = reducer(state, {
                type: 'combat/place',
                ...ids,
                source: { from: 'toPlace', index: 0 },
                to: { card: 'hero-0', slot: 0 }
            })
            state = reducer(state, { type: 'combat/discard-feat', ...ids, card: 'hero-0' })
            const result = state.campaigns[0]
            if (!result) throw new Error('No campaign')
            return result
        }

        it('keeps the discarded cards, their runes and the undo step through a reload and an export', () => {
            const campaign = discarded()
            expect(campaign.combats[0]?.heroes[0]).toMatchObject({
                onFeats: [],
                discarded: [{ card: 'hero-0', runes: [Fire], level: 'I' }]
            })
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded?.combats).toEqual(campaign.combats)
            expect(loaded?.characters[0]?.featDeck).toEqual(campaign.characters[0]?.featDeck)
            expect(loaded?.undo).toEqual(campaign.undo)
            expect(loaded?.undo.at(-1)?.kind).toBe('feat-discard')
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.combats).toEqual(campaign.combats)
        })

        it('reads a planning with no discarded card, and drops the discarded cards it cannot read', () => {
            const [old] = parseImport(JSON.stringify(inCombat()), [])
            expect(old?.combats[0]?.heroes[0]).not.toHaveProperty('discarded')
            const campaign = discarded()
            const withDiscarded = (list: unknown) =>
                withPlanning(campaign, (planning) => ({ ...planning, discarded: list }))
            const [cleaned] = parseImport(
                JSON.stringify(
                    withDiscarded([
                        { card: 'nope', runes: [] },
                        { card: 'hero-0', runes: [Fire], level: 'III' },
                        { card: 'class-3', runes: 'Fire' },
                        7
                    ])
                ),
                []
            )
            expect(cleaned?.combats[0]?.heroes[0]?.discarded).toEqual([
                { card: 'hero-0', runes: [Fire] }
            ])
            // A Dark rune never sits on a rune slot; runes that are not the drawn runes of the bag.
            const [dark] = parseImport(
                JSON.stringify(withDiscarded([{ card: 'hero-0', runes: [Dark] }])),
                []
            )
            expect(dark?.combats).toEqual([])
            const [none] = parseImport(JSON.stringify(withDiscarded([])), [])
            expect(none?.combats).toEqual([])
        })

        it('reads a planning saved before rune slots: its runes stay on a feat, none to place', () => {
            const campaign = inCombat()
            const old = withPlanning(campaign, (planning) => {
                const { toPlace: _toPlace, ...rest } = planning as { toPlace: unknown }
                return rest
            })
            const [imported] = parseImport(JSON.stringify(old), [])
            expect(imported?.combats[0]?.heroes[0]).toMatchObject({
                onFeats: [{ type: Water, group: 1 }],
                toPlace: []
            })
            expect(imported?.combats[0]?.heroes[0]?.onFeats[0]).not.toHaveProperty('on')
        })

        it('keeps a rune on a feat with no slot when its slot cannot be read, and it stays there', () => {
            const campaign = onSlots()
            const fire = (on: unknown) => ({ type: Fire, group: 1, on })
            const broken = (onFeats: unknown[], toPlace?: unknown[]) =>
                parseImport(
                    JSON.stringify(
                        withPlanning(campaign, (planning) => ({
                            ...planning,
                            onFeats,
                            ...(toPlace ? { toPlace } : {})
                        }))
                    ),
                    []
                )[0]?.combats[0]?.heroes[0]?.onFeats
            // The rune was on a slot: it sat on a card, so it may not take a slot later (R p.19).
            const kept = { type: Fire, group: 1, stays: true }
            // A slot that is not a slot, or on a card that is not in hand.
            expect(broken([fire({ card: 'hero-0', slot: -1 })])).toEqual([kept])
            expect(broken([fire('hero-0')])).toEqual([kept])
            expect(broken([fire({ card: 'hero-3', slot: 0 })])).toEqual([kept])
            // A slot that an earlier rune holds: the second rune loses it.
            const slot = { card: 'hero-0', slot: 0 }
            expect(broken([fire(slot), { type: Wind, group: 1, on: slot }], [])).toEqual([
                { type: Fire, group: 1, on: slot },
                { type: Wind, group: 1, stays: true }
            ])
        })

        /**
         * Volgr in a combat with a mixed hand drawn in the app: Kick (a typed name, no slot data)
         * and Parry (Wind, Earth). Wind, Wind, Dark: the second Wind rune goes on Kick by
         * default, and a tap puts the first one there too. Parry keeps its slots free.
         */
        const onTypedCard = () => {
            const volgr = DEFAULT_CHARACTERS.find(
                (character) => character.name === CharacterName.Volgr
            )
            if (!volgr) throw new Error('No Volgr')
            const hero = characterFromTemplate(volgr)
            hero.progress = renameFeat(hero.progress, 'hero-1', 'Kick')
            const campaign = createCampaign('Winter', [hero])
            const ids = { campaignId: campaign.id, characterId: hero.id }
            let state: AppData = { campaigns: [campaign] }
            state = reducer(state, {
                type: 'combat/start',
                combatId: newId(),
                ...ids,
                featModes: { [hero.id]: 'draw' },
                drawnFeats: { [hero.id]: ['hero-1', 'hero-2'] }
            })
            state = reducer(state, { type: 'combat/draw', ...ids, runes: [Wind, Wind, Dark] })
            state = reducer(state, {
                type: 'combat/place',
                ...ids,
                source: { from: 'toPlace', index: 0 },
                to: null
            })
            const result = state.campaigns[0]
            if (!result) throw new Error('No campaign')
            /** A tap that puts the first rune on the feats on the Wind slot of Parry. */
            const toParry = (loaded: Campaign) =>
                reducer(
                    { campaigns: [loaded] },
                    {
                        type: 'combat/place',
                        ...ids,
                        source: { from: 'feats', index: 0 },
                        to: { card: 'hero-2', slot: 0 }
                    }
                ).campaigns[0]?.combats[0]?.heroes[0]?.onFeats[0]
            return { campaign: result, toParry }
        }

        it('keeps the runes on a typed card on it through a reload, an export and an undo', () => {
            const { campaign, toParry } = onTypedCard()
            const onCard = { type: Wind, group: 1, stays: true }
            expect(campaign.combats[0]?.heroes[0]?.onFeats).toEqual([onCard, onCard])
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            expect(loaded.combats).toEqual(campaign.combats)
            expect(loaded.undo).toEqual(campaign.undo)
            expect(toParry(loaded)).toEqual(onCard)
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            if (!imported) throw new Error('No campaign')
            expect(imported.combats).toEqual(campaign.combats)
            expect(toParry(imported)).toEqual(onCard)
            // Undo takes the tap back: the rune that went on Kick by itself keeps its record.
            const undone = reducer(
                { campaigns: [loaded] },
                { type: 'campaign/undo', campaignId: loaded.id }
            ).campaigns[0]
            expect(undone?.combats[0]?.heroes[0]?.onFeats).toEqual([onCard])
        })

        it('lets the loose runes of an old save with no record take a slot, as before', () => {
            const { campaign, toParry } = onTypedCard()
            const old = withPlanning(campaign, (planning) => {
                const { onFeats } = planning as { onFeats: { stays?: boolean }[] }
                return {
                    ...planning,
                    onFeats: onFeats.map(({ stays: _stays, ...rune }) => rune)
                }
            })
            saveAppData({ campaigns: [old as Campaign] })
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            expect(loaded.combats[0]?.heroes[0]?.onFeats).toEqual([
                { type: Wind, group: 1 },
                { type: Wind, group: 1 }
            ])
            expect(toParry(loaded)).toEqual({
                type: Wind,
                group: 1,
                on: { card: 'hero-2', slot: 0 }
            })
        })

        it('drops the planning of a hero with a Dark rune to place', () => {
            const campaign = onSlots()
            const dark = withPlanning(campaign, (planning) => ({
                ...planning,
                toPlace: [{ type: Dark, group: 1 }]
            }))
            const hero = campaign.characters[0]
            if (!hero) throw new Error('No hero')
            const [imported] = parseImport(
                JSON.stringify({
                    ...dark,
                    characters: [{ ...hero, bag: { ...hero.bag, drawn: [Fire, Dark, Dark] } }]
                }),
                []
            )
            expect(imported?.combats).toEqual([])
        })

        it('reads a save from before the exhausted hero card with every card ready', () => {
            const campaign = inCombat()
            const old = {
                ...campaign,
                characters: campaign.characters.map(
                    ({ exhausted: _exhausted, ...character }) => character
                ),
                undo: campaign.undo.map(({ exhausted: _exhausted, ...entry }) => entry)
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            expect(loaded?.characters.map((character) => character.exhausted)).toEqual([
                false,
                false,
                false
            ])
            expect(loaded?.undo.map((entry) => entry.exhausted)).toEqual([false, false, false])
            const [imported] = parseImport(JSON.stringify(old), [])
            expect(imported?.characters.map((character) => character.exhausted)).toEqual([
                false,
                false,
                false
            ])
        })

        it('reads an old undo step with the exhausted card the hero has now', () => {
            const campaign = inCombat()
            const [hero, ...rest] = campaign.characters
            if (!hero) throw new Error('No hero')
            const old = {
                ...campaign,
                characters: [{ ...hero, exhausted: true }, ...rest],
                undo: campaign.undo.map(({ exhausted: _exhausted, ...entry }) => entry)
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            expect(loaded?.characters[0]?.exhausted).toBe(true)
            expect(loaded?.undo.map((entry) => entry.exhausted)).toEqual([true, true, true])
        })

        it('keeps the exhausted hero card and its undo steps through a reload and an export', () => {
            const campaign = inCombat()
            const hero = campaign.characters[0]
            if (!hero) throw new Error('No hero')
            const ids = { campaignId: campaign.id, characterId: hero.id }
            let state: AppData = { campaigns: [campaign] }
            state = reducer(state, { type: 'combat/draw', ...ids, runes: [Dark, Dark, Fire] })
            state = reducer(state, { type: 'combat/exhaust', ...ids })
            state = reducer(state, {
                type: 'combat/end',
                campaignId: campaign.id,
                combatId: campaign.combats[0]?.id ?? '',
                end: 'over'
            })
            state = reducer(state, { type: 'character/refresh', ...ids })
            state = reducer(state, { type: 'character/exhaust', ...ids })
            const [exhausted] = state.campaigns
            if (!exhausted) throw new Error('No campaign')

            saveAppData(state)
            const [loaded] = loadAppData().campaigns
            expect(loaded?.characters[0]?.exhausted).toBe(true)
            expect(loaded?.undo).toEqual(exhausted.undo)
            expect(loaded?.undo.map((entry) => entry.kind).slice(-5)).toEqual([
                'combat-draw',
                'exhaust-card',
                'combat-end',
                'refresh',
                'forced-exhaust'
            ])

            const [imported] = parseImport(JSON.stringify(exportFile([exhausted])), [])
            expect(imported?.characters[0]?.exhausted).toBe(true)
            expect(imported?.characters.slice(1).every((character) => !character.exhausted)).toBe(
                true
            )
        })

        it('drops a Miss track of more than 5 runes', () => {
            const campaign = inCombat()
            const combat = campaign.combats[0]
            const planning = combat?.heroes[0]
            if (!planning) throw new Error('No planning')
            const tooMany = Array.from({ length: 6 }, () => ({ type: Dark, group: 1 }))
            const broken = {
                ...campaign,
                combats: [{ ...combat, heroes: [{ ...planning, missTrack: tooMany }] }]
            }
            const [imported] = parseImport(JSON.stringify(broken), [])
            expect(imported?.combats).toEqual([])
        })
    })
    describe('tests', () => {
        const { Dark, Earth, Fire, Water, Wind } = RuneType
        const first = [Fire, Fire, Wind, Dark, Dark, Water, Earth]
        /** A campaign whose first hero (Lydana) drew for a Strength 2 test, then drew again. */
        const inTest = (): Campaign => {
            const campaign = sample()
            const hero = campaign.characters[0]
            if (!hero) throw new Error('No hero')
            const ids = { campaignId: campaign.id, characterId: hero.id }
            let state: AppData = { campaigns: [campaign] }
            state = reducer(state, {
                type: 'test/draw',
                ...ids,
                test: { type: 'Strength', difficulty: 2 },
                runes: first
            })
            state = reducer(state, {
                type: 'test/redraw',
                ...ids,
                runes: [Dark, Dark, Dark, Wind, Wind, Water, Water]
            })
            const result = state.campaigns[0]
            if (!result) throw new Error('No campaign')
            return result
        }

        it('reads a save from before tests with no test', () => {
            const campaign = inTest()
            const old = {
                ...campaign,
                characters: campaign.characters.map(({ test: _test, ...character }) => character),
                undo: campaign.undo.map(({ test: _test, ...entry }) => entry)
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            expect(loaded?.characters.map((character) => character.test)).toEqual([
                null,
                null,
                null
            ])
            expect(loaded?.undo.map((entry) => entry.test)).toEqual([null, null])
            const [imported] = parseImport(JSON.stringify(old), [])
            expect(imported?.characters[0]?.test).toBeNull()
        })

        it('keeps a test in progress and its undo steps through a reload and an export', () => {
            const campaign = inTest()
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded?.characters[0]?.test).toEqual({ type: 'Strength', difficulty: 2 })
            expect(loaded?.characters[0]?.bag).toEqual(campaign.characters[0]?.bag)
            expect(loaded?.undo).toEqual(campaign.undo)
            expect(loaded?.undo.map((entry) => entry.kind).slice(-2)).toEqual([
                'test-draw',
                'test-redraw'
            ])
            expect(loaded?.undo.at(-1)?.test).toEqual({ type: 'Strength', difficulty: 2 })

            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.characters[0]?.test).toEqual({ type: 'Strength', difficulty: 2 })
            expect(imported?.characters[1]?.test).toBeNull()
        })

        it('drops a test of an unknown type or a difficulty out of 1 to 7', () => {
            const campaign = inTest()
            const [hero, ...rest] = campaign.characters
            if (!hero) throw new Error('No hero')
            for (const test of [
                { type: 'Luck', difficulty: 2 },
                { type: 'Strength', difficulty: 0 },
                { type: 'Strength', difficulty: 8 },
                { type: 'Strength' },
                'Strength'
            ]) {
                const broken = { ...campaign, characters: [{ ...hero, test }, ...rest] }
                const [imported] = parseImport(JSON.stringify(broken), [])
                expect(imported?.characters[0]?.test).toBeNull()
            }
        })
    })

    describe('health and Chronicle points', () => {
        /** A campaign of the app before health tracking: no health field on the heroes. */
        const beforeHealth = (campaign: Campaign) => ({
            ...campaign,
            characters: campaign.characters.map(
                ({ maxHealth: _max, health: _health, chroniclePoints: _points, ...character }) =>
                    character
            ),
            undo: campaign.undo.map(
                ({ maxHealth: _max, health: _health, chroniclePoints: _points, ...entry }) => entry
            )
        })

        const played = () => {
            const campaign = sample()
            const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
            const [first, , custom] = campaign.characters
            if (!first || !custom) throw new Error('No hero')
            let next = reducer(state, {
                type: 'character/health',
                campaignId: campaign.id,
                characterId: first.id,
                delta: -1
            })
            next = reducer(next, {
                type: 'character/max-health',
                campaignId: campaign.id,
                characterId: custom.id,
                maxHealth: 7
            })
            next = reducer(next, {
                type: 'character/chronicle',
                campaignId: campaign.id,
                characterId: custom.id,
                delta: 1
            })
            const [result] = next.campaigns
            if (!result) throw new Error('No campaign')
            return result
        }

        it('loads an old save with the defaults: no max health, no health, 0 Chronicle points', () => {
            const old = beforeHealth(played())
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            for (const hero of loaded?.characters ?? [])
                expect(hero).toMatchObject({ maxHealth: null, health: null, chroniclePoints: 0 })
            // The undo steps of the old save keep the tracks the hero has when they are undone.
            expect(loaded?.undo).toHaveLength(3)
            for (const entry of loaded?.undo ?? []) {
                expect(entry.maxHealth).toBeUndefined()
                expect(entry.health).toBeUndefined()
                expect(entry.chroniclePoints).toBeUndefined()
            }
        })

        it('imports an old export file with the defaults', () => {
            const campaign = played()
            const old = { ...exportFile([campaign]), campaigns: [beforeHealth(campaign)] }
            const [imported] = parseImport(JSON.stringify(old), [])
            for (const hero of imported?.characters ?? [])
                expect(hero).toMatchObject({ maxHealth: null, health: null, chroniclePoints: 0 })
        })

        it('keeps the tracks and their undo steps through a reload, and the tracks through an export', () => {
            const campaign = played()
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded).toEqual(campaign)
            expect(loaded?.undo.map((entry) => entry.kind)).toEqual([
                'health',
                'max-health',
                'chronicle'
            ])
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.characters).toEqual(campaign.characters)
            expect(imported?.characters[0]?.health).toBe(7)
            expect(imported?.characters[2]).toMatchObject({ maxHealth: 7, chroniclePoints: 1 })
        })

        it('clamps health and Chronicle points into the track, and drops a max health off it', () => {
            const campaign = played()
            const odd = (changes: Record<string, unknown>) =>
                parseImport(
                    JSON.stringify({
                        ...campaign,
                        characters: campaign.characters.map((hero) => ({ ...hero, ...changes }))
                    }),
                    []
                )[0]?.characters[2]
            expect(odd({ maxHealth: 0 })?.maxHealth).toBeNull()
            expect(odd({ maxHealth: 13 })?.maxHealth).toBeNull()
            expect(odd({ maxHealth: '9' })?.maxHealth).toBeNull()
            expect(odd({ maxHealth: 9, health: -1 })?.health).toBe(0)
            expect(odd({ maxHealth: 9, health: 2.5 })?.health).toBeNull()
            expect(odd({ maxHealth: 9, health: 0 })?.health).toBe(0)
            expect(odd({ maxHealth: 8, health: 12 })?.health).toBe(8)
            // Back in the game gives 6 even above a max health under 6 (R p.33).
            expect(odd({ maxHealth: 4, health: 6 })?.health).toBe(6)
            expect(odd({ maxHealth: 4, health: 7 })?.health).toBe(6)
            expect(odd({ chroniclePoints: 13 })?.chroniclePoints).toBe(12)
            expect(odd({ chroniclePoints: -2 })?.chroniclePoints).toBe(0)
            expect(odd({ chroniclePoints: 1.5 })?.chroniclePoints).toBe(0)
            expect(odd({ chroniclePoints: 12 })?.chroniclePoints).toBe(12)
        })

        it('undoes a step saved before health tracking and keeps the tracks the hero has now', () => {
            const campaign = played()
            const [first] = campaign.characters
            if (!first) throw new Error('No hero')
            // The heroes have tracks, but the undo steps come from before health tracking.
            const old = {
                ...beforeHealth(campaign),
                characters: campaign.characters
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            const ids = { campaignId: loaded.id, characterId: first.id }
            let state = reducer(
                { campaigns: [loaded] },
                { type: 'character/health', ...ids, delta: -1 }
            )
            const hero = () => state.campaigns[0]?.characters[0]
            expect(hero()?.health).toBe(6)
            state = reducer(state, { type: 'campaign/undo', campaignId: loaded.id })
            expect(hero()?.health).toBe(7)
            // The oldest steps have no tracks: the undo keeps the health and points of now.
            for (let i = 0; i < 3; i++)
                state = reducer(state, { type: 'campaign/undo', campaignId: loaded.id })
            expect(state.campaigns[0]?.undo).toEqual([])
            expect(
                state.campaigns[0]?.characters.map((item) => [item.health, item.chroniclePoints])
            ).toEqual(campaign.characters.map((item) => [item.health, item.chroniclePoints]))
        })

        it('drops the health of a hero whose max health is unknown', () => {
            const campaign = played()
            const [first] = campaign.characters
            if (!first) throw new Error('No hero')
            const odd = {
                ...campaign,
                characters: [{ ...first, template: null, maxHealth: null, health: 4 }]
            }
            expect(parseImport(JSON.stringify(odd), [])[0]?.characters[0]?.health).toBeNull()
        })
    })

    describe('Hum tokens', () => {
        /** A campaign of the app before Hum tokens: no Hum token field on the heroes and steps. */
        const beforeHum = (campaign: Campaign) => ({
            ...campaign,
            characters: campaign.characters.map(({ humTokens: _hum, ...character }) => character),
            undo: campaign.undo.map(({ humTokens: _hum, ...entry }) => entry)
        })

        /** Vorkal with 3 Hum tokens, and Maelling. */
        const played = () => {
            const vorkal = charMap.get(CharacterName.Vorkal)
            const maelling = charMap.get(CharacterName.Maelling)
            if (!vorkal || !maelling) throw new Error('Not in the roster')
            const campaign = createCampaign('Darkwoods', [
                characterFromTemplate(vorkal),
                characterFromTemplate(maelling)
            ])
            const [hero] = campaign.characters
            if (!hero) throw new Error('No hero')
            let state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
            for (let tap = 0; tap < 3; tap++)
                state = reducer(state, {
                    type: 'character/hum-tokens',
                    campaignId: campaign.id,
                    characterId: hero.id,
                    delta: 1
                })
            const [result] = state.campaigns
            if (!result) throw new Error('No campaign')
            return result
        }

        it('keeps the Hum tokens and their undo step through a reload and an export', () => {
            const campaign = played()
            expect(campaign.characters[0]?.humTokens).toBe(3)
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded).toEqual(campaign)
            expect(loaded?.undo.map((entry) => [entry.kind, entry.humTokens])).toEqual([
                ['hum-tokens', 0]
            ])
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.characters).toEqual(campaign.characters)
        })

        it('loads an old save and an old export file with 0 Hum tokens', () => {
            const old = beforeHum(played())
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            for (const hero of loaded?.characters ?? []) expect(hero.humTokens).toBe(0)
            for (const entry of loaded?.undo ?? []) expect(entry.humTokens).toBeUndefined()
            const [imported] = parseImport(
                JSON.stringify({ ...exportFile([played()]), campaigns: [old] }),
                []
            )
            expect(imported?.characters.map((hero) => hero.humTokens)).toEqual([0, 0])
        })

        it('undoes a step saved before Hum tokens and keeps the tokens the hero has now', () => {
            const campaign = played()
            const old = { ...beforeHum(campaign), characters: campaign.characters }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            const state = reducer(
                { campaigns: [loaded] },
                { type: 'campaign/undo', campaignId: loaded.id }
            )
            expect(state.campaigns[0]?.characters[0]?.humTokens).toBe(3)
        })

        it('brings Hum tokens into 0 to 6, and gives none to another hero', () => {
            const campaign = played()
            const odd = (humTokens: unknown) =>
                parseImport(
                    JSON.stringify({
                        ...campaign,
                        characters: campaign.characters.map((hero) => ({ ...hero, humTokens }))
                    }),
                    []
                )[0]?.characters.map((hero) => hero.humTokens)
            expect(odd(7)).toEqual([6, 0])
            expect(odd(-1)).toEqual([0, 0])
            expect(odd(2.5)).toEqual([0, 0])
            expect(odd('2')).toEqual([0, 0])
            expect(odd(6)).toEqual([6, 0])
        })
    })

    describe('Sheik stance', () => {
        /** A campaign of the app before the Sheik stance: no stance field on the heroes and steps. */
        const beforeStance = (campaign: Campaign) => ({
            ...campaign,
            characters: campaign.characters.map(
                ({ sheikStance: _stance, ...character }) => character
            ),
            undo: campaign.undo.map(({ sheikStance: _stance, ...entry }) => entry)
        })

        /** Dora with Sheik on Defensive, and Maelling. */
        const played = () => {
            const dora = charMap.get(CharacterName.Dora)
            const maelling = charMap.get(CharacterName.Maelling)
            if (!dora || !maelling) throw new Error('Not in the roster')
            const campaign = createCampaign('Lost Stories', [
                characterFromTemplate(dora),
                characterFromTemplate(maelling)
            ])
            const [hero] = campaign.characters
            if (!hero) throw new Error('No hero')
            const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
            const [result] = reducer(state, {
                type: 'character/sheik-stance',
                campaignId: campaign.id,
                characterId: hero.id,
                stance: 'Defensive'
            }).campaigns
            if (!result) throw new Error('No campaign')
            return result
        }

        it('keeps the stance and its undo step through a reload and an export', () => {
            const campaign = played()
            expect(campaign.characters[0]?.sheikStance).toBe('Defensive')
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded).toEqual(campaign)
            expect(loaded?.undo.map((entry) => [entry.kind, entry.sheikStance])).toEqual([
                ['sheik-stance', 'Vulnerable']
            ])
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.characters).toEqual(campaign.characters)
        })

        it('loads an old save and an old export file on Vulnerable', () => {
            const old = beforeStance(played())
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            for (const hero of loaded?.characters ?? []) expect(hero.sheikStance).toBe('Vulnerable')
            for (const entry of loaded?.undo ?? []) expect(entry.sheikStance).toBeUndefined()
            const [imported] = parseImport(
                JSON.stringify({ ...exportFile([played()]), campaigns: [old] }),
                []
            )
            expect(imported?.characters.map((hero) => hero.sheikStance)).toEqual([
                'Vulnerable',
                'Vulnerable'
            ])
        })

        it('undoes a step saved before the stance and keeps the stance the hero has now', () => {
            const campaign = played()
            const old = { ...beforeStance(campaign), characters: campaign.characters }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            const state = reducer(
                { campaigns: [loaded] },
                { type: 'campaign/undo', campaignId: loaded.id }
            )
            expect(state.campaigns[0]?.characters[0]?.sheikStance).toBe('Defensive')
        })

        it('reads an unknown stance as Vulnerable, and gives none to another hero', () => {
            const campaign = played()
            const odd = (sheikStance: unknown) =>
                parseImport(
                    JSON.stringify({
                        ...campaign,
                        characters: campaign.characters.map((hero) => ({ ...hero, sheikStance }))
                    }),
                    []
                )[0]?.characters.map((hero) => hero.sheikStance)
            expect(odd('Berserk')).toEqual(['Vulnerable', 'Vulnerable'])
            expect(odd(2)).toEqual(['Vulnerable', 'Vulnerable'])
            expect(odd('Aggressive')).toEqual(['Aggressive', 'Vulnerable'])
        })
    })

    describe('Rot tokens', () => {
        /** A campaign of the app before Rot tokens: no Rot token field on the heroes and steps. */
        const beforeRot = (campaign: Campaign) => ({
            ...campaign,
            characters: campaign.characters.map(({ rotTokens: _rot, ...character }) => character),
            undo: campaign.undo.map(({ rotTokens: _rot, ...entry }) => entry)
        })

        /** Yrvvi with 3 Rot tokens, and Maelling. */
        const played = () => {
            const yrvvi = charMap.get(CharacterName.Yrvvi)
            const maelling = charMap.get(CharacterName.Maelling)
            if (!yrvvi || !maelling) throw new Error('Not in the roster')
            const campaign = createCampaign('Lost Stories', [
                characterFromTemplate(yrvvi),
                characterFromTemplate(maelling)
            ])
            const [hero] = campaign.characters
            if (!hero) throw new Error('No hero')
            let state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
            for (let tap = 0; tap < 3; tap++)
                state = reducer(state, {
                    type: 'character/rot-tokens',
                    campaignId: campaign.id,
                    characterId: hero.id,
                    delta: 1
                })
            const [result] = state.campaigns
            if (!result) throw new Error('No campaign')
            return result
        }

        it('keeps the Rot tokens and their undo step through a reload and an export', () => {
            const campaign = played()
            expect(campaign.characters[0]?.rotTokens).toBe(3)
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded).toEqual(campaign)
            expect(loaded?.undo.map((entry) => [entry.kind, entry.rotTokens])).toEqual([
                ['rot-tokens', 0]
            ])
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.characters).toEqual(campaign.characters)
        })

        it('loads an old save and an old export file with 0 Rot tokens', () => {
            const old = beforeRot(played())
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            for (const hero of loaded?.characters ?? []) expect(hero.rotTokens).toBe(0)
            for (const entry of loaded?.undo ?? []) expect(entry.rotTokens).toBeUndefined()
            const [imported] = parseImport(
                JSON.stringify({ ...exportFile([played()]), campaigns: [old] }),
                []
            )
            expect(imported?.characters.map((hero) => hero.rotTokens)).toEqual([0, 0])
        })

        it('undoes a step saved before Rot tokens and keeps the tokens the hero has now', () => {
            const campaign = played()
            const old = { ...beforeRot(campaign), characters: campaign.characters }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            const state = reducer(
                { campaigns: [loaded] },
                { type: 'campaign/undo', campaignId: loaded.id }
            )
            expect(state.campaigns[0]?.characters[0]?.rotTokens).toBe(3)
        })

        it('brings Rot tokens into 0 to 4, and gives none to another hero', () => {
            const campaign = played()
            const odd = (rotTokens: unknown) =>
                parseImport(
                    JSON.stringify({
                        ...campaign,
                        characters: campaign.characters.map((hero) => ({ ...hero, rotTokens }))
                    }),
                    []
                )[0]?.characters.map((hero) => hero.rotTokens)
            expect(odd(7)).toEqual([4, 0])
            expect(odd(-1)).toEqual([0, 0])
            expect(odd(2.5)).toEqual([0, 0])
            expect(odd('2')).toEqual([0, 0])
            expect(odd(4)).toEqual([4, 0])
        })
    })

    describe('guards of the Warlord', () => {
        /** A campaign of the app before guards: no guard field on the heroes and steps. */
        const beforeGuards = (campaign: Campaign) => ({
            ...campaign,
            characters: campaign.characters.map(({ guards: _guards, ...character }) => character),
            undo: campaign.undo.map(({ guards: _guards, ...entry }) => entry)
        })

        /** Ulf with a fallen first guard and an exhausted second guard, and Volgr. */
        const played = () => {
            const ulf = charMap.get(CharacterName.Ulf)
            const volgr = charMap.get(CharacterName.Volgr)
            if (!ulf || !volgr) throw new Error('Not in the roster')
            const campaign = createCampaign('Wildland', [
                characterFromTemplate(ulf),
                characterFromTemplate(volgr)
            ])
            const [hero] = campaign.characters
            if (!hero) throw new Error('No hero')
            const ids = { campaignId: campaign.id, characterId: hero.id }
            let state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
            for (let tap = 0; tap < 5; tap++)
                state = reducer(state, {
                    type: 'character/guard-health',
                    ...ids,
                    guard: 0,
                    delta: -1
                })
            state = reducer(state, { type: 'character/guard-toggle', ...ids, guard: 1 })
            const [result] = state.campaigns
            if (!result) throw new Error('No campaign')
            return result
        }
        const fresh = [
            { health: 5, exhausted: false },
            { health: 5, exhausted: false }
        ]

        it('keeps the guards and their undo steps through a reload and an export', () => {
            const campaign = played()
            expect(campaign.characters[0]?.guards).toEqual([
                { health: 0, exhausted: true },
                { health: 5, exhausted: true }
            ])
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded).toEqual(campaign)
            expect(loaded?.undo.map((entry) => [entry.kind, entry.guards?.[0]?.health])).toEqual([
                ['guard-1-health', 5],
                ['guard-2-state', 0]
            ])
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.characters).toEqual(campaign.characters)
        })

        it('loads an old save and an old export file with 2 guards at 5 health, refreshed', () => {
            const old = beforeGuards(played())
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            for (const hero of loaded?.characters ?? []) expect(hero.guards).toEqual(fresh)
            for (const entry of loaded?.undo ?? []) expect(entry.guards).toBeUndefined()
            const [imported] = parseImport(
                JSON.stringify({ ...exportFile([played()]), campaigns: [old] }),
                []
            )
            expect(imported?.characters.map((hero) => hero.guards)).toEqual([fresh, fresh])
        })

        it('undoes a step saved before guards and keeps the guards the hero has now', () => {
            const campaign = played()
            const old = { ...beforeGuards(campaign), characters: campaign.characters }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            const state = reducer(
                { campaigns: [loaded] },
                { type: 'campaign/undo', campaignId: loaded.id }
            )
            expect(state.campaigns[0]?.characters[0]?.guards).toEqual(
                campaign.characters[0]?.guards
            )
        })

        it('keeps the guards of a hero of another class, hidden', () => {
            const campaign = played()
            const [ulf, volgr] = campaign.characters
            if (!ulf || !volgr) throw new Error('No hero')
            const asWarrior = {
                ...ulf,
                progress: { ...ulf.progress, heroClass: 'Warrior' }
            }
            const changed = { ...campaign, characters: [asWarrior, volgr] }
            saveAppData({ campaigns: [changed] })
            expect(loadAppData().campaigns[0]?.characters[0]?.guards).toEqual(ulf.guards)
        })

        it('brings odd guards into 0 to 5, a fallen guard exhausted, and fills missing ones', () => {
            const campaign = played()
            const odd = (guards: unknown) =>
                parseImport(
                    JSON.stringify({
                        ...campaign,
                        characters: campaign.characters.map((hero) => ({ ...hero, guards }))
                    }),
                    []
                )[0]?.characters[0]?.guards
            expect(
                odd([
                    { health: 9, exhausted: true },
                    { health: -2, exhausted: false }
                ])
            ).toEqual([
                { health: 5, exhausted: true },
                { health: 0, exhausted: true }
            ])
            expect(
                odd([
                    { health: 2.5, exhausted: 'yes' },
                    { health: '3', exhausted: true }
                ])
            ).toEqual([
                { health: 5, exhausted: false },
                { health: 5, exhausted: true }
            ])
            expect(odd([{ health: 3, exhausted: false }])).toEqual([
                { health: 3, exhausted: false },
                { health: 5, exhausted: false }
            ])
            expect(
                odd([
                    { health: 1, exhausted: false },
                    { health: 2, exhausted: false },
                    { health: 3, exhausted: false }
                ])
            ).toEqual([
                { health: 1, exhausted: false },
                { health: 2, exhausted: false }
            ])
            expect(odd('guards')).toEqual(fresh)
            expect(odd([null, 4])).toEqual(fresh)
        })
    })

    describe('status tokens', () => {
        const { Dark } = RuneType
        /** A campaign of the app before status tokens: no status field on the heroes and steps. */
        const beforeStatuses = (campaign: Campaign) => ({
            ...campaign,
            characters: campaign.characters.map(
                ({ statuses: _statuses, ...character }) => character
            ),
            undo: campaign.undo.map(({ statuses: _statuses, ...entry }) => entry),
            combats: campaign.combats.map((combat) => ({
                ...combat,
                resolution: combat.resolution?.map(
                    ({ statuses: _statuses, moved: _moved, ...effect }) => effect
                )
            }))
        })

        /** Volgr with 2 tokens, then in a combat, Start resolution with a full Miss track. */
        const played = () => {
            const campaign = sample()
            const [, second] = campaign.characters
            if (!second) throw new Error('No hero')
            const ids = { campaignId: campaign.id, characterId: second.id }
            let state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
            state = reducer(state, {
                type: 'character/status-add',
                ...ids,
                token: { aspect: 'attack', side: 'negative' }
            })
            state = reducer(state, {
                type: 'character/status-add',
                ...ids,
                token: { aspect: 'health', side: 'negative' }
            })
            state = reducer(state, { type: 'combat/start', combatId: 'c1', ...ids })
            state = reducer(state, { type: 'combat/draw', ...ids, runes: [Dark, Dark, Dark] })
            state = reducer(state, { type: 'combat/draw', ...ids, runes: [Dark, Dark] })
            state = reducer(state, {
                type: 'combat/resolve',
                campaignId: campaign.id,
                combatId: 'c1'
            })
            const [result] = state.campaigns
            if (!result) throw new Error('No campaign')
            return result
        }

        it('keeps the tokens, the effects and their undo steps through a reload and an export', () => {
            const campaign = played()
            expect(campaign.characters[1]?.statuses).toHaveLength(2)
            expect(campaign.combats[0]?.resolution?.[0]?.statuses).toEqual({
                health: -3,
                chronicle: 0,
                attack: -1,
                defense: 0
            })
            saveAppData({ campaigns: [campaign] })
            const [loaded] = loadAppData().campaigns
            expect(loaded).toEqual(campaign)
            expect(loaded?.undo.map((entry) => entry.kind).slice(0, 2)).toEqual([
                'status-add',
                'status-add'
            ])
            const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
            expect(imported?.characters).toEqual(campaign.characters)
            expect(imported?.combats).toEqual(campaign.combats)
        })

        it('loads an old save and an old export file with an empty track', () => {
            const old = beforeStatuses(played())
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            for (const hero of loaded?.characters ?? []) expect(hero.statuses).toEqual([])
            for (const entry of loaded?.undo ?? []) expect(entry.statuses).toBeUndefined()
            // A resolution saved before status tokens shows no status effect.
            expect(loaded?.combats[0]?.resolution?.[0]).toEqual({
                characterId: old.characters[1]?.id,
                zone: 'negative',
                heroCardMiss: false
            })
            const [imported] = parseImport(
                JSON.stringify({ ...exportFile([played()]), campaigns: [old] }),
                []
            )
            for (const hero of imported?.characters ?? []) expect(hero.statuses).toEqual([])
        })

        it('drops a token that is not one of the 8 sides, and keeps 3 tokens at most', () => {
            const campaign = played()
            const odd = (statuses: unknown) =>
                parseImport(
                    JSON.stringify({
                        ...campaign,
                        characters: campaign.characters.map((hero) => ({ ...hero, statuses }))
                    }),
                    []
                )[0]?.characters[0]?.statuses
            const health = { aspect: 'health', side: 'positive' }
            const attack = { aspect: 'attack', side: 'negative' }
            expect(odd('health')).toEqual([])
            expect(odd(null)).toEqual([])
            expect(odd([health, { aspect: 'luck', side: 'positive' }, 'x', attack])).toEqual([
                health,
                attack
            ])
            expect(odd([health, { aspect: 'defense', side: 'blue' }])).toEqual([health])
            expect(odd([health, attack, health, attack])).toEqual([health, attack, health])
            // Extra fields of a token stay out.
            expect(odd([{ ...health, note: 'x' }])).toEqual([health])
        })

        it('drops status effects that are not whole numbers, and clamps the others', () => {
            const campaign = played()
            const odd = (statuses: unknown) =>
                parseImport(
                    JSON.stringify({
                        ...campaign,
                        combats: campaign.combats.map((combat) => ({
                            ...combat,
                            resolution: combat.resolution?.map((effect) => ({
                                ...effect,
                                statuses
                            }))
                        }))
                    }),
                    []
                )[0]?.combats[0]?.resolution?.[0]
            expect(odd({ health: -3, chronicle: 0, attack: 1.5, defense: 0 })).not.toHaveProperty(
                'statuses'
            )
            expect(odd({ health: -3, chronicle: 0, attack: 0 })).not.toHaveProperty('statuses')
            expect(odd('x')).not.toHaveProperty('statuses')
            expect(odd({ health: -40, chronicle: 9, attack: 0, defense: 0 })?.statuses).toEqual({
                health: -5,
                chronicle: 5,
                attack: 0,
                defense: 0
            })
        })

        it('keeps the zone of a combat in resolution saved with no statuses key', () => {
            const campaign = played()
            const old = {
                ...campaign,
                combats: campaign.combats.map((combat) => ({
                    ...combat,
                    resolution: combat.resolution?.map(
                        ({ statuses: _statuses, moved: _moved, ...effect }) => effect
                    )
                }))
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            expect(loaded?.combats[0]?.resolution).toEqual([
                {
                    characterId: campaign.characters[1]?.id,
                    zone: 'negative',
                    heroCardMiss: false
                }
            ])
        })

        it('keeps what really moved, and drops a move that is not valid', () => {
            const campaign = played()
            expect(campaign.combats[0]?.resolution?.[0]?.moved).toEqual({
                health: -3,
                chronicle: 0
            })
            const odd = (moved: unknown) =>
                parseImport(
                    JSON.stringify({
                        ...campaign,
                        combats: campaign.combats.map((combat) => ({
                            ...combat,
                            resolution: combat.resolution?.map((effect) => ({ ...effect, moved }))
                        }))
                    }),
                    []
                )[0]?.combats[0]?.resolution?.[0]
            expect(odd({ health: null, chronicle: 2 })?.moved).toEqual({
                health: null,
                chronicle: 2
            })
            expect(odd({ health: -1.5, chronicle: 0 })).not.toHaveProperty('moved')
            expect(odd({ health: -1 })).not.toHaveProperty('moved')
            expect(odd('x')).not.toHaveProperty('moved')
            expect(odd({ health: -40, chronicle: 30 })?.moved).toEqual({
                health: -12,
                chronicle: 12
            })
        })

        it('undoes a step saved before status tokens and keeps the tokens the hero has now', () => {
            const campaign = played()
            const old = {
                ...beforeStatuses(campaign),
                characters: campaign.characters,
                combats: campaign.combats
            }
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
            const [loaded] = loadAppData().campaigns
            if (!loaded) throw new Error('No campaign')
            let state: AppData = { campaigns: [loaded] }
            while ((state.campaigns[0]?.undo.length ?? 0) > 0)
                state = reducer(state, { type: 'campaign/undo', campaignId: loaded.id })
            expect(state.campaigns[0]?.characters[1]?.statuses).toEqual(
                campaign.characters[1]?.statuses
            )
        })
    })
})
