import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import type { BagState, Campaign, Combat, HeroPlanning, PlacedRune, StatusToken } from '../types'
import { isActive, type HandFeat } from './rune-slots'
import { createCampaign, customCharacter } from './campaign'
import { freshBag } from './bag'
import { emptyProgress } from './progress'
import {
    canDrawGroup,
    canExhaustInPlanning,
    combatOdds,
    drawGroup,
    exhaustInPlanning,
    isPlanningOver,
    endCombatForHero,
    lastGroup,
    lastGroupOnTable,
    missCount,
    missTrackEffect,
    missZone,
    moveRune,
    placeGroup,
    placeRune,
    placeTargets,
    sendBackToBag,
    canJoinCombat,
    canStartResolution,
    combatPhase,
    nextCombatNumber,
    resolutionOf,
    startPlanning,
    startResolution,
    stillPlanning,
    stopPlanning
} from './combat'

const { Dark, Fire, Water, Wild } = RuneType

const bagOf = (...inBag: RuneType[]): BagState => ({ inBag, drawn: [], mode: null })
const types = (runes: PlacedRune[]) => runes.map((rune) => rune.type)
const first = () => 0

describe('combat planning', () => {
    it('puts every rune on the table back in the bag when a combat starts', () => {
        const bag: BagState = { inBag: [Dark, Dark], drawn: [Fire, Water], mode: 'draw' }
        const result = startPlanning(bag, 'hero')
        expect(result.bag.drawn).toEqual([])
        expect([...result.bag.inBag].sort()).toEqual([Dark, Dark, Fire, Water].sort())
        expect(result.returned).toEqual([Fire, Water])
        expect(result.planning).toMatchObject({
            characterId: 'hero',
            onFeats: [],
            missTrack: [],
            stopped: false
        })
    })

    it('starts with an empty table when no rune was out', () => {
        const bag = freshBag([{ type: Wild, count: 2 }])
        expect(startPlanning(bag, 'hero').returned).toEqual([])
    })

    it('puts a drawn Dark rune on the Miss track and the other runes on the feats', () => {
        const start = startPlanning(bagOf(Fire, Dark, Water, Wild), 'hero')
        const result = placeGroup(start.bag, start.planning, [Fire, Dark, Water])
        expect(types(result.planning.onFeats)).toEqual([Fire, Water])
        expect(types(result.planning.missTrack)).toEqual([Dark])
        expect(result.bag.inBag).toEqual([Wild])
        expect([...result.bag.drawn].sort()).toEqual([Dark, Fire, Water].sort())
        expect(result.planning.groups).toBe(1)
    })

    it('draws 3 runes at a time with no limit of 7 runes', () => {
        let { bag, planning } = startPlanning(
            bagOf(...Array<RuneType>(12).fill(Fire), Dark),
            'hero'
        )
        for (let i = 0; i < 4; i++) {
            const result = drawGroup(bag, planning, first)
            expect(result.drawn).toHaveLength(3)
            bag = result.bag
            planning = result.planning
        }
        expect(bag.drawn).toHaveLength(12)
        expect(bag.inBag).toHaveLength(1)
        expect(canDrawGroup(bag, planning)).toBe(true)
    })

    it('draws 4 runes when Hexes add a rune, and refuses 4 with no size', () => {
        const { bag, planning } = startPlanning(bagOf(...Array<RuneType>(8).fill(Fire)), 'hero')
        const four = drawGroup(bag, planning, first, [], 4)
        expect(four.drawn).toHaveLength(4)
        expect(four.planning.groups).toBe(1)
        expect(placeGroup(bag, planning, [Fire, Fire, Fire, Fire]).planning).toBe(planning)
    })

    it('draws what is left when the bag holds fewer than 3 runes', () => {
        const start = startPlanning(bagOf(Fire, Water), 'hero')
        const result = drawGroup(start.bag, start.planning, first)
        expect(result.drawn).toHaveLength(2)
        expect(canDrawGroup(result.bag, result.planning)).toBe(false)
    })

    it('stops planning at the fifth Miss rune and puts the Dark runes that fit nowhere back', () => {
        const start = startPlanning(bagOf(Dark, Dark, Dark, Dark, Dark, Dark, Fire, Wild), 'hero')
        const once = placeGroup(start.bag, start.planning, [Dark, Dark, Dark])
        expect(isPlanningOver(once.planning)).toBe(false)
        const full = placeGroup(once.bag, once.planning, [Dark, Fire, Dark])
        expect(types(full.planning.missTrack)).toEqual([Dark, Dark, Dark, Dark, Dark])
        expect(types(full.planning.onFeats)).toEqual([Fire])
        expect(isPlanningOver(full.planning)).toBe(true)
        expect(canDrawGroup(full.bag, full.planning)).toBe(false)
        // The 3rd Dark rune of the group found the track full: it goes back to the bag.
        const rest = placeGroup(once.bag, once.planning, [Dark, Dark, Dark])
        expect(types(rest.planning.missTrack)).toHaveLength(5)
        expect(rest.planning.leftovers).toEqual([Dark])
        expect([...rest.bag.inBag].sort()).toEqual([Dark, Fire, Wild].sort())
        expect(rest.bag.drawn).toHaveLength(5)
    })

    it('keeps the last group drawn, with the runes that went back to the bag', () => {
        const darks = Array<RuneType>(7).fill(Dark)
        const start = startPlanning(bagOf(...darks, Fire, Wild), 'hero')
        const once = placeGroup(start.bag, start.planning, [Fire, Dark, Dark])
        expect(lastGroup(once.planning)).toEqual([Fire, Dark, Dark])
        const twice = placeGroup(once.bag, once.planning, [Dark, Wild, Dark])
        expect(lastGroup(twice.planning).sort()).toEqual([Dark, Dark, Wild].sort())
        const thrice = placeGroup(twice.bag, twice.planning, [Dark, Dark, Dark])
        expect(lastGroup(thrice.planning)).toEqual([Dark, Dark, Dark])
        expect(thrice.planning.leftovers).toEqual([Dark, Dark])
    })

    it('gives the runes of the last group that are still on the table', () => {
        const darks = Array<RuneType>(6).fill(Dark)
        const start = startPlanning(bagOf(...darks, Fire), 'hero')
        const once = placeGroup(start.bag, start.planning, [Dark, Dark, Dark])
        const twice = placeGroup(once.bag, once.planning, [Dark, Fire, Dark])
        expect(lastGroupOnTable(twice.planning).sort()).toEqual([Dark, Dark, Fire].sort())
        const full = placeGroup(start.bag, start.planning, [Dark, Dark, Dark])
        const over = placeGroup(full.bag, full.planning, [Dark, Dark, Dark])
        // 2 Dark runes found a slot, the 3rd went back to the bag.
        expect(lastGroupOnTable(over.planning)).toEqual([Dark, Dark])
        expect(lastGroup(over.planning)).toEqual([Dark, Dark, Dark])
    })

    it('sends a rune of the last group back to the bag once the Miss track is full', () => {
        const start = startPlanning(bagOf(Dark, Dark, Dark, Dark, Dark, Fire, Water), 'hero')
        const first3 = placeGroup(start.bag, start.planning, [Dark, Dark, Dark])
        const full = placeGroup(first3.bag, first3.planning, [Dark, Dark, Fire])
        expect(isPlanningOver(full.planning)).toBe(true)
        const index = full.planning.onFeats.findIndex((rune) => rune.type === Fire)
        const sent = sendBackToBag(full.bag, full.planning, index)
        expect(sent.planning.onFeats).toEqual([])
        expect(sent.planning.leftovers).toEqual([Fire])
        expect([...sent.bag.inBag].sort()).toEqual([Fire, Water].sort())
        expect(sent.bag.drawn).toHaveLength(5)
    })

    it('sends no rune back to the bag before the Miss track is full or from an older group', () => {
        const start = startPlanning(bagOf(Fire, Dark, Dark, Dark, Dark, Water, Dark), 'hero')
        const once = placeGroup(start.bag, start.planning, [Fire, Dark, Dark])
        expect(sendBackToBag(once.bag, once.planning, 0).planning).toBe(once.planning)
        const full = placeGroup(once.bag, once.planning, [Dark, Dark, Dark])
        // The Fire rune came from the first group: it stays on its feat.
        expect(sendBackToBag(full.bag, full.planning, 0).planning).toBe(full.planning)
        const stopped = stopPlanning(once.planning)
        expect(sendBackToBag(once.bag, stopped, 0).planning).toBe(stopped)
    })

    it('ends a combat for a hero with every rune back in the bag', () => {
        const start = startPlanning(bagOf(Fire, Dark, Water, Wild), 'hero')
        const drawn = placeGroup(start.bag, start.planning, [Fire, Dark, Water])
        const hero = { bag: drawn.bag, progress: emptyProgress() }
        const ended = endCombatForHero(hero)
        expect(ended.hero.bag.drawn).toEqual([])
        expect(ended.hero.bag.inBag).toHaveLength(4)
        expect([...ended.returned].sort()).toEqual([Dark, Fire, Water].sort())
        expect(ended.hero.progress.xp).toBe(0)
        // The end with enemies defeated (ticket #13) gives XP through the same function.
        expect(endCombatForHero(hero, 1).hero.progress.xp).toBe(1)
    })

    it('gives the effect of the Miss track at resolution for each count of runes', () => {
        const withMisses = (count: number) => {
            const start = startPlanning(bagOf(...Array<RuneType>(6).fill(Dark)), 'hero')
            let planning = start.planning
            let bag = start.bag
            for (let drawn = 0; drawn < count; drawn += 3) {
                const group = Array<RuneType>(Math.min(3, count - drawn)).fill(Dark)
                const placed = placeGroup(bag, planning, group)
                bag = placed.bag
                planning = placed.planning
            }
            return stopPlanning(planning)
        }
        const zones = [0, 1, 2, 3, 4, 5].map((count) => missTrackEffect(withMisses(count), false))
        expect(zones.map((effect) => effect.zone)).toEqual([
            'positive',
            'positive',
            'positive',
            'positive',
            'neutral',
            'negative'
        ])
        expect(zones.every((effect) => !effect.heroCardMiss)).toBe(true)
        // The Miss effect of the hero card triggers only with an exhausted card and a full track.
        expect(missTrackEffect(withMisses(5), true).heroCardMiss).toBe(true)
        expect(missTrackEffect(withMisses(4), true)).toEqual({
            zone: 'neutral',
            heroCardMiss: false
        })
        expect(missTrackEffect(withMisses(3), true).heroCardMiss).toBe(false)
    })

    it('gives 1 XP when the enemies are defeated, with every rune back in the bag', () => {
        const start = startPlanning(bagOf(Fire, Dark, Water, Wild), 'hero')
        const drawn = placeGroup(start.bag, start.planning, [Fire, Dark, Water])
        const progress = { ...emptyProgress(), xp: 2, totalXp: 5 }
        const ended = endCombatForHero({ bag: drawn.bag, progress }, 1)
        expect(ended.hero.progress.xp).toBe(3)
        expect(ended.hero.progress.totalXp).toBe(6)
        expect(ended.hero.bag.drawn).toEqual([])
        expect([...ended.hero.bag.inBag].sort()).toEqual([Dark, Fire, Water, Wild].sort())
    })

    it('moves a rune from the feats to the Miss track and back with a tap', () => {
        const start = startPlanning(bagOf(Fire, Dark, Water), 'hero')
        const drawn = placeGroup(start.bag, start.planning, [Fire, Dark, Water])
        const moved = moveRune(drawn.bag, drawn.planning, 'feats', 1)
        expect(types(moved.planning.onFeats)).toEqual([Fire])
        expect(types(moved.planning.missTrack)).toEqual([Dark, Water])
        const back = moveRune(moved.bag, moved.planning, 'miss', 1)
        expect(types(back.planning.onFeats)).toEqual([Fire, Water])
        expect(types(back.planning.missTrack)).toEqual([Dark])
        expect([...back.bag.drawn].sort()).toEqual([Dark, Fire, Water].sort())
    })

    it('never moves a Dark rune to the feats', () => {
        const start = startPlanning(bagOf(Dark), 'hero')
        const drawn = placeGroup(start.bag, start.planning, [Dark])
        const moved = moveRune(drawn.bag, drawn.planning, 'miss', 0)
        expect(moved.planning).toBe(drawn.planning)
    })

    it('ends planning when a tap puts the fifth rune on the Miss track', () => {
        const start = startPlanning(bagOf(Dark, Dark, Dark, Dark, Fire), 'hero')
        let { bag, planning } = placeGroup(start.bag, start.planning, [Dark, Dark, Fire])
        ;({ bag, planning } = placeGroup(bag, planning, [Dark, Dark]))
        expect(isPlanningOver(planning)).toBe(false)
        const moved = moveRune(bag, planning, 'feats', 0)
        expect(missCount(moved.planning)).toBe(5)
        expect(isPlanningOver(moved.planning)).toBe(true)
        // Planning is over: no more taps. Undo takes a wrong tap back.
        expect(moveRune(moved.bag, moved.planning, 'miss', 4).planning).toBe(moved.planning)
    })

    it('stops drawing when the player chooses to', () => {
        const start = startPlanning(bagOf(Fire, Water, Wild, Fire), 'hero')
        const drawn = placeGroup(start.bag, start.planning, [Fire, Water, Wild])
        const stopped = stopPlanning(drawn.planning)
        expect(isPlanningOver(stopped)).toBe(true)
        expect(canDrawGroup(drawn.bag, stopped)).toBe(false)
        expect(placeGroup(drawn.bag, stopped, [Fire]).planning).toBe(stopped)
        expect(moveRune(drawn.bag, stopped, 'feats', 0).planning).toBe(stopped)
    })

    describe('exhaust the hero card', () => {
        const darks = Array<RuneType>(6).fill(Dark)
        /** Fire and Water on the feats, then a group of 3 Dark runes on the Miss track. */
        const twoGroups = () => {
            const start = startPlanning(bagOf(Fire, Water, Wild, ...darks), 'hero')
            const once = placeGroup(start.bag, start.planning, [Fire, Water, Dark])
            return placeGroup(once.bag, once.planning, [Dark, Dark, Dark])
        }

        it('returns the last group drawn to the bag, Miss track runes included', () => {
            const { bag, planning } = twoGroups()
            const result = exhaustInPlanning({ bag, exhausted: false }, planning)
            expect(result?.hero.exhausted).toBe(true)
            expect(result?.returned).toEqual([Dark, Dark, Dark])
            expect(types(result?.planning.onFeats ?? [])).toEqual([Fire, Water])
            expect(types(result?.planning.missTrack ?? [])).toEqual([Dark])
            expect([...(result?.hero.bag.drawn ?? [])].sort()).toEqual([Dark, Fire, Water].sort())
            expect(result?.hero.bag.inBag).toHaveLength(6)
        })

        it('lets the hero draw again after the exhaust', () => {
            const { bag, planning } = twoGroups()
            const result = exhaustInPlanning({ bag, exhausted: false }, planning)
            if (!result) throw new Error('No exhaust')
            expect(isPlanningOver(result.planning)).toBe(false)
            expect(canDrawGroup(result.hero.bag, result.planning)).toBe(true)
            const next = placeGroup(result.hero.bag, result.planning, [Wild, Dark])
            expect(next.planning.groups).toBe(3)
            expect(types(next.planning.missTrack)).toEqual([Dark, Dark])
        })

        it('frees a full Miss track and forgets the runes of that group that fit nowhere', () => {
            const start = startPlanning(bagOf(Fire, ...darks), 'hero')
            const once = placeGroup(start.bag, start.planning, [Dark, Dark, Dark])
            const full = placeGroup(once.bag, once.planning, [Dark, Dark, Dark])
            expect(full.planning.leftovers).toEqual([Dark])
            const result = exhaustInPlanning({ bag: full.bag, exhausted: false }, full.planning)
            // The 2 Dark runes on the track return; the 3rd was already back in the bag.
            expect(result?.returned).toEqual([Dark, Dark])
            expect(missCount(result?.planning ?? full.planning)).toBe(3)
            expect(result?.planning.leftovers).toEqual([])
            expect(result?.hero.bag.inBag).toHaveLength(4)
        })

        it('returns the last group only once', () => {
            const { bag, planning } = twoGroups()
            const result = exhaustInPlanning({ bag, exhausted: false }, planning)
            if (!result) throw new Error('No exhaust')
            // Even with the card refreshed, the older group stays on the table.
            expect(
                exhaustInPlanning({ ...result.hero, exhausted: false }, result.planning)
            ).toBeNull()
            expect(canExhaustInPlanning(result.planning, false)).toBe(false)
        })

        it('exhausts after a stop and opens planning again', () => {
            const start = startPlanning(bagOf(Fire, Water, Wild, ...darks), 'hero')
            const once = placeGroup(start.bag, start.planning, [Dark, Dark, Fire])
            const twice = placeGroup(once.bag, once.planning, [Dark, Dark, Water])
            const stopped = stopPlanning(twice.planning)
            expect(missCount(stopped)).toBe(4)
            expect(canExhaustInPlanning(stopped, false)).toBe(true)
            const result = exhaustInPlanning({ bag: twice.bag, exhausted: false }, stopped)
            expect(result?.returned).toEqual([Water, Dark, Dark])
            expect(missCount(result?.planning ?? stopped)).toBe(2)
            expect(result?.planning.stopped).toBe(false)
            expect(canDrawGroup(result?.hero.bag ?? twice.bag, result?.planning ?? stopped)).toBe(
                true
            )
            // The hero may stop again.
            expect(stopPlanning(result?.planning ?? stopped).stopped).toBe(true)
        })

        it('does not exhaust an exhausted card, nor before a draw', () => {
            const { bag, planning } = twoGroups()
            expect(canExhaustInPlanning(planning, false)).toBe(true)
            expect(canExhaustInPlanning(planning, true)).toBe(false)
            expect(exhaustInPlanning({ bag, exhausted: true }, planning)).toBeNull()
            const start = startPlanning(bagOf(Fire), 'hero')
            expect(
                exhaustInPlanning({ bag: start.bag, exhausted: false }, start.planning)
            ).toBeNull()
            expect(canExhaustInPlanning(start.planning, false)).toBe(false)
        })
    })

    it.each([
        [0, 'positive'],
        [3, 'positive'],
        [4, 'neutral'],
        [5, 'negative']
    ])('puts a Miss track of %i runes in the %s zone', (count, zone) => {
        expect(missZone(count)).toBe(zone)
    })

    it('refuses a group with a rune that is not in the bag', () => {
        const start = startPlanning(bagOf(Fire, Water), 'hero')
        const result = placeGroup(start.bag, start.planning, [Dark])
        expect(result.bag).toBe(start.bag)
        expect(result.planning).toBe(start.planning)
    })

    describe('combat odds', () => {
        // 5 Dark runes in a bag of 15, as in the bag of Lydana.
        const lydana = [...Array<RuneType>(5).fill(Dark), ...Array<RuneType>(10).fill(Fire)]
        const withMiss = (count: number) => {
            const start = startPlanning(
                bagOf(...lydana, ...Array<RuneType>(count).fill(Dark)),
                'hero'
            )
            let { bag, planning } = start
            for (let left = count; left > 0; left -= 3) {
                ;({ bag, planning } = placeGroup(
                    bag,
                    planning,
                    Array<RuneType>(Math.min(3, left)).fill(Dark)
                ))
            }
            return { inBag: bag.inBag, planning }
        }

        it('gives the chance of at least 1 Dark rune in the next 3', () => {
            // 1 - C(10,3) / C(15,3) = 1 - 120 / 455
            const { inBag, planning } = withMiss(0)
            expect(combatOdds(inBag, planning).dark).toBeCloseTo(335 / 455, 10)
        })

        it('gives the chance that the next draw fills the Miss track', () => {
            // 2 free slots: at least 2 Dark runes in 3, (C(5,2) C(10,1) + C(5,3)) / C(15,3)
            expect(combatOdds(withMiss(3).inBag, withMiss(3).planning).fillsMissTrack).toBeCloseTo(
                110 / 455,
                10
            )
            // 1 free slot: at least 1 Dark rune in 3
            expect(combatOdds(withMiss(4).inBag, withMiss(4).planning).fillsMissTrack).toBeCloseTo(
                335 / 455,
                10
            )
            // 4 free slots: 3 runes cannot fill them
            expect(combatOdds(withMiss(1).inBag, withMiss(1).planning).fillsMissTrack).toBe(0)
        })

        it('gives no chance when the bag is empty', () => {
            const start = startPlanning(bagOf(), 'hero')
            expect(combatOdds(start.bag.inBag, start.planning)).toEqual({
                dark: 0,
                fillsMissTrack: 0
            })
        })
    })
})

describe('party combat', () => {
    // The heroes of one region fight together: each plans on their own, resolution waits for all.
    const planningWith = (characterId: string, misses: number, stopped: boolean): HeroPlanning => {
        const start = startPlanning(bagOf(...Array<RuneType>(6).fill(Dark)), characterId)
        const placed =
            misses === 0
                ? start
                : placeGroup(start.bag, start.planning, Array<RuneType>(misses).fill(Dark))
        return stopped ? stopPlanning(placed.planning) : placed.planning
    }
    const ready = () => false

    it('waits for every hero in the combat to stop or fill the Miss track', () => {
        const combat: Combat = {
            id: 'region',
            number: 1,
            heroes: [planningWith('lydana', 2, true), planningWith('ulf', 1, false)]
        }
        expect(stillPlanning(combat)).toEqual(['ulf'])
        expect(startResolution(combat, ready)).toBe(combat)
        expect(resolutionOf(combat, 'lydana')).toBeUndefined()
    })

    it('starts resolution when the last hero is done, with the effect of each hero', () => {
        // A full Miss track ends planning without a stop.
        const full = placeGroup(bagOf(Dark, Dark), planningWith('ulf', 3, false), [Dark, Dark])
        const combat: Combat = {
            id: 'region',
            number: 1,
            heroes: [planningWith('lydana', 2, true), full.planning]
        }
        expect(stillPlanning(combat)).toEqual([])
        const started = startResolution(combat, (id) => id === 'ulf')
        expect(resolutionOf(started, 'lydana')).toMatchObject({
            zone: 'positive',
            heroCardMiss: false
        })
        expect(resolutionOf(started, 'ulf')).toMatchObject({ zone: 'negative', heroCardMiss: true })
    })

    it('keeps the sum of the statuses that the Miss track of each hero triggers (R p.20)', () => {
        const full = placeGroup(bagOf(Dark, Dark), planningWith('ulf', 3, false), [Dark, Dark])
        const four = placeGroup(bagOf(Dark), planningWith('brann', 3, false), [Dark])
        expect(missCount(four.planning)).toBe(4)
        const combat: Combat = {
            id: 'region',
            number: 1,
            heroes: [planningWith('lydana', 2, true), full.planning, stopPlanning(four.planning)]
        }
        const tokens: Record<string, StatusToken[]> = {
            lydana: [
                { aspect: 'attack', side: 'positive' },
                { aspect: 'health', side: 'negative' }
            ],
            ulf: [
                { aspect: 'defense', side: 'negative' },
                { aspect: 'health', side: 'negative' }
            ],
            brann: [{ aspect: 'attack', side: 'positive' }]
        }
        const started = startResolution(combat, ready, (id) => tokens[id] ?? [])
        expect(resolutionOf(started, 'lydana')?.statuses).toEqual({
            health: 0,
            chronicle: 1,
            attack: 1,
            defense: 0
        })
        expect(resolutionOf(started, 'ulf')?.statuses).toEqual({
            health: -3,
            chronicle: 0,
            attack: 0,
            defense: -1
        })
        expect(resolutionOf(started, 'brann')?.statuses).toEqual({
            health: 0,
            chronicle: 0,
            attack: 0,
            defense: 0
        })
    })

    it('gives the phase of each hero: planning, waiting for the others, ready, resolution', () => {
        const combat: Combat = {
            id: 'region',
            number: 1,
            heroes: [planningWith('lydana', 2, true), planningWith('ulf', 1, false)]
        }
        expect(combatPhase(combat, 'lydana')).toBe('waiting')
        expect(combatPhase(combat, 'ulf')).toBe('planning')
        expect(canStartResolution(combat)).toBe(false)
        const done: Combat = {
            ...combat,
            heroes: [planningWith('lydana', 2, true), planningWith('ulf', 1, true)]
        }
        expect(combatPhase(done, 'ulf')).toBe('ready')
        expect(canStartResolution(done)).toBe(true)
        const started = startResolution(done, ready)
        expect(combatPhase(started, 'lydana')).toBe('resolution')
        expect(canStartResolution(started)).toBe(false)
    })

    it('gives a new combat the lowest number no running combat holds', () => {
        const numbered = (...numbers: number[]): Combat[] =>
            numbers.map((number) => ({ id: `c${number}`, number, heroes: [] }))
        expect(nextCombatNumber([])).toBe(1)
        expect(nextCombatNumber(numbered(1, 2))).toBe(3)
        expect(nextCombatNumber(numbered(2, 3))).toBe(1)
        expect(nextCombatNumber(numbered(1, 3))).toBe(2)
    })

    it('lets a hero join a new combat only when in no combat and in no test', () => {
        const [lydana, ulf, brann] = ['Lydana', 'Ulf', 'Brann'].map((name) => customCharacter(name))
        if (!lydana || !ulf || !brann) throw new Error('No hero')
        const campaign: Campaign = {
            ...createCampaign('Winter', [
                lydana,
                ulf,
                { ...brann, test: { type: 'Strength', difficulty: 2 } }
            ]),
            combats: [{ id: 'region', number: 1, heroes: [planningWith(lydana.id, 0, false)] }]
        }
        expect(campaign.characters.map((hero) => canJoinCombat(campaign, hero))).toEqual([
            false,
            true,
            false
        ])
    })

    it('keeps the effect frozen once resolution has started', () => {
        const combat: Combat = {
            id: 'region',
            number: 1,
            heroes: [planningWith('lydana', 3, true)]
        }
        const started = startResolution(combat, ready)
        // A later exhaust or refresh does not change the effect shown.
        expect(startResolution(started, () => true)).toBe(started)
        expect(resolutionOf(started, 'lydana')).toMatchObject({
            zone: 'positive',
            heroCardMiss: false
        })
    })
})

describe('rune slots in planning', () => {
    const { Earth, Wind } = RuneType
    // Volgr's Shield Bash and Parry, with their slots from the feat catalog.
    const shieldBash: HandFeat = {
        id: 'hero-0',
        slots: [
            [Fire, Water],
            [Fire, Water]
        ]
    }
    const parry: HandFeat = { id: 'hero-2', slots: [[Wind], [Earth]] }
    const typed: HandFeat = { id: 'hero-1', slots: null }
    const at = (card: HandFeat, slot: number) => ({ card: card.id, slot })
    const many = (type: RuneType, count: number) => Array<RuneType>(count).fill(type)

    const drawn = (feats: HandFeat[], ...groups: RuneType[][]) => {
        const all = [Fire, Water, Earth, Wind, Dark].flatMap((type) => many(type, 6))
        let { bag, planning } = startPlanning(bagOf(...all, Wild, Wild), 'hero')
        for (const group of groups) ({ bag, planning } = placeGroup(bag, planning, group, feats))
        return { bag, planning }
    }

    it('waits for the player to place each rune that fits a free slot; a Dark rune goes to the Miss track', () => {
        const { bag, planning } = drawn([shieldBash, parry], [Fire, Dark, Earth])
        expect(types(planning.toPlace)).toEqual([Fire, Earth])
        expect(types(planning.missTrack)).toEqual([Dark])
        expect(planning.onFeats).toEqual([])
        expect([...bag.drawn].sort()).toEqual([Dark, Earth, Fire].sort())
        // Draw 3 and Stop drawing wait for the runes to place.
        expect(canDrawGroup(bag, planning)).toBe(false)
        expect(stopPlanning(planning)).toBe(planning)
        expect(isPlanningOver(planning)).toBe(false)
    })

    it('sends a rune that fits no free slot to the Miss track by itself, after the slots of the earlier runes', () => {
        const { planning } = drawn([parry], [Wind, Wind, Earth])
        expect(types(planning.toPlace)).toEqual([Wind, Earth])
        expect(types(planning.missTrack)).toEqual([Wind])
        // A dual slot and a Fire slot: the 2 Fire runes take both, the Water rune fits nowhere.
        const mixedSlots: HandFeat = { id: 'class-0', slots: [[Fire, Water], [Fire]] }
        expect(types(drawn([mixedSlots], [Fire, Fire, Water]).planning.missTrack)).toEqual([Water])
        // Water, then Fire: the best placement keeps both (Water on the dual slot).
        const both = drawn([mixedSlots], [Water, Water, Fire]).planning
        expect(types(both.toPlace)).toEqual([Water, Fire])
        expect(types(both.missTrack)).toEqual([Water])
    })

    it('places a rune on a matching free slot with a tap, and never strands another rune', () => {
        const mixedSlots: HandFeat = { id: 'class-0', slots: [[Fire, Water], [Fire]] }
        const feats = [mixedSlots]
        const start = drawn(feats, [Water, Fire, Dark])
        const { bag, planning } = start
        const fire = { from: 'toPlace' as const, index: 1 }
        // Fire on the dual slot would leave the Water rune nowhere: only the Fire slot is offered.
        expect(placeTargets(planning, feats, fire)).toEqual({
            slots: [at(mixedSlots, 1)],
            onFeat: false
        })
        expect(placeRune(bag, planning, feats, fire, at(mixedSlots, 0)).planning).toBe(planning)
        const placed = placeRune(bag, planning, feats, fire, at(mixedSlots, 1))
        expect(placed.planning.onFeats).toEqual([{ type: Fire, group: 1, on: at(mixedSlots, 1) }])
        expect(types(placed.planning.toPlace)).toEqual([Water])
        // A taken slot or a slot of another type takes no rune.
        const water = { from: 'toPlace' as const, index: 0 }
        expect(
            placeRune(placed.bag, placed.planning, feats, water, at(mixedSlots, 1)).planning
        ).toBe(placed.planning)
        const done = placeRune(placed.bag, placed.planning, feats, water, at(mixedSlots, 0))
        expect(done.planning.toPlace).toEqual([])
        expect([...done.bag.drawn].sort()).toEqual([Dark, Fire, Water].sort())
        expect(isActive(done.planning, mixedSlots)).toBe(true)
        expect(canDrawGroup(done.bag, done.planning)).toBe(true)
    })

    it('moves a rune of the last group between matching free slots only; an older rune stays', () => {
        const feats = [shieldBash, parry]
        let { bag, planning } = drawn(feats, [Water, Dark, Dark])
        ;({ bag, planning } = placeRune(
            bag,
            planning,
            feats,
            { from: 'toPlace', index: 0 },
            at(shieldBash, 0)
        ))
        ;({ bag, planning } = placeGroup(bag, planning, [Wild, Dark, Dark], feats))
        // The Wild rune fits any free slot: the second slot of Shield Bash and both of Parry.
        expect(placeTargets(planning, feats, { from: 'toPlace', index: 0 }).slots).toEqual([
            at(shieldBash, 1),
            at(parry, 0),
            at(parry, 1)
        ])
        ;({ bag, planning } = placeRune(
            bag,
            planning,
            feats,
            { from: 'toPlace', index: 0 },
            at(parry, 0)
        ))
        const wild = planning.onFeats.findIndex((rune) => rune.type === Wild)
        const moved = placeRune(bag, planning, feats, { from: 'feats', index: wild }, at(parry, 1))
        expect(moved.planning.onFeats[wild]).toEqual({ type: Wild, group: 2, on: at(parry, 1) })
        // The Water rune of the first group never moves (R p.19), not to the Miss track either.
        const water = planning.onFeats.findIndex((rune) => rune.type === Water)
        expect(placeTargets(planning, feats, { from: 'feats', index: water }).slots).toEqual([])
        expect(
            placeRune(bag, planning, feats, { from: 'feats', index: water }, at(shieldBash, 1))
                .planning
        ).toBe(planning)
        expect(moveRune(bag, planning, 'feats', wild, feats).planning).toBe(planning)
        // A rune on the Miss track fits no feat when every feat has slots: it stays.
        expect(moveRune(bag, planning, 'miss', 0, feats).planning).toBe(planning)
    })

    it('marks a feat active once every slot holds a rune', () => {
        const feats = [parry]
        let { bag, planning } = drawn(feats, [Wind, Earth, Fire])
        expect(isActive(planning, parry)).toBe(false)
        ;({ bag, planning } = placeRune(
            bag,
            planning,
            feats,
            { from: 'toPlace', index: 0 },
            at(parry, 0)
        ))
        expect(isActive(planning, parry)).toBe(false)
        ;({ planning } = placeRune(
            bag,
            planning,
            feats,
            { from: 'toPlace', index: 0 },
            at(parry, 1)
        ))
        expect(isActive(planning, parry)).toBe(true)
        expect(isActive(planning, typed)).toBe(false)
    })

    it('puts the runes that fit nowhere back in the bag once the Miss track is full', () => {
        const feats = [parry]
        const { bag, planning } = drawn(feats, [Dark, Dark, Dark], [Dark, Fire, Water])
        expect(missCount(planning)).toBe(5)
        expect(planning.leftovers).toEqual([Water])
        expect(bag.inBag.filter((rune) => rune === Water)).toHaveLength(6)
        expect(isPlanningOver(planning)).toBe(true)
    })

    it('waits for the runes to place before planning ends, even with a full Miss track', () => {
        const feats = [parry]
        const { bag, planning } = drawn(feats, [Dark, Dark, Dark], [Dark, Dark, Wind])
        expect(missCount(planning)).toBe(5)
        expect(isPlanningOver(planning)).toBe(false)
        expect(canDrawGroup(bag, planning)).toBe(false)
        const placed = placeRune(bag, planning, feats, { from: 'toPlace', index: 0 }, at(parry, 0))
        expect(isPlanningOver(placed.planning)).toBe(true)
    })

    it('lets the player choose for a feat with no slot data: only Dark runes go to the Miss track', () => {
        const feats = [parry, typed]
        const { bag, planning } = drawn(feats, [Fire, Dark, Wind])
        // Wind fits Parry: it waits. Fire fits no known slot: it goes on a feat, the typed one.
        expect(types(planning.toPlace)).toEqual([Wind])
        expect(planning.onFeats).toEqual([{ type: Fire, group: 1, stays: true }])
        expect(types(planning.missTrack)).toEqual([Dark])
        const toMiss = moveRune(bag, planning, 'feats', 0, feats)
        // On the Miss track, the rune is on no card.
        expect(toMiss.planning.missTrack).toEqual([
            { type: Dark, group: 1 },
            { type: Fire, group: 1 }
        ])
        expect(moveRune(toMiss.bag, toMiss.planning, 'miss', 1, feats).planning.onFeats).toEqual([
            { type: Fire, group: 1, stays: true }
        ])
        // The Wind rune may also go on the typed feat.
        expect(placeTargets(planning, feats, { from: 'toPlace', index: 0 })).toEqual({
            slots: [at(parry, 0)],
            onFeat: true
        })
        const onTyped = placeRune(bag, planning, feats, { from: 'toPlace', index: 0 }, null)
        expect(onTyped.planning.onFeats).toEqual([
            { type: Fire, group: 1, stays: true },
            { type: Wind, group: 1, stays: true }
        ])
        expect(onTyped.planning.toPlace).toEqual([])
    })

    it('offers "on a feat" to a rune to place once its card loses its slot data', () => {
        // Parry holds the slots of the Wind and Earth runes; then a level up or a typed name
        // takes the slot data of the card away while the runes wait.
        const { bag, planning } = drawn([parry], [Wind, Earth, Dark])
        const lost: HandFeat = { id: parry.id, slots: null }
        const wind = { from: 'toPlace' as const, index: 0 }
        expect(placeTargets(planning, [lost], wind)).toEqual({ slots: [], onFeat: true })
        let next = placeRune(bag, planning, [lost], wind, null)
        next = placeRune(next.bag, next.planning, [lost], wind, null)
        expect(next.planning.toPlace).toEqual([])
        expect(types(next.planning.onFeats)).toEqual([Wind, Earth])
        expect(canDrawGroup(next.bag, next.planning)).toBe(true)
        // With the slot data still there, a rune with a free slot gets no "on a feat".
        expect(placeTargets(planning, [parry], wind).onFeat).toBe(false)
    })

    it('keeps a rune of the last group on a slot of a card that loses its slot data', () => {
        const feats = [shieldBash, parry]
        let { bag, planning } = drawn(feats, [Wild, Dark, Dark])
        ;({ bag, planning } = placeRune(
            bag,
            planning,
            feats,
            { from: 'toPlace', index: 0 },
            at(shieldBash, 0)
        ))
        // A level up or a typed name takes the slot data of Shield Bash away.
        const lost: HandFeat = { id: shieldBash.id, slots: null }
        const hand = [lost, parry]
        const wild = { from: 'feats' as const, index: 0 }
        expect(placeTargets(planning, hand, wild)).toEqual({ slots: [], onFeat: false })
        for (const to of [at(parry, 0), at(parry, 1), null]) {
            const result = placeRune(bag, planning, hand, wild, to)
            expect(result.planning).toBe(planning)
            expect(result.bag).toBe(bag)
        }
        // It does not go to the Miss track either.
        expect(moveRune(bag, planning, 'feats', 0, hand).planning).toBe(planning)
    })

    it('still moves a rune of the last group on a slot of a card that keeps its slot data', () => {
        const feats = [shieldBash, parry]
        let { bag, planning } = drawn(feats, [Wild, Dark, Dark])
        ;({ bag, planning } = placeRune(
            bag,
            planning,
            feats,
            { from: 'toPlace', index: 0 },
            at(shieldBash, 0)
        ))
        const wild = { from: 'feats' as const, index: 0 }
        expect(placeTargets(planning, feats, wild)).toEqual({
            slots: [at(shieldBash, 1), at(parry, 0), at(parry, 1)],
            onFeat: false
        })
        const moved = placeRune(bag, planning, feats, wild, at(parry, 0))
        expect(moved.planning.onFeats).toEqual([{ type: Wild, group: 1, on: at(parry, 0) }])
    })

    it('lets a rune drawn before any card take a free slot it fits, from any group', () => {
        // Pick mode: runes drawn before the cards go on a feat with no slot.
        let { bag, planning } = drawn([], [Wind, Fire, Dark], [Earth, Dark, Dark])
        const feats = [parry]
        const wind = { from: 'feats' as const, index: 0 }
        expect(placeTargets(planning, feats, wind)).toEqual({
            slots: [at(parry, 0)],
            onFeat: false
        })
        // The Fire rune fits no slot of Parry: it stays on a feat.
        expect(placeTargets(planning, feats, { from: 'feats', index: 1 }).slots).toEqual([])
        ;({ bag, planning } = placeRune(bag, planning, feats, wind, at(parry, 0)))
        ;({ planning } = placeRune(bag, planning, feats, { from: 'feats', index: 2 }, at(parry, 1)))
        expect(planning.onFeats).toEqual([
            { type: Wind, group: 1, on: at(parry, 0) },
            { type: Fire, group: 1 },
            { type: Earth, group: 2, on: at(parry, 1) }
        ])
        expect(isActive(planning, parry)).toBe(true)
        // The Wind rune of the first group is on a real slot now: it stays there (R p.19).
        expect(placeTargets(planning, [parry, shieldBash], wind).slots).toEqual([])
        // No move once planning is over.
        const stopped = stopPlanning(drawn([], [Wind, Fire, Dark]).planning)
        expect(placeTargets(stopped, feats, wind).slots).toEqual([])
    })

    it('lets only a rune put on the feats with no card in hand take a slot later (R p.19)', () => {
        const feats = [parry, typed]
        const loose = (index: number) => ({ from: 'feats' as const, index })
        const slotsOf = (planning: HeroPlanning, index: number) =>
            placeTargets(planning, feats, loose(index)).slots
        // No card in hand: the Wind rune was never on a card. It may take a slot later.
        const empty = drawn([], [Wind, Fire, Dark])
        expect(slotsOf(empty.planning, 0)).toEqual([at(parry, 0)])
        // It goes to the Miss track and back with no card in hand: still on no card.
        const toMiss = moveRune(empty.bag, empty.planning, 'feats', 0, [])
        const back = moveRune(toMiss.bag, toMiss.planning, 'miss', 1, [])
        expect(slotsOf(back.planning, 1)).toEqual([at(parry, 0)])

        // A mixed hand: the second Wind rune goes on the typed card by default, and the first
        // one goes there with a tap. Both stay on that card.
        const mixed = drawn(feats, [Wind, Wind, Dark])
        const onTyped = placeRune(
            mixed.bag,
            mixed.planning,
            feats,
            { from: 'toPlace', index: 0 },
            null
        )
        expect(types(onTyped.planning.onFeats)).toEqual([Wind, Wind])
        expect(slotsOf(onTyped.planning, 0)).toEqual([])
        expect(slotsOf(onTyped.planning, 1)).toEqual([])
        expect(
            placeRune(onTyped.bag, onTyped.planning, feats, loose(1), at(parry, 0)).planning
        ).toBe(onTyped.planning)

        // A rune to place whose card lost its slot data: it stays on that card when the slot data
        // comes back.
        const lost: HandFeat = { id: parry.id, slots: null }
        const waiting = drawn([parry], [Wind, Earth, Dark])
        const kept = placeRune(
            waiting.bag,
            waiting.planning,
            [lost],
            { from: 'toPlace', index: 0 },
            null
        )
        expect(placeTargets(kept.planning, [parry], loose(0)).slots).toEqual([])

        // A rune moved back from the Miss track with a card in hand: it is on that card now.
        const fromMiss = moveRune(toMiss.bag, toMiss.planning, 'miss', 1, feats).planning
        expect(types(fromMiss.onFeats)).toEqual([Fire, Wind])
        expect(slotsOf(fromMiss, 1)).toEqual([])

        // Every card in hand is typed: the runes sit on those cards, then a known card comes.
        const allTyped = drawn([typed], [Wind, Fire, Dark])
        expect(types(allTyped.planning.onFeats)).toEqual([Wind, Fire])
        expect(slotsOf(allTyped.planning, 0)).toEqual([])
    })

    it("keeps today's flow with no feat card or no slot data", () => {
        for (const feats of [[], [typed]]) {
            const { planning } = drawn(feats, [Fire, Dark, Wind])
            expect(types(planning.onFeats)).toEqual([Fire, Wind])
            expect(planning.toPlace).toEqual([])
        }
    })

    it('returns the last group on an exhaust, the runes to place and on slots included', () => {
        const feats = [shieldBash, parry]
        let { bag, planning } = drawn(feats, [Fire, Dark, Dark])
        ;({ bag, planning } = placeRune(
            bag,
            planning,
            feats,
            { from: 'toPlace', index: 0 },
            at(shieldBash, 0)
        ))
        ;({ bag, planning } = placeGroup(bag, planning, [Water, Wind, Dark], feats))
        ;({ bag, planning } = placeRune(
            bag,
            planning,
            feats,
            { from: 'toPlace', index: 0 },
            at(shieldBash, 1)
        ))
        expect(lastGroupOnTable(planning).sort()).toEqual([Dark, Water, Wind].sort())
        const result = exhaustInPlanning({ bag, exhausted: false }, planning)
        expect(result?.returned.sort()).toEqual([Dark, Water, Wind].sort())
        expect(result?.planning.toPlace).toEqual([])
        expect(result?.planning.onFeats).toEqual([{ type: Fire, group: 1, on: at(shieldBash, 0) }])
        expect([...(result?.hero.bag.drawn ?? [])].sort()).toEqual([Dark, Dark, Fire].sort())
    })

    it('counts the runes that a best placement cannot place in the Miss track odds', () => {
        const feats = [parry]
        const start = startPlanning(bagOf(Fire, Fire, Wind, Earth, Dark, Dark, Dark), 'hero')
        const four = placeGroup(start.bag, start.planning, [Dark, Dark, Dark], feats)
        // Fire, Fire, Wind, Earth left and 2 free Miss slots: 2 misses when the draw leaves out
        // the Wind or the Earth rune, 2 of the 4 draws.
        const odds = combatOdds(four.bag.inBag, four.planning, feats)
        expect(odds.fillsMissTrack).toBeCloseTo(0.5)
        // With a feat with no slot data, only Dark runes count: no Dark rune left.
        expect(combatOdds(four.bag.inBag, four.planning, [parry, typed]).fillsMissTrack).toBe(0)
    })
})
