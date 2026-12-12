import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import type { BagState, Campaign, Combat, HeroPlanning, PlacedRune } from '../types'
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
        expect(resolutionOf(started, 'lydana')).toEqual({ zone: 'positive', heroCardMiss: false })
        expect(resolutionOf(started, 'ulf')).toEqual({ zone: 'negative', heroCardMiss: true })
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
        expect(resolutionOf(started, 'lydana')).toEqual({ zone: 'positive', heroCardMiss: false })
    })
})
