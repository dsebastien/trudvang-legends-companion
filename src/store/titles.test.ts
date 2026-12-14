import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { DEFAULT_CHARACTERS } from '../k'
import { characterFromTemplate, createCampaign, newId } from '../domain/campaign'
import { heroRunes } from '../domain/bag-contents'
import { isBagConsistent } from '../domain/bag'
import type { AppData, Campaign } from '../types'
import { reducer } from './reducer'
import { decodeShare, encodeShare, parseShared } from './share'
import { withoutIds } from '../test/share-links'
import { exportFile, parseImport, STORAGE_KEY, loadAppData } from './storage'

const setup = () => {
    const [first] = DEFAULT_CHARACTERS
    if (!first) throw new Error('The roster is empty')
    const hero = characterFromTemplate(first)
    const campaign = createCampaign('Winter', [hero])
    const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    const ids = { campaignId: campaign.id, characterId: hero.id }
    return { state, campaign, hero, ids }
}
const heroOf = (state: AppData) => must(must(state.campaigns[0]).characters[0])
const add = (state: AppData, ids: ReturnType<typeof setup>['ids'], over = {}) =>
    reducer(state, {
        type: 'title/add',
        ...ids,
        name: 'Oathsworn',
        runes: [RuneType.Fire],
        mandatory: false,
        fromGained: false,
        ...over
    })
const undo = (state: AppData, campaignId: string) =>
    reducer(state, { type: 'campaign/undo', campaignId })

const must = <T>(value: T | undefined): T => {
    if (value === undefined) throw new Error('Missing value')
    return value
}

describe('titles in the reducer', () => {
    it('adds, toggles and removes a Title, each as one undo step', () => {
        const { state, campaign, hero, ids } = setup()
        const added = add(state, ids)
        const title = must(heroOf(added).titles[0])
        expect(heroOf(added).bag.inBag).toHaveLength(hero.bag.inBag.length + 1)

        const off = reducer(added, { type: 'title/toggle', ...ids, titleId: title.id })
        expect(heroOf(off).titles[0]?.active).toBe(false)
        expect(heroOf(off).bag.inBag).toHaveLength(hero.bag.inBag.length)

        const removed = reducer(off, { type: 'title/remove', ...ids, titleId: title.id })
        expect(heroOf(removed).titles).toEqual([])

        expect(heroOf(undo(removed, campaign.id)).titles).toEqual(heroOf(off).titles)
        expect(heroOf(undo(off, campaign.id)).titles).toEqual(heroOf(added).titles)
        expect(heroOf(undo(added, campaign.id))).toEqual(hero)
    })

    it('refuses a toggle in a combat or a test and for a mandatory Title', () => {
        const { state, ids } = setup()
        const withTitles = add(add(state, ids), ids, { name: 'Bound', mandatory: true })
        const [free, bound] = heroOf(withTitles).titles
        expect(reducer(withTitles, { type: 'title/toggle', ...ids, titleId: must(bound).id })).toBe(
            withTitles
        )

        // A test with no rune on the table: only the test check refuses.
        const hero = heroOf(withTitles)
        const inTest: AppData = {
            campaigns: [
                {
                    ...must(withTitles.campaigns[0]),
                    characters: [{ ...hero, test: { type: 'Strength', difficulty: 1 } }]
                }
            ]
        }
        expect(heroOf(inTest).bag.drawn).toEqual([])
        expect(reducer(inTest, { type: 'title/toggle', ...ids, titleId: must(free).id })).toBe(
            inTest
        )
        expect(reducer(inTest, { type: 'title/remove', ...ids, titleId: must(free).id })).toBe(
            inTest
        )
    })

    it('refuses to remove an active Title in a combat, but removes an inactive one', () => {
        const { state, ids } = setup()
        const withTitles = add(add(state, ids), ids, { name: 'Idle' })
        const [active, idle] = heroOf(withTitles).titles
        const off = reducer(withTitles, { type: 'title/toggle', ...ids, titleId: must(idle).id })
        const inCombat = reducer(off, { type: 'combat/start', combatId: newId(), ...ids })
        expect(inCombat).not.toBe(off)
        expect(reducer(inCombat, { type: 'title/remove', ...ids, titleId: must(active).id })).toBe(
            inCombat
        )
        const removed = reducer(inCombat, {
            type: 'title/remove',
            ...ids,
            titleId: must(idle).id
        })
        expect(heroOf(removed).titles).toHaveLength(1)
    })

    it('removes a Title rune with Remove rune and undoes it', () => {
        const { state, campaign, hero: start, ids } = setup()
        // A rune type the hero has neither as a starting rune nor as a gained rune.
        const type = must(start.runes.find((rune) => rune.count === 0)).type
        const added = add(state, ids, { runes: [type] })
        const hero = heroOf(added)
        const removed = reducer(added, { type: 'character/rune', ...ids, rune: type, delta: -1 })
        expect(heroOf(removed).titles[0]?.runes).toEqual([])
        expect(heroOf(removed).bag.inBag).toHaveLength(hero.bag.inBag.length - 1)
        expect(heroOf(undo(removed, campaign.id))).toEqual(hero)
    })
})

describe('titles in saves, exports and share links', () => {
    const played = () => {
        const { state, campaign, ids } = setup()
        const next = add(state, ids)
        return { campaign: must(next.campaigns[0]), original: campaign }
    }

    it('keeps the Titles through a reload, an export and an import', () => {
        const { campaign } = played()
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [campaign] }))
        const loaded = must(loadAppData().campaigns[0])
        expect(loaded.characters[0]?.titles).toEqual(campaign.characters[0]?.titles)
        expect(loaded.characters[0]?.bag).toEqual(campaign.characters[0]?.bag)
        const [imported] = parseImport(JSON.stringify(exportFile([campaign])), [])
        expect(imported?.characters[0]?.titles).toEqual(campaign.characters[0]?.titles)
        expect(
            isBagConsistent(
                must(must(imported).characters[0]).bag,
                heroRunes(must(must(imported).characters[0]))
            )
        ).toBe(true)
        expect(loaded.undo.at(-1)?.titles).toEqual([])
    })

    it('reads an old save and an old undo step with no Title', () => {
        const { original } = played()
        const old = {
            ...original,
            characters: original.characters.map(({ titles: _titles, ...rest }) => rest)
        }
        const [imported] = parseImport(JSON.stringify({ campaigns: [old] }), [])
        expect(imported?.characters[0]?.titles).toEqual([])
    })

    it('drops invalid Titles and limits the active ones to 4', () => {
        const { campaign } = played()
        const hero = must(campaign.characters[0])
        const many = Array.from({ length: 6 }, (_, i) => ({
            id: `x${i}`,
            name: `T${i}`,
            runes: [],
            active: true,
            mandatory: false
        }))
        const raw = { ...campaign, characters: [{ ...hero, titles: [{ name: '' }, 5, ...many] }] }
        const [imported] = parseImport(JSON.stringify({ campaigns: [raw] }), [])
        const titles = must(must(imported).characters[0]).titles
        expect(titles).toHaveLength(6)
        expect(titles.filter((t) => t.active)).toHaveLength(4)
    })

    const overCap = () => {
        const { campaign } = played()
        const hero = must(campaign.characters[0])
        const fire = (count: number) =>
            hero.runes.map((rune) => ({ ...rune, count: rune.type === RuneType.Fire ? count : 0 }))
        const titles = Array.from({ length: 4 }, (_, i) => ({
            id: `c${i}`,
            name: `T${i}`,
            runes: Array<RuneType>(5).fill(RuneType.Fire),
            active: true,
            mandatory: i === 3
        }))
        // 50 starting + 40 gained + 20 from Titles = 110 Fire runes: over the cap of 99.
        return { ...campaign, characters: [{ ...hero, runes: fire(50), gained: fire(40), titles }] }
    }
    const checkCap = (loaded: Campaign) => {
        const hero = must(loaded.characters[0])
        const total = heroRunes(hero).find((rune) => rune.type === RuneType.Fire)?.count ?? 0
        expect(total).toBeLessThanOrEqual(99)
        // The last Titles go inactive first, until the bag fits.
        expect(hero.titles.map((title) => title.active)).toEqual([true, false, false, false])
        expect(isBagConsistent(hero.bag, heroRunes(hero))).toBe(true)
    }

    it('keeps every rune type within the cap when an import holds too many', () => {
        const [imported] = parseImport(JSON.stringify({ campaigns: [overCap()] }), [])
        checkCap(must(imported))
    })

    it('keeps every rune type within the cap when a share link holds too many', async () => {
        const payload = await encodeShare(overCap())
        const raw = await decodeShare(payload.replace(/^.*\//, ''))
        checkCap(parseShared(raw, []))
    })

    it('keeps the Titles in a share link', async () => {
        const { campaign } = played()
        const payload = await encodeShare(campaign)
        const raw = await decodeShare(payload.replace(/^.*\//, ''))
        const shared: Campaign = parseShared(raw, [])
        // A share link gives fresh ids (ADR 0003).
        expect(withoutIds(shared).characters[0]?.titles).toEqual(
            withoutIds(campaign).characters[0]?.titles
        )
        expect(shared.characters[0]?.titles).toHaveLength(
            campaign.characters[0]?.titles.length ?? -1
        )
    })
})
