import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import { itemView } from '../domain/items'
import type { Action } from './reducer'
import type { AppData, Campaign, CampaignCharacter } from '../types'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { formatOneLink, withoutIds } from '../test/share-links'
import { exportFile, loadAppData, parseImport, STORAGE_KEY } from './storage'

const must = <T>(value: T | undefined | null): T => {
    if (value === undefined || value === null) throw new Error('Missing value')
    return value
}

const fromRoster = (name: CharacterName) => characterFromTemplate(must(charMap.get(name)))

/** Volgr (Warrior) and Briya (Rogue), with 5 Chronicle points each. */
const setup = () => {
    const volgr = { ...fromRoster(CharacterName.Volgr), chroniclePoints: 5 }
    const briya = { ...fromRoster(CharacterName.Briya), chroniclePoints: 5 }
    const campaign = createCampaign('Winter', [volgr, briya])
    const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    const ids = { campaignId: campaign.id, characterId: volgr.id }
    const briyaIds = { campaignId: campaign.id, characterId: briya.id }
    return { state, campaign, ids, briyaIds }
}

const heroOf = (state: AppData, index = 0): CampaignCharacter =>
    must(must(state.campaigns[0]).characters[index])
const names = (hero: CampaignCharacter) => hero.items.map((item) => itemView(item).name)
const undo = (state: AppData) =>
    reducer(state, { type: 'campaign/undo', campaignId: must(state.campaigns[0]).id })
const rope = { kind: 'typed', name: 'Rope', cost: 1, instant: false, effects: [] } as const
const addRope = (state: AppData, ids: { campaignId: string; characterId: string }) =>
    reducer(state, { type: 'item/add', ...ids, item: rope, at: 'bottom' })
const usedOf = (state: AppData, index = 0) =>
    must(state.campaigns[0]).combats[0]?.heroes.find(
        (planning) => planning.characterId === heroOf(state, index).id
    )?.usedItems

describe('the starting item of a new hero', () => {
    it('gives a hero of a core class the starting item of the class', () => {
        expect(names(fromRoster(CharacterName.Volgr))).toEqual(["Warrior's Weapons"])
        expect(names(fromRoster(CharacterName.Kattly))).toEqual(["Vitner Weaver's Spells"])
    })

    it('gives Johrus the starting item of the Demon Hunter', () => {
        expect(names(fromRoster(CharacterName.Johrus))).toEqual(["Demon Hunter's Axe"])
        const view = itemView(must(fromRoster(CharacterName.Johrus).items[0]))
        expect(view.cost).toBe(0)
    })

    it('gives Luriele the starting item of the Sentinel', () => {
        expect(names(fromRoster(CharacterName.Luriele))).toEqual(["Sentinel's Spear"])
        const view = itemView(must(fromRoster(CharacterName.Luriele).items[0]))
        expect(view.cost).toBe(2)
    })

    it('gives Ulf the starting item of the Warlord', () => {
        expect(names(fromRoster(CharacterName.Ulf))).toEqual(["Warlord's Gear"])
        const view = itemView(must(fromRoster(CharacterName.Ulf).items[0]))
        expect(view.cost).toBe(2)
    })

    it('gives Sigge the starting item of the Warlock', () => {
        expect(names(fromRoster(CharacterName.Sigge))).toEqual(["Warlock's Staff"])
        const view = itemView(must(fromRoster(CharacterName.Sigge).items[0]))
        expect(view.cost).toBe(2)
    })

    it('gives a custom hero with no class no item', () => {
        expect(customCharacter('Ylva').items).toEqual([])
    })
})

describe('the Items deck in the reducer', () => {
    it('adds at the top or the bottom, moves and removes, each as one undo step', () => {
        const { state, ids } = setup()
        const added = addRope(state, ids)
        expect(names(heroOf(added))).toEqual(["Warrior's Weapons", 'Rope'])
        const onTop = reducer(added, {
            type: 'item/add',
            ...ids,
            item: { ...rope, name: 'Map' },
            at: 'top'
        })
        expect(names(heroOf(onTop))).toEqual(['Map', "Warrior's Weapons", 'Rope'])
        const map = must(heroOf(onTop).items[0])
        const moved = reducer(onTop, { type: 'item/move', ...ids, itemId: map.id, offset: 1 })
        expect(names(heroOf(moved))).toEqual(["Warrior's Weapons", 'Map', 'Rope'])
        const removed = reducer(moved, { type: 'item/remove', ...ids, itemId: map.id })
        expect(names(heroOf(removed))).toEqual(["Warrior's Weapons", 'Rope'])

        expect(must(removed.campaigns[0]).undo.map((entry) => entry.kind)).toEqual([
            'item-add',
            'item-add',
            'item-move',
            'item-remove'
        ])
        expect(heroOf(undo(removed)).items).toEqual(heroOf(moved).items)
        expect(heroOf(undo(moved)).items).toEqual(heroOf(onTop).items)
        expect(heroOf(undo(added)).items).toEqual(heroOf(state).items)
    })

    it('adds the starting item of the class of a custom hero', () => {
        const ylva = customCharacter('Ylva')
        const hero = { ...ylva, progress: { ...ylva.progress, heroClass: 'Bard' } }
        const campaign = createCampaign('Winter', [hero])
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const item = { kind: 'starting', heroClass: 'Bard' } as const
        const added = reducer(state, { type: 'item/add', ...ids, item, at: 'top' })
        expect(names(heroOf(added))).toEqual(["Bard's Instruments"])
        // The deck holds one starting item of a class at most, and none of an unknown class.
        expect(reducer(added, { type: 'item/add', ...ids, item, at: 'top' })).toBe(added)
        const unknown = { kind: 'starting', heroClass: 'Gladiator' } as const
        expect(reducer(state, { type: 'item/add', ...ids, item: unknown, at: 'top' })).toBe(state)
    })

    it('adds the starting item at the top when a hero with no class gets its first class', () => {
        const ylva = customCharacter('Ylva')
        const campaign = createCampaign('Winter', [ylva])
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        const ids = { campaignId: campaign.id, characterId: ylva.id }
        const withRope = addRope(state, ids)
        const choose = (from: AppData, heroClass: string) =>
            reducer(from, {
                type: 'character/progress',
                ...ids,
                progress: { ...heroOf(from).progress, heroClass }
            })
        const bard = choose(withRope, 'Bard')
        expect(names(heroOf(bard))).toEqual(["Bard's Instruments", 'Rope'])
        expect(must(bard.campaigns[0]).undo.at(-1)?.kind).toBe('item-add')
        // A later change of class does not change the deck.
        const warrior = choose(bard, 'Warrior')
        expect(heroOf(warrior).items).toEqual(heroOf(bard).items)
        expect(must(warrior.campaigns[0]).undo).toHaveLength(must(bard.campaigns[0]).undo.length)
        // The undo takes the item back; the class, which is no undo step, stays.
        const back = undo(bard)
        expect(names(heroOf(back))).toEqual(['Rope'])
        expect(heroOf(back).progress.heroClass).toBe('Bard')
    })

    it('gives Morkka the starting item of the class the players choose, and keeps it on a change', () => {
        const morkka = fromRoster(CharacterName.Morkka)
        const campaign = createCampaign('Winter', [morkka])
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        const ids = { campaignId: campaign.id, characterId: morkka.id }
        expect(heroOf(state).items).toEqual([])
        const choose = (from: AppData, heroClass: string | null) =>
            reducer(from, {
                type: 'character/progress',
                ...ids,
                progress: { ...heroOf(from).progress, heroClass }
            })
        const bard = choose(state, 'Bard')
        expect(names(heroOf(bard))).toEqual(["Bard's Instruments"])
        const warrior = choose(bard, 'Warrior')
        expect(heroOf(warrior).items).toEqual(heroOf(bard).items)
        expect(heroOf(warrior).progress.heroClass).toBe('Warrior')
    })

    it('loads Morkka from an old save, file or share link with no class', () => {
        const morkka = fromRoster(CharacterName.Morkka)
        const campaign = createCampaign('Winter', [morkka])
        const loaded = parseImport(JSON.stringify(exportFile([campaign])), [])
        const hero = must(loaded[0]?.characters[0])
        expect(hero.progress.heroClass).toBeNull()
        expect(hero.items).toEqual([])
    })

    it('leaves the deck of a roster hero alone when the players change its class', () => {
        const { state, ids } = setup()
        const changed = reducer(state, {
            type: 'character/progress',
            ...ids,
            progress: { ...heroOf(state).progress, heroClass: 'Bard' }
        })
        expect(heroOf(changed).items).toEqual(heroOf(state).items)
    })

    it('refuses a typed item with no name', () => {
        const { state, ids } = setup()
        const blank = { ...rope, name: '  ' }
        expect(reducer(state, { type: 'item/add', ...ids, item: blank, at: 'top' })).toBe(state)
    })

    it('changes the deck only outside a combat and a test', () => {
        const { state, ids } = setup()
        const withRope = addRope(state, ids)
        const rest = must(heroOf(withRope).items[1])
        const inCombat = reducer(withRope, { type: 'combat/start', combatId: 'c1', ...ids })
        const changes: Action[] = [
            { type: 'item/add', ...ids, item: rope, at: 'top' },
            { type: 'item/move', ...ids, itemId: rest.id, offset: -1 },
            { type: 'item/remove', ...ids, itemId: rest.id }
        ]
        for (const action of changes) expect(reducer(inCombat, action)).toBe(inCombat)
        const inTest: AppData = {
            campaigns: [
                {
                    ...must(withRope.campaigns[0]),
                    characters: must(withRope.campaigns[0]).characters.map((hero, index) =>
                        index === 0 ? { ...hero, test: { type: 'Strength', difficulty: 1 } } : hero
                    )
                }
            ]
        }
        for (const action of changes) expect(reducer(inTest, action)).toBe(inTest)
    })

    it('keeps the deck at the end of an adventure', () => {
        const { state, ids } = setup()
        const withRope = addRope(state, ids)
        const ended = reducer(withRope, {
            type: 'campaign/end-adventure',
            campaignId: ids.campaignId
        })
        expect(heroOf(ended).items).toEqual(heroOf(withRope).items)
    })
})

describe('using the active item in a combat', () => {
    const inCombat = () => {
        const { state, ids, briyaIds } = setup()
        const withRope = addRope(state, ids)
        const started = reducer(withRope, {
            type: 'combat/start',
            combatId: 'c1',
            ...ids,
            others: [briyaIds.characterId]
        })
        return { state: started, ids, briyaIds }
    }
    const resolve = (state: AppData, ...heroes: { characterId: string }[]) => {
        let next = state
        for (const hero of heroes)
            next = reducer(next, {
                type: 'combat/stop',
                campaignId: must(state.campaigns[0]).id,
                characterId: hero.characterId
            })
        return reducer(next, {
            type: 'combat/resolve',
            campaignId: must(state.campaigns[0]).id,
            combatId: 'c1'
        })
    }
    const use = (state: AppData, ids: { campaignId: string; characterId: string }, index = 0) =>
        reducer(state, {
            type: 'item/use',
            ...ids,
            itemId: must(heroOf(state, index).items[0]).id
        })

    it('refuses an item that is not Instant in planning, and uses an Instant one', () => {
        const { state, ids, briyaIds } = inCombat()
        expect(use(state, ids)).toBe(state)
        const used = use(state, briyaIds, 1)
        expect(heroOf(used, 1).chroniclePoints).toBe(3)
        expect(names(heroOf(used, 1))).toEqual(["Rogue's Tools"])
        expect(usedOf(used, 1)).toEqual([must(heroOf(state, 1).items[0]).id])
        // Once per combat: the item is back at the top, but it waits for the next combat.
        expect(use(used, briyaIds, 1)).toBe(used)
    })

    it('refuses an Instant item after the first rune draw of the hero in planning', () => {
        const { state, briyaIds } = inCombat()
        const drawn = reducer(state, {
            type: 'combat/draw',
            ...briyaIds,
            runes: [RuneType.Dark, RuneType.Dark, RuneType.Dark]
        })
        expect(must(drawn.campaigns[0]).combats[0]?.heroes[1]?.groups).toBe(1)
        expect(use(drawn, briyaIds, 1)).toBe(drawn)
    })

    it('uses any active item after Start resolution, pays it and puts it at the bottom', () => {
        const { state, ids, briyaIds } = inCombat()
        const resolved = resolve(state, ids, briyaIds)
        const used = use(resolved, ids)
        expect(heroOf(used).chroniclePoints).toBe(heroOf(resolved).chroniclePoints - 2)
        expect(names(heroOf(used))).toEqual(['Rope', "Warrior's Weapons"])
        // Rope is now the active item: it was not used in this combat.
        const again = use(used, ids)
        expect(names(heroOf(again))).toEqual(["Warrior's Weapons", 'Rope'])
        expect(use(again, ids)).toBe(again)
    })

    it('is one undo step that restores the deck, the points and the mark', () => {
        const { state, ids, briyaIds } = inCombat()
        const resolved = resolve(state, ids, briyaIds)
        const used = use(resolved, ids)
        expect(must(used.campaigns[0]).undo.at(-1)?.kind).toBe('item-use')
        const back = undo(used)
        expect(heroOf(back)).toEqual(heroOf(resolved))
        expect(usedOf(back)).toEqual(usedOf(resolved))
    })

    it('refuses a use without enough Chronicle points', () => {
        const { state, ids, briyaIds } = inCombat()
        const resolved = resolve(state, ids, briyaIds)
        const poor: AppData = {
            campaigns: [
                {
                    ...must(resolved.campaigns[0]),
                    characters: must(resolved.campaigns[0]).characters.map((hero, index) =>
                        index === 0 ? { ...hero, chroniclePoints: 1 } : hero
                    )
                }
            ]
        }
        expect(use(poor, ids)).toBe(poor)
    })

    it('refuses a use outside a combat', () => {
        const { state, ids } = setup()
        expect(use(state, ids)).toBe(state)
    })

    it('forgets the marks when the combat ends', () => {
        const { state, briyaIds } = inCombat()
        const used = use(state, briyaIds, 1)
        const ended = reducer(used, {
            type: 'combat/end',
            campaignId: briyaIds.campaignId,
            combatId: 'c1',
            end: 'over'
        })
        const next = reducer(ended, { type: 'combat/start', combatId: 'c2', ...briyaIds })
        expect(heroOf(use(next, briyaIds, 1), 1).chroniclePoints).toBe(1)
    })
})

describe('the Items deck in saves, exports and share links', () => {
    const played = () => {
        const { state, ids, briyaIds } = setup()
        const withRope = addRope(state, ids)
        const started = reducer(withRope, { type: 'combat/start', combatId: 'c1', ...briyaIds })
        const used = reducer(started, {
            type: 'item/use',
            ...briyaIds,
            itemId: must(heroOf(started, 1).items[0]).id
        })
        return must(used.campaigns[0])
    }
    const withoutItems = (campaign: Campaign) => ({
        ...campaign,
        characters: campaign.characters.map(({ items: _items, ...rest }) => rest),
        undo: campaign.undo.map(({ items: _items, ...rest }) => rest)
    })

    it('keeps the deck and the marks through a reload, an export and an import', () => {
        const campaign = played()
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [campaign] }))
        const loaded = must(loadAppData().campaigns[0])
        expect(loaded.characters.map((hero) => hero.items)).toEqual(
            campaign.characters.map((hero) => hero.items)
        )
        expect(loaded.combats).toEqual(campaign.combats)
        expect(loaded.undo.at(-1)?.items).toEqual(campaign.undo.at(-1)?.items)
        const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
        expect(must(imported).characters.map((hero) => hero.items)).toEqual(
            campaign.characters.map((hero) => hero.items)
        )
        expect(must(imported).combats[0]?.heroes[0]?.usedItems).toHaveLength(1)
    })

    it('keeps the deck and the marks in a share link', async () => {
        const campaign = played()
        const payload = await encodeShare(campaign)
        // A share link gives fresh ids (ADR 0003): the marks follow the ids of the items.
        const shared = withoutIds(parseShared(await decodeShare(payload.replace(/^.*\//, '')), []))
        const original = withoutIds(campaign)
        expect(shared.characters.map((hero) => hero.items)).toEqual(
            original.characters.map((hero) => hero.items)
        )
        expect(shared.combats[0]?.heroes[0]?.usedItems).toEqual(
            original.combats[0]?.heroes[0]?.usedItems
        )
        expect(shared.combats[0]?.heroes[0]?.usedItems).toHaveLength(1)
    })

    it('loads an old save, file or share link with the starting item of each class', async () => {
        const old = withoutItems(played())
        const ylva = customCharacter('Ylva')
        const bard = { ...ylva, progress: { ...ylva.progress, heroClass: 'Bard' } }
        const { items: _items, ...noClass } = customCharacter('Sigrid')
        const { items: _bardItems, ...oldBard } = bard
        const hunter = { ...ylva, progress: { ...ylva.progress, heroClass: 'Demon Hunter' } }
        const { items: _hunterItems, ...oldHunter } = hunter
        const raw = { ...old, characters: [...old.characters, oldBard, noClass, oldHunter] }
        const [imported] = parseImport(JSON.stringify({ campaigns: [raw] }), [])
        const expected = [
            ["Warrior's Weapons"],
            ["Rogue's Tools"],
            ["Bard's Instruments"],
            [],
            ["Demon Hunter's Axe"]
        ]
        expect(must(imported).characters.map(names)).toEqual(expected)
        // An undo step from before items keeps the deck the hero has now.
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [raw] }))
        const loaded = must(loadAppData().campaigns[0])
        expect(loaded.undo.at(-1)?.items).toBeUndefined()
        const shared = parseShared(await decodeShare(await formatOneLink(raw as Campaign)), [])
        expect(shared.characters.map(names)).toEqual(expected)
    })

    it('drops invalid items and caps the typed fields', () => {
        const campaign = played()
        const hero = must(campaign.characters[0])
        const items = [
            { id: 'a', kind: 'typed', name: '', cost: 1, instant: false, effects: [] },
            { id: 'b', kind: 'starting', heroClass: 'Gladiator' },
            5,
            { id: 'c', kind: 'typed', name: ' Horn ', cost: 99, instant: 'yes', effects: [3, 'x'] },
            { id: 'c', kind: 'starting', heroClass: 'Warrior' },
            { id: 'd', kind: 'starting', heroClass: 'Warrior' }
        ]
        const raw = {
            ...campaign,
            characters: [{ ...hero, items }, ...campaign.characters.slice(1)]
        }
        const [imported] = parseImport(JSON.stringify({ campaigns: [raw] }), [])
        const deck = must(must(imported).characters[0]).items
        expect(deck).toHaveLength(2)
        expect(deck[0]).toEqual({
            id: 'c',
            kind: 'typed',
            name: 'Horn',
            cost: 12,
            instant: false,
            effects: ['x']
        })
        // The second item with id "c" gets a new id; the third Warrior starting item is dropped.
        expect(deck[1]?.kind).toBe('starting')
        expect(deck[1]?.id).not.toBe('c')
    })

    it('keeps old combats readable: no mark means no item used yet', () => {
        const campaign = played()
        const combats = campaign.combats.map((combat) => ({
            ...combat,
            heroes: combat.heroes.map(({ usedItems: _used, ...rest }) => rest)
        }))
        const [imported] = parseImport(
            JSON.stringify({ campaigns: [{ ...campaign, combats }] }),
            []
        )
        expect(must(imported).combats[0]?.heroes[0]?.usedItems).toBeUndefined()
    })

    it("keeps only the marks of items in the hero's own deck", () => {
        const campaign = played()
        const [volgr, briya] = campaign.characters
        const [tools] = must(briya).items
        const otherDeck = must(must(volgr).items[0]).id
        const combats = campaign.combats.map((combat) => ({
            ...combat,
            heroes: combat.heroes.map((planning) => ({
                ...planning,
                usedItems: ['ghost', otherDeck, must(tools).id]
            }))
        }))
        const [imported] = parseImport(
            JSON.stringify({ campaigns: [{ ...campaign, combats }] }),
            []
        )
        expect(must(imported).combats[0]?.heroes[0]?.usedItems).toEqual([must(tools).id])
    })
})
