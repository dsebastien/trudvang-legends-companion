import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { charMap, DEFAULT_CHARACTERS } from '../k'
import { countOf, isBagConsistent, pickRunes } from '../domain/bag'
import { allRunes } from '../domain/bag-contents'
import {
    characterFromTemplate,
    createCampaign,
    customCharacter,
    MAX_UNDO_ENTRIES,
    newId
} from '../domain/campaign'
import { attackPrefills } from '../domain/attack-prefill'
import { featFillChance } from '../domain/combat'
import { featCardView, handFeats } from '../domain/feat-deck'
import { isDefeated } from '../domain/health'
import { emptySlots, isActive } from '../domain/rune-slots'
import { totalDrawn } from '../domain/luck'
import { changeXp, levelUp, renameFeat } from '../domain/progress'
import type { AppData, FeatCardId, FeatLevel, Progress, StatusToken } from '../types'
import { reducer } from './reducer'

const setup = () => {
    const [first] = DEFAULT_CHARACTERS
    if (!first) throw new Error('The roster is empty')
    const hero = characterFromTemplate(first)
    const other = customCharacter('Ulf')
    const campaign = createCampaign('Winter', [hero, other])
    const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    return { state, campaign, hero, other }
}

describe('reducer', () => {
    it('creates a campaign with the first character active', () => {
        const { state, hero } = setup()
        expect(state.campaigns).toHaveLength(1)
        expect(state.campaigns[0]?.activeCharacterId).toBe(hero.id)
    })

    it('switches the active character', () => {
        const { state, campaign, other } = setup()
        const next = reducer(state, {
            type: 'character/select',
            campaignId: campaign.id,
            characterId: other.id
        })
        expect(next.campaigns[0]?.activeCharacterId).toBe(other.id)
        expect(
            reducer(next, {
                type: 'character/select',
                campaignId: campaign.id,
                characterId: 'nope'
            })
        ).toBe(next)
    })

    it('gains and removes runes and keeps the live bag consistent', () => {
        const { state, campaign, other } = setup()
        const ids = { campaignId: campaign.id, characterId: other.id }
        let next = reducer(state, { type: 'character/rune', ...ids, rune: RuneType.Fire, delta: 1 })
        next = reducer(next, { type: 'character/rune', ...ids, rune: RuneType.Fire, delta: 1 })
        next = reducer(next, { type: 'character/rune', ...ids, rune: RuneType.Dark, delta: -1 })
        next = reducer(next, {
            type: 'character/rune',
            ...ids,
            rune: RuneType.Earth,
            delta: 1,
            starting: true
        })
        const ulf = next.campaigns[0]?.characters[1]
        expect(countOf(ulf?.gained ?? [], RuneType.Fire)).toBe(2)
        expect(countOf(ulf?.runes ?? [], RuneType.Fire)).toBe(0)
        expect(countOf(ulf?.runes ?? [], RuneType.Earth)).toBe(1)
        expect(countOf(ulf?.gained ?? [], RuneType.Dark)).toBe(0)
        expect(ulf?.bag.inBag).toHaveLength(3)
        expect(ulf && isBagConsistent(ulf.bag, allRunes(ulf.runes, ulf.gained))).toBe(true)
    })

    it('lets the players fill the bag and set the max health of a roster hero with no known card', () => {
        const template = DEFAULT_CHARACTERS.find((item) => item.name === CharacterName.Sigge)
        if (!template) throw new Error('Sigge is not in the roster')
        const sigge = characterFromTemplate(template)
        const campaign = createCampaign('Westmark', [sigge])
        const ids = { campaignId: campaign.id, characterId: sigge.id }
        let next = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        for (const rune of [RuneType.Dark, RuneType.Dark, RuneType.Fire])
            next = reducer(next, { type: 'character/rune', ...ids, rune, delta: 1, starting: true })
        next = reducer(next, { type: 'character/max-health', ...ids, maxHealth: 10 })
        const after = next.campaigns[0]?.characters[0]
        expect(countOf(after?.runes ?? [], RuneType.Dark)).toBe(2)
        expect(countOf(after?.runes ?? [], RuneType.Fire)).toBe(1)
        expect(after?.bag.inBag).toHaveLength(3)
        expect(after?.maxHealth).toBe(10)
        // No default bag to reset to: a reset changes nothing.
        expect(
            reducer(next, { type: 'character/reset-runes', ...ids }).campaigns[0]?.characters[0]
                ?.runes
        ).toEqual(after?.runes)
    })

    it('resets a roster character to its starting runes and keeps the gained runes', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let changed = reducer(state, {
            type: 'character/rune',
            ...ids,
            rune: RuneType.Wild,
            delta: 1
        })
        changed = reducer(changed, {
            type: 'character/rune',
            ...ids,
            rune: RuneType.Water,
            delta: 1,
            starting: true
        })
        const reset = reducer(changed, { type: 'character/reset-runes', ...ids })
        const after = reset.campaigns[0]?.characters[0]
        expect(after?.runes).toEqual(hero.runes)
        expect(countOf(after?.gained ?? [], RuneType.Wild)).toBe(1)
        expect(after && isBagConsistent(after.bag, allRunes(after.runes, after.gained))).toBe(true)
    })

    it('removes the active character and picks another', () => {
        const { state, campaign, hero, other } = setup()
        const next = reducer(state, {
            type: 'character/remove',
            campaignId: campaign.id,
            characterId: hero.id
        })
        expect(next.campaigns[0]?.characters).toHaveLength(1)
        expect(next.campaigns[0]?.activeCharacterId).toBe(other.id)
    })

    it('moves a character in the party order', () => {
        const { state, campaign, other } = setup()
        const next = reducer(state, {
            type: 'character/move',
            campaignId: campaign.id,
            characterId: other.id,
            offset: -1
        })
        expect(next.campaigns[0]?.characters[0]?.id).toBe(other.id)
    })

    it('deletes a campaign', () => {
        const { state, campaign } = setup()
        expect(
            reducer(state, { type: 'campaign/delete', campaignId: campaign.id }).campaigns
        ).toEqual([])
    })
})

describe('reducer undo, luck and journal', () => {
    it('undoes the last draw of a character, with its log and luck', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const drawn = reducer(state, {
            type: 'free/draw',
            ...ids,
            runes: pickRunes(hero.bag.inBag, 3, () => 0).picked
        })
        const after = drawn.campaigns[0]?.characters[0]
        expect(after?.bag.drawn).toHaveLength(3)
        expect(after?.log).toHaveLength(1)
        expect(after && totalDrawn(after.luck)).toBe(3)
        expect(drawn.campaigns[0]?.undo).toHaveLength(1)

        const undone = reducer(drawn, { type: 'campaign/undo', campaignId: campaign.id })
        const back = undone.campaigns[0]?.characters[0]
        expect(back?.bag).toEqual(hero.bag)
        expect(back?.log).toEqual([])
        expect(back && totalDrawn(back.luck)).toBe(0)
        expect(undone.campaigns[0]?.undo).toEqual([])
    })

    it('undoes a change of the bag contents and selects that character', () => {
        const { state, campaign, hero, other } = setup()
        const selected = reducer(state, {
            type: 'character/select',
            campaignId: campaign.id,
            characterId: other.id
        })
        const edited = reducer(selected, {
            type: 'character/rune',
            campaignId: campaign.id,
            characterId: hero.id,
            rune: RuneType.Wild,
            delta: 1
        })
        expect(countOf(edited.campaigns[0]?.characters[0]?.gained ?? [], RuneType.Wild)).toBe(1)
        const undone = reducer(edited, { type: 'campaign/undo', campaignId: campaign.id })
        expect(undone.campaigns[0]?.characters[0]?.runes).toEqual(hero.runes)
        expect(undone.campaigns[0]?.characters[0]?.gained).toEqual(hero.gained)
        expect(undone.campaigns[0]?.characters[0]?.bag).toEqual(hero.bag)
        expect(undone.campaigns[0]?.activeCharacterId).toBe(hero.id)
    })

    it('ends the adventure for every hero and undoes it in one step', () => {
        const { state, campaign, hero, other } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'character/rune', ...ids, rune: RuneType.Wild, delta: 1 })
        next = reducer(next, {
            type: 'character/rune',
            campaignId: campaign.id,
            characterId: other.id,
            rune: RuneType.Fire,
            delta: 1
        })
        const before = next.campaigns[0]
        const bag = before?.characters[0]?.bag ?? hero.bag
        next = reducer(next, {
            type: 'free/draw',
            ...ids,
            runes: pickRunes(bag.inBag, 3, () => 0).picked
        })
        const played = next.campaigns[0]
        const undoSteps = played?.undo.length ?? 0

        next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
        const [first, second] = next.campaigns[0]?.characters ?? []
        expect(first?.gained.every((rune) => rune.count === 0)).toBe(true)
        expect(second?.gained.every((rune) => rune.count === 0)).toBe(true)
        expect(first?.runes).toEqual(hero.runes)
        expect(first?.bag.drawn).toEqual([])
        expect(first?.bag.inBag).toHaveLength(hero.bag.inBag.length)
        expect(second?.bag.inBag).toEqual([])
        expect(first?.log).toEqual(played?.characters[0]?.log)

        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters).toEqual(played?.characters)
        expect(next.campaigns[0]?.undo).toHaveLength(undoSteps)
    })

    it('does nothing at the end of an adventure with no gained rune and no rune on the table', () => {
        const { state, campaign } = setup()
        expect(reducer(state, { type: 'campaign/end-adventure', campaignId: campaign.id })).toBe(
            state
        )
    })

    it('keeps the end of an adventure undoable for the heroes left in the party', () => {
        const { state, campaign, hero, other } = setup()
        let next = reducer(state, {
            type: 'character/rune',
            campaignId: campaign.id,
            characterId: hero.id,
            rune: RuneType.Wild,
            delta: 1
        })
        next = reducer(next, {
            type: 'character/rune',
            campaignId: campaign.id,
            characterId: other.id,
            rune: RuneType.Fire,
            delta: 1
        })
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
        next = reducer(next, {
            type: 'character/remove',
            campaignId: campaign.id,
            characterId: other.id
        })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(countOf(next.campaigns[0]?.characters[0]?.gained ?? [], RuneType.Wild)).toBe(1)
    })

    it('makes one undo step of a series of bag changes on one character', () => {
        const { state, campaign, hero, other } = setup()
        const change = (characterId: string) =>
            ({
                type: 'character/rune',
                campaignId: campaign.id,
                characterId,
                rune: RuneType.Fire,
                delta: 1
            }) as const
        let next = reducer(state, change(hero.id))
        next = reducer(next, change(hero.id))
        next = reducer(next, change(hero.id))
        expect(next.campaigns[0]?.undo).toHaveLength(1)
        next = reducer(next, change(other.id))
        expect(next.campaigns[0]?.undo).toHaveLength(2)
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters[0]?.runes).toEqual(hero.runes)
    })

    it('keeps no more undo steps than the limit and drops those of a removed character', () => {
        const { state, campaign, hero, other } = setup()
        let next = state
        for (let i = 0; i < MAX_UNDO_ENTRIES + 5; i++) {
            next = reducer(next, {
                type: 'character/rune',
                campaignId: campaign.id,
                characterId: i % 2 === 0 ? other.id : hero.id,
                rune: RuneType.Fire,
                delta: 1
            })
        }
        expect(next.campaigns[0]?.undo).toHaveLength(MAX_UNDO_ENTRIES)
        next = reducer(next, {
            type: 'character/remove',
            campaignId: campaign.id,
            characterId: other.id
        })
        expect(next.campaigns[0]?.undo.every((entry) => entry.characterId === hero.id)).toBe(true)
        next = reducer(next, {
            type: 'character/remove',
            campaignId: campaign.id,
            characterId: hero.id
        })
        expect(next.campaigns[0]?.undo).toEqual([])
        expect(reducer(next, { type: 'campaign/undo', campaignId: campaign.id })).toBe(next)
    })

    it('drops a whole End adventure group at the undo limit, never a part of it', () => {
        const heroes = DEFAULT_CHARACTERS.slice(0, 4).map(characterFromTemplate)
        const campaign = createCampaign('Winter', heroes)
        const play = (stepsAfter: number) => {
            let next = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
            for (const hero of heroes)
                next = reducer(next, {
                    type: 'character/rune',
                    campaignId: campaign.id,
                    characterId: hero.id,
                    rune: RuneType.Wild,
                    delta: 1
                })
            next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
            const [first] = heroes
            if (!first) throw new Error('No hero')
            // One undo step each: the hero card flips, then flips back.
            for (let i = 0; i < stepsAfter; i++)
                next = reducer(next, {
                    type: i % 2 === 0 ? 'character/exhaust' : 'character/refresh',
                    campaignId: campaign.id,
                    characterId: first.id
                })
            return next
        }
        const undoAll = (state: AppData, times: number) => {
            let next = state
            for (let i = 0; i < times; i++)
                next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
            return next
        }
        const gainedWild = (state: AppData) =>
            state.campaigns[0]?.characters.map((hero) => countOf(hero.gained, RuneType.Wild))

        // 4 steps of the group and 16 more: all fit, and one undo of the group restores 4 heroes.
        const fits = play(MAX_UNDO_ENTRIES - 4)
        expect(fits.campaigns[0]?.undo).toHaveLength(MAX_UNDO_ENTRIES)
        expect(gainedWild(undoAll(fits, MAX_UNDO_ENTRIES - 3))).toEqual([1, 1, 1, 1])

        // 17 more steps: the oldest group step falls out, so the whole group goes.
        const over = play(MAX_UNDO_ENTRIES - 3)
        const undo = over.campaigns[0]?.undo ?? []
        expect(undo.filter((entry) => entry.kind === 'end-adventure')).toEqual([])
        expect(undo).toHaveLength(MAX_UNDO_ENTRIES - 3)
        expect(gainedWild(undoAll(over, MAX_UNDO_ENTRIES))).toEqual([0, 0, 0, 0])
    })

    it('saves the journal of a campaign', () => {
        const { state, campaign } = setup()
        const journal = {
            sessions: [{ id: 's1', date: '2026-12-12', title: 'Night one', notes: '' }],
            quests: [{ id: 'q1', title: 'Find the giant', done: false }],
            keywords: ['oath']
        }
        const next = reducer(state, { type: 'campaign/journal', campaignId: campaign.id, journal })
        expect(next.campaigns[0]?.journal).toEqual(journal)
    })
})

describe('reducer free draw', () => {
    const { Dark, Earth, Fire, Water } = RuneType
    const heroOf = (state: AppData) => state.campaigns[0]?.characters[0]
    const undo = (state: AppData, campaignId: string) =>
        reducer(state, { type: 'campaign/undo', campaignId })

    it('draws any number of runes in a free draw, with its log, luck and undo step', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        // 9 runes: a free draw has no 7-rune limit.
        const runes = [Earth, Earth, Fire, Fire, Water, Water, Water, Dark, Dark]
        const next = reducer(state, { type: 'free/draw', ...ids, runes })
        expect(heroOf(next)?.bag.drawn).toEqual(runes)
        expect(heroOf(next)?.bag.inBag).toHaveLength(hero.bag.inBag.length - 9)
        expect(heroOf(next)?.log[0]?.kind).toBe('free')
        expect(heroOf(next)?.log[0]?.runes).toEqual(runes)
        const luck = heroOf(next)?.luck
        expect(luck && totalDrawn(luck)).toBe(9)
        expect(next.campaigns[0]?.undo.at(-1)?.kind).toBe('free')

        const undone = undo(next, campaign.id)
        expect(heroOf(undone)?.bag).toEqual(hero.bag)
        expect(heroOf(undone)?.log).toEqual([])
        expect(heroOf(undone)?.luck).toEqual(hero.luck)
    })

    it('puts the runes of a free draw back one by one or all at once, each undoable', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'free/draw', ...ids, runes: [Earth, Fire, Dark] })
        next = reducer(next, { type: 'free/return', ...ids, index: 1 })
        expect(heroOf(next)?.bag.drawn).toEqual([Earth, Dark])
        expect(heroOf(next)?.log[0]).toEqual(expect.objectContaining({ kind: 'return' }))
        expect(heroOf(next)?.log[0]?.runes).toEqual([Fire])
        next = reducer(next, { type: 'free/return-all', ...ids })
        expect(heroOf(next)?.bag).toEqual(expect.objectContaining({ drawn: [], mode: null }))
        expect(heroOf(next)?.bag.inBag).toHaveLength(hero.bag.inBag.length)
        expect(heroOf(next)?.log[0]?.runes).toEqual([Earth, Dark])
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual([
            'free',
            'return',
            'reset'
        ])
        // Nothing left on the table: nothing to put back.
        expect(reducer(next, { type: 'free/return-all', ...ids })).toBe(next)
        expect(reducer(next, { type: 'free/return', ...ids, index: 0 })).toBe(next)

        next = undo(next, campaign.id)
        expect(heroOf(next)?.bag.drawn).toEqual([Earth, Dark])
        next = undo(next, campaign.id)
        expect(heroOf(next)?.bag.drawn).toEqual([Earth, Fire, Dark])
    })

    it('refuses a free draw during a combat or a test, and a rune that is not in the bag', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        expect(reducer(state, { type: 'free/draw', ...ids, runes: [RuneType.Wild] })).toBe(state)
        expect(reducer(state, { type: 'free/draw', ...ids, runes: [] })).toBe(state)

        const inCombat = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        expect(reducer(inCombat, { type: 'free/draw', ...ids, runes: [Fire] })).toBe(inCombat)

        const inTest = reducer(state, {
            type: 'test/draw',
            ...ids,
            test: { type: 'Strength', difficulty: 1 },
            runes: [Earth, Earth, Fire, Fire, Water, Water, Water]
        })
        expect(heroOf(inTest)?.test).not.toBeNull()
        expect(reducer(inTest, { type: 'free/draw', ...ids, runes: [Dark] })).toBe(inTest)
        // The runes of the test stay on the table.
        expect(reducer(inTest, { type: 'free/return', ...ids, index: 0 })).toBe(inTest)
        expect(reducer(inTest, { type: 'free/return-all', ...ids })).toBe(inTest)
    })
})

describe('reducer progress', () => {
    it('keeps feat names and the class typed after the undone step', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, {
            type: 'free/draw',
            ...ids,
            runes: pickRunes(hero.bag.inBag, 3, () => 0).picked
        })
        const current = next.campaigns[0]?.characters[0]?.progress
        if (!current) throw new Error('No progress')
        next = reducer(next, {
            type: 'character/progress',
            ...ids,
            progress: { ...renameFeat(current, 'hero-0', 'Longbow'), heroClass: 'Rogue' }
        })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        const progress = next.campaigns[0]?.characters[0]?.progress
        expect(next.campaigns[0]?.characters[0]?.bag.drawn).toEqual([])
        expect(progress?.feats[0]?.customName).toBe('Longbow')
        expect(progress?.heroClass).toBe('Rogue')
    })

    it('undoes a level up but keeps the XP gained before it', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const withXp = changeXp(hero.progress, 3)
        let next = reducer(state, {
            type: 'character/progress',
            ...ids,
            progress: withXp,
            undoKind: 'xp'
        })
        next = reducer(next, {
            type: 'character/progress',
            ...ids,
            progress: levelUp(withXp, 'class-1', { id: 'l', at: 'now' }, 'Bash'),
            undoKind: 'level-up'
        })
        expect(next.campaigns[0]?.characters[0]?.progress.feats[5]?.level).toBe('II')
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters[0]?.progress.feats[5]?.level).toBe('I')
        expect(next.campaigns[0]?.characters[0]?.progress.xp).toBe(3)
    })
})

describe('reducer combat', () => {
    const { Dark, Fire, Water } = RuneType
    const combatOf = (state: AppData) => state.campaigns[0]?.combats[0] ?? null
    const heroOf = (state: AppData) => state.campaigns[0]?.characters[0]
    /** Ends the first combat of the campaign. */
    const end = (state: AppData, how: 'victory' | 'over') =>
        reducer(state, {
            type: 'combat/end',
            campaignId: state.campaigns[0]?.id ?? '',
            combatId: combatOf(state)?.id ?? '',
            end: how
        })

    it('starts a combat for a hero with every rune back in the bag', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, {
            type: 'free/draw',
            ...ids,
            runes: pickRunes(hero.bag.inBag, 3, () => 0).picked
        })
        next = reducer(next, { type: 'combat/start', combatId: newId(), ...ids })
        expect(heroOf(next)?.bag.drawn).toEqual([])
        expect(heroOf(next)?.bag.inBag).toHaveLength(15)
        expect(heroOf(next)?.log[0]?.kind).toBe('reset')
        expect(combatOf(next)?.heroes.map((planning) => planning.characterId)).toEqual([hero.id])
        expect(combatOf(next)?.heroes[0]?.missTrack).toEqual([])
    })

    it('places a combat draw and adds it to the draw log and the luck stats', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        const planning = combatOf(next)?.heroes[0]
        expect(planning?.missTrack.map((rune) => rune.type)).toEqual([Dark])
        expect(planning?.onFeats.map((rune) => rune.type)).toEqual([Fire, Water])
        expect(heroOf(next)?.bag.inBag).toHaveLength(12)
        expect(heroOf(next)?.log[0]).toMatchObject({ kind: 'draw', runes: [Dark, Fire, Water] })
        const luck = heroOf(next)?.luck
        expect(luck && totalDrawn(luck)).toBe(3)
        // 5 Dark runes of 15 in the bag before the draw of 3: 1 expected.
        expect(luck?.expected.Dark).toBeCloseTo(1, 10)
    })

    it('moves a rune to the Miss track and stops drawing', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'combat/move', ...ids, from: 'feats', index: 0 })
        expect(combatOf(next)?.heroes[0]?.missTrack.map((rune) => rune.type)).toEqual([Dark, Fire])
        next = reducer(next, { type: 'combat/stop', ...ids })
        expect(combatOf(next)?.heroes[0]?.stopped).toBe(true)
        const refused = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark] })
        expect(refused).toBe(next)
    })

    it('undoes each combat action, the combat with the hero', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const started = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        const drawn = reducer(started, {
            type: 'combat/draw',
            ...ids,
            runes: [Dark, Fire, Water]
        })
        const moved = reducer(drawn, { type: 'combat/move', ...ids, from: 'feats', index: 0 })
        const stopped = reducer(moved, { type: 'combat/stop', ...ids })
        const undo = (from: AppData) =>
            reducer(from, { type: 'campaign/undo', campaignId: campaign.id })

        expect(combatOf(undo(stopped))).toEqual(combatOf(moved))
        expect(combatOf(undo(moved))).toEqual(combatOf(drawn))
        const beforeDraw = undo(undo(moved))
        expect(combatOf(beforeDraw)).toEqual(combatOf(started))
        expect(heroOf(beforeDraw)?.bag).toEqual(heroOf(started)?.bag)
        expect(heroOf(beforeDraw)?.log).toEqual([])
        expect(combatOf(undo(beforeDraw))).toBeNull()
    })

    it('keeps the combat when an action that does not touch it is undone', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'character/rune', ...ids, rune: Fire, delta: 1 })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(combatOf(next)?.heroes[0]?.onFeats).toHaveLength(2)
    })

    it('keeps the runes of a hero in combat in line with the planning', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Fire, Fire, Water] })
        // Both Fire runes are on the table: the free draw and the bag reset must not take them.
        expect(reducer(next, { type: 'character/rune', ...ids, rune: Fire, delta: -1 })).toBe(next)
        expect(reducer(next, { type: 'character/reset-runes', ...ids })).toBe(next)
        expect(reducer(next, { type: 'free/return-all', ...ids })).toBe(next)
        // A rune still in the bag can go.
        const removed = reducer(next, { type: 'character/rune', ...ids, rune: Dark, delta: -1 })
        expect(heroOf(removed)?.bag.inBag).toHaveLength(11)
    })

    it('drops a removed hero from the combat', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'character/remove', ...ids })
        expect(combatOf(next)).toBeNull()
    })

    it('sends a rune of the last group back to the bag once the Miss track is full', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark, Dark] })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark, Fire] })
        const sent = reducer(next, { type: 'combat/send-back', ...ids, index: 0 })
        expect(combatOf(sent)?.heroes[0]?.onFeats).toEqual([])
        expect(combatOf(sent)?.heroes[0]?.leftovers).toEqual([Fire])
        expect(heroOf(sent)?.bag.inBag).toHaveLength(10)
        const undone = reducer(sent, { type: 'campaign/undo', campaignId: campaign.id })
        expect(combatOf(undone)).toEqual(combatOf(next))
        expect(heroOf(undone)?.bag).toEqual(heroOf(next)?.bag)
    })

    it('ends a combat with every rune back in the bag, as one undo step', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        const ended = end(next, 'over')
        expect(combatOf(ended)).toBeNull()
        expect(heroOf(ended)?.bag.drawn).toEqual([])
        expect(heroOf(ended)?.bag.inBag).toHaveLength(15)
        expect(heroOf(ended)?.log[0]).toMatchObject({ kind: 'reset' })
        expect(heroOf(ended)?.progress.xp).toBe(0)
        expect(ended.campaigns[0]?.undo.at(-1)?.kind).toBe('combat-end')

        const undone = reducer(ended, { type: 'campaign/undo', campaignId: campaign.id })
        expect(combatOf(undone)).toEqual(combatOf(next))
        expect(heroOf(undone)?.bag).toEqual(heroOf(next)?.bag)
        expect(end(state, 'over')).toBe(state)
    })

    it('gives 1 XP to each hero in the combat when the enemies are defeated, as one undo step', () => {
        const { state, campaign, hero, other } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const otherIds = { campaignId: campaign.id, characterId: other.id }
        let next = reducer(state, {
            type: 'character/progress',
            ...ids,
            progress: changeXp(hero.progress, 2),
            undoKind: 'xp'
        })
        next = reducer(next, {
            type: 'combat/start',
            combatId: newId(),
            ...ids,
            others: [other.id]
        })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'combat/stop', ...ids })
        next = reducer(next, { type: 'combat/stop', ...otherIds })
        const ended = end(next, 'victory')
        const [first, second] = ended.campaigns[0]?.characters ?? []
        expect(combatOf(ended)).toBeNull()
        expect(first?.progress.xp).toBe(3)
        expect(first?.progress.totalXp).toBe(3)
        expect(second?.progress.xp).toBe(1)
        expect(first?.bag.drawn).toEqual([])
        expect(first?.bag.inBag).toHaveLength(15)
        const steps = ended.campaigns[0]?.undo.slice(-2) ?? []
        expect(steps.map((entry) => entry.kind)).toEqual(['combat-victory', 'combat-victory'])
        expect(steps[0]?.group).toBeDefined()
        expect(steps[1]?.group).toBe(steps[0]?.group)

        // A manual XP change after it is its own step: it does not merge into the end of the combat.
        const more = reducer(ended, {
            type: 'character/progress',
            ...ids,
            progress: changeXp(first?.progress ?? hero.progress, 1),
            undoKind: 'xp'
        })
        expect(more.campaigns[0]?.undo).toHaveLength((ended.campaigns[0]?.undo.length ?? 0) + 1)

        // One undo restores the XP, the bags and the combat of every hero.
        const undone = reducer(ended, { type: 'campaign/undo', campaignId: campaign.id })
        expect(undone.campaigns[0]?.characters).toEqual(next.campaigns[0]?.characters)
        expect(combatOf(undone)).toEqual(combatOf(next))
        expect(undone.campaigns[0]?.undo).toEqual(next.campaigns[0]?.undo)
    })

    it('exhausts the hero card in planning: the last group returns to the bag', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Fire, Water, Dark] })
        const drawn = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark, Fire] })
        const exhausted = reducer(drawn, { type: 'combat/exhaust', ...ids })
        expect(heroOf(exhausted)?.exhausted).toBe(true)
        expect(combatOf(exhausted)?.heroes[0]?.missTrack.map((rune) => rune.type)).toEqual([Dark])
        expect(heroOf(exhausted)?.bag.inBag).toHaveLength(12)
        expect(heroOf(exhausted)?.log[0]).toMatchObject({
            kind: 'exhaust',
            runes: [Fire, Dark, Dark]
        })
        // The runes were drawn: the luck stats keep them.
        expect(heroOf(exhausted)?.luck).toEqual(heroOf(drawn)?.luck)
        // An exhausted card cannot exhaust again.
        expect(reducer(exhausted, { type: 'combat/exhaust', ...ids })).toBe(exhausted)

        const undone = reducer(exhausted, { type: 'campaign/undo', campaignId: campaign.id })
        expect(exhausted.campaigns[0]?.undo.at(-1)?.kind).toBe('exhaust-card')
        expect(heroOf(undone)?.exhausted).toBe(false)
        expect(heroOf(undone)?.bag).toEqual(heroOf(drawn)?.bag)
        expect(heroOf(undone)?.log).toEqual(heroOf(drawn)?.log)
        expect(combatOf(undone)).toEqual(combatOf(drawn))
    })

    it('keeps the exhausted card across combats until a refresh, each step undoable', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'combat/exhaust', ...ids })
        next = end(next, 'over')
        next = reducer(next, { type: 'combat/start', combatId: newId(), ...ids })
        expect(heroOf(next)?.exhausted).toBe(true)
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        expect(reducer(next, { type: 'combat/exhaust', ...ids })).toBe(next)

        const refreshed = reducer(next, { type: 'character/refresh', ...ids })
        expect(heroOf(refreshed)?.exhausted).toBe(false)
        // A refresh leaves the planning as it is.
        expect(combatOf(refreshed)).toEqual(combatOf(next))
        expect(reducer(refreshed, { type: 'character/refresh', ...ids })).toBe(refreshed)
        const undone = reducer(refreshed, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(undone)?.exhausted).toBe(true)
        expect(combatOf(undone)).toEqual(combatOf(next))
    })

    it('flips the hero card on a forced exhaust, with no rune back to the bag', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        const forced = reducer(next, { type: 'character/exhaust', ...ids })
        expect(heroOf(forced)?.exhausted).toBe(true)
        expect(heroOf(forced)?.bag).toEqual(heroOf(next)?.bag)
        expect(combatOf(forced)).toEqual(combatOf(next))
        expect(reducer(forced, { type: 'character/exhaust', ...ids })).toBe(forced)
        expect(forced.campaigns[0]?.undo.at(-1)?.kind).toBe('forced-exhaust')
        const undone = reducer(forced, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(undone)?.exhausted).toBe(false)
        // Outside a combat too.
        const outside = reducer(state, { type: 'character/exhaust', ...ids })
        expect(heroOf(outside)?.exhausted).toBe(true)
    })

    it('does not end the adventure during a combat', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Fire, Water] })
        expect(reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })).toBe(
            next
        )
    })
})

describe('reducer tests', () => {
    const { Dark, Earth, Fire, Water, Wind } = RuneType
    const heroOf = (state: AppData) => state.campaigns[0]?.characters[0]
    const undo = (state: AppData, campaignId: string) =>
        reducer(state, { type: 'campaign/undo', campaignId })
    // Lydana: 5 Dark, 3 Water, 2 Earth, 3 Wind, 2 Fire. 15 runes.
    const first = [Fire, Fire, Wind, Dark, Dark, Water, Earth]
    const second = [Dark, Dark, Dark, Wind, Wind, Water, Water]
    const strength = { type: 'Strength', difficulty: 2 } as const

    it('draws 7 runes for a test, with the draw log and the luck stats, and undoes it', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const drawn = reducer(state, { type: 'test/draw', ...ids, test: strength, runes: first })
        expect(heroOf(drawn)?.test).toEqual(strength)
        expect(heroOf(drawn)?.bag.drawn).toEqual(first)
        expect(heroOf(drawn)?.bag.inBag).toHaveLength(8)
        expect(heroOf(drawn)?.log[0]).toMatchObject({ kind: 'test', runes: first })
        const luck = heroOf(drawn)?.luck
        expect(luck && totalDrawn(luck)).toBe(7)
        // 2 Fire runes of 15 before the draw of 7: 14 / 15 expected.
        expect(luck?.expected.Fire).toBeCloseTo(14 / 15, 10)
        expect(drawn.campaigns[0]?.undo.at(-1)?.kind).toBe('test-draw')

        const undone = undo(drawn, campaign.id)
        expect(heroOf(undone)?.test).toBeNull()
        expect(heroOf(undone)?.bag).toEqual(hero.bag)
        expect(heroOf(undone)?.log).toEqual([])
        expect(heroOf(undone)?.luck).toEqual(hero.luck)
    })

    it('puts the runes of a free draw back in the bag before a test', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, {
            type: 'free/draw',
            ...ids,
            runes: pickRunes(hero.bag.inBag, 3, () => 0).picked
        })
        next = reducer(next, { type: 'test/draw', ...ids, test: strength, runes: first })
        expect(heroOf(next)?.bag.drawn).toEqual(first)
        expect(heroOf(next)?.log.map((entry) => entry.kind)).toEqual(['test', 'reset', 'free'])
        // The free draw waits for the end of the test.
        expect(reducer(next, { type: 'free/draw', ...ids, runes: [RuneType.Dark] })).toBe(next)
    })

    it('refuses a test during a combat, a second draw, and a difficulty out of 1 to 7', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const inCombat = reducer(state, { type: 'combat/start', combatId: newId(), ...ids })
        expect(reducer(inCombat, { type: 'test/draw', ...ids, test: strength, runes: first })).toBe(
            inCombat
        )
        for (const difficulty of [0, 8, 1.5])
            expect(
                reducer(state, {
                    type: 'test/draw',
                    ...ids,
                    test: { type: 'Strength', difficulty },
                    runes: first
                })
            ).toBe(state)
        const drawn = reducer(state, { type: 'test/draw', ...ids, test: strength, runes: first })
        expect(reducer(drawn, { type: 'test/draw', ...ids, test: strength, runes: second })).toBe(
            drawn
        )
        // No combat starts during a test.
        expect(reducer(drawn, { type: 'combat/start', combatId: newId(), ...ids })).toBe(drawn)
    })

    it('exhausts the hero card and draws again once, then undoes it', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const drawn = reducer(state, { type: 'test/draw', ...ids, test: strength, runes: first })
        const again = reducer(drawn, { type: 'test/redraw', ...ids, runes: second })
        expect(heroOf(again)?.exhausted).toBe(true)
        expect(heroOf(again)?.bag.drawn).toEqual(second)
        expect(heroOf(again)?.bag.inBag).toHaveLength(8)
        expect(heroOf(again)?.test).toEqual(strength)
        expect(heroOf(again)?.log.map((entry) => entry.kind)).toEqual(['test', 'exhaust', 'test'])
        expect(heroOf(again)?.log[1]?.runes).toEqual(first)
        const luck = heroOf(again)?.luck
        expect(luck && totalDrawn(luck)).toBe(14)
        expect(luck?.expected.Fire).toBeCloseTo(28 / 15, 10)
        expect(again.campaigns[0]?.undo.at(-1)?.kind).toBe('test-redraw')
        // Once: the card is exhausted now.
        expect(reducer(again, { type: 'test/redraw', ...ids, runes: first })).toBe(again)

        const undone = undo(again, campaign.id)
        expect(heroOf(undone)).toEqual(heroOf(drawn))
        // No redraw without a test.
        expect(reducer(state, { type: 'test/redraw', ...ids, runes: second })).toBe(state)
    })

    it('ends a test with every rune back in the bag, and undoes it', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const drawn = reducer(state, { type: 'test/draw', ...ids, test: strength, runes: first })
        const ended = reducer(drawn, { type: 'test/end', ...ids })
        expect(heroOf(ended)?.test).toBeNull()
        expect(heroOf(ended)?.bag.drawn).toEqual([])
        expect(heroOf(ended)?.bag.inBag).toHaveLength(15)
        expect(heroOf(ended)?.log[0]).toMatchObject({ kind: 'reset', runes: first })
        expect(ended.campaigns[0]?.undo.at(-1)?.kind).toBe('test-end')
        expect(reducer(ended, { type: 'test/end', ...ids })).toBe(ended)

        const undone = undo(ended, campaign.id)
        expect(heroOf(undone)).toEqual(heroOf(drawn))
    })

    it('keeps the runes of a test on the table: only a rune in the bag can be removed', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        // Both Fire runes of Lydana are on the table; 3 of her 5 Dark runes are still in the bag.
        const drawn = reducer(state, { type: 'test/draw', ...ids, test: strength, runes: first })
        expect(reducer(drawn, { type: 'character/rune', ...ids, rune: Fire, delta: -1 })).toBe(
            drawn
        )
        const removed = reducer(drawn, { type: 'character/rune', ...ids, rune: Dark, delta: -1 })
        expect(heroOf(removed)?.bag.inBag).toHaveLength(7)
        expect(heroOf(removed)?.bag.drawn).toEqual(first)
    })

    it('ends the test when the bag is reset or the adventure ends', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const drawn = reducer(state, { type: 'test/draw', ...ids, test: strength, runes: first })
        const reset = reducer(drawn, { type: 'character/reset-runes', ...ids })
        expect(heroOf(reset)?.test).toBeNull()
        expect(heroOf(reset)?.bag.drawn).toEqual([])
        expect(heroOf(undo(reset, campaign.id))?.test).toEqual(strength)
        const ended = reducer(drawn, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(ended)?.test).toBeNull()
        expect(heroOf(undo(ended, campaign.id))?.test).toEqual(strength)
    })
})

describe('reducer party combat', () => {
    const { Dark, Fire, Water } = RuneType
    const combatsOf = (state: AppData) => state.campaigns[0]?.combats ?? []
    const characterOf = (state: AppData, id: string) =>
        state.campaigns[0]?.characters.find((character) => character.id === id)
    const undo = (state: AppData) =>
        reducer(state, { type: 'campaign/undo', campaignId: state.campaigns[0]?.id ?? '' })
    /** "Start resolution" for the combat at this place of the list. */
    const resolve = (state: AppData, index = 0) =>
        reducer(state, {
            type: 'combat/resolve',
            campaignId: state.campaigns[0]?.id ?? '',
            combatId: combatsOf(state)[index]?.id ?? ''
        })
    /** Three heroes of the roster, each with a full bag. */
    const party = () => {
        const heroes = DEFAULT_CHARACTERS.slice(0, 3).map(characterFromTemplate)
        const campaign = createCampaign('Winter', heroes)
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        const [a, b, c] = heroes.map((character) => ({
            campaignId: campaign.id,
            characterId: character.id
        }))
        if (!a || !b || !c) throw new Error('The roster has fewer than 3 heroes')
        return { state, campaign, a, b, c }
    }

    it('starts one combat for several heroes of a region, as one undo step', () => {
        const { state, a, b } = party()
        const started = reducer(state, {
            type: 'combat/start',
            combatId: newId(),
            ...a,
            others: [b.characterId]
        })
        expect(combatsOf(started)).toHaveLength(1)
        expect(combatsOf(started)[0]?.heroes.map((planning) => planning.characterId)).toEqual([
            a.characterId,
            b.characterId
        ])
        const steps = started.campaigns[0]?.undo ?? []
        expect(steps.map((entry) => entry.kind)).toEqual(['combat-start', 'combat-start'])
        expect(steps[1]?.group).toBe(steps[0]?.group)
        expect(steps[0]?.group).toBeDefined()
        // A hero is in one combat at most: no second start, no join.
        expect(reducer(started, { type: 'combat/start', combatId: newId(), ...b })).toBe(started)
        expect(
            reducer(started, {
                type: 'combat/start',
                combatId: newId(),
                ...a,
                others: [b.characterId]
            })
        ).toBe(started)
        expect(combatsOf(undo(started))).toEqual([])
    })

    it('keeps the planning of each hero on its own', () => {
        const { state, a, b } = party()
        let next = reducer(state, {
            type: 'combat/start',
            combatId: newId(),
            ...a,
            others: [b.characterId]
        })
        next = reducer(next, { type: 'combat/draw', ...a, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'combat/draw', ...b, runes: [Dark, Dark, Dark] })
        next = reducer(next, { type: 'combat/stop', ...a })
        const [first, second] = combatsOf(next)[0]?.heroes ?? []
        expect(first?.missTrack).toHaveLength(1)
        expect(first?.stopped).toBe(true)
        expect(second?.missTrack).toHaveLength(3)
        expect(second?.stopped).toBe(false)
        expect(characterOf(next, a.characterId)?.bag.drawn).toHaveLength(3)
        expect(characterOf(next, b.characterId)?.bag.drawn).toHaveLength(3)
    })

    it('starts resolution on demand once every hero of the combat is done, then locks it', () => {
        const { state, a, b } = party()
        let next = reducer(state, {
            type: 'combat/start',
            combatId: newId(),
            ...a,
            others: [b.characterId]
        })
        next = reducer(next, { type: 'combat/draw', ...a, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'combat/draw', ...b, runes: [Dark, Dark, Dark] })
        next = reducer(next, { type: 'combat/stop', ...a })
        // B still plans: no resolution yet.
        expect(resolve(next)).toBe(next)

        // B fills the Miss track: every hero is done, but resolution waits for the tap.
        const done = reducer(next, { type: 'combat/draw', ...b, runes: [Dark, Dark, Fire] })
        expect(combatsOf(done)[0]?.resolution).toBeUndefined()
        // Until then, the hero with the full track may still exhaust and plan again.
        const rescued = reducer(done, { type: 'combat/exhaust', ...b })
        expect(rescued.campaigns[0]?.combats[0]?.heroes[1]?.missTrack).toHaveLength(3)

        const resolved = resolve(done)
        // With no status token, the permanent statuses trigger: Gain 1 Chronicle point for A,
        // Lose 2 health for B (R p.20).
        expect(combatsOf(resolved)[0]?.resolution).toEqual([
            {
                characterId: a.characterId,
                zone: 'positive',
                heroCardMiss: false,
                statuses: { health: 0, chronicle: 1, attack: 0, defense: 0 },
                moved: { health: 0, chronicle: 1 }
            },
            {
                characterId: b.characterId,
                zone: 'negative',
                heroCardMiss: false,
                statuses: { health: -2, chronicle: 0, attack: 0, defense: 0 },
                moved: { health: -2, chronicle: 0 }
            }
        ])
        const steps = resolved.campaigns[0]?.undo.slice(-2) ?? []
        expect(steps.map((entry) => entry.kind)).toEqual(['combat-resolve', 'combat-resolve'])
        expect(steps[1]?.group).toBe(steps[0]?.group)
        expect(resolve(resolved)).toBe(resolved)
        // Exhaust hero card is a planning action: refused once resolution has started.
        expect(reducer(resolved, { type: 'combat/exhaust', ...b })).toBe(resolved)
        // A forced exhaust or a refresh flips the card but leaves the effect as it was.
        const forced = reducer(resolved, { type: 'character/exhaust', ...a })
        expect(characterOf(forced, a.characterId)?.exhausted).toBe(true)
        expect(combatsOf(forced)).toEqual(combatsOf(resolved))
        // One undo takes the start of resolution back.
        expect(combatsOf(undo(resolved))).toEqual(combatsOf(done))
    })

    it('runs two combats at once and ends each on its own', () => {
        const { state, a, b, c } = party()
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...a })
        next = reducer(next, {
            type: 'combat/start',
            combatId: newId(),
            ...b,
            others: [c.characterId]
        })
        next = reducer(next, { type: 'combat/draw', ...a, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'combat/draw', ...b, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'combat/draw', ...c, runes: [Dark, Fire, Water] })
        const [alone, together] = combatsOf(next)
        expect(alone?.heroes.map((planning) => planning.characterId)).toEqual([a.characterId])
        expect(together?.heroes.map((planning) => planning.characterId)).toEqual([
            b.characterId,
            c.characterId
        ])
        // Resolution in one combat leaves the other one in planning.
        next = resolve(reducer(next, { type: 'combat/stop', ...a }))
        expect(combatsOf(next)[0]?.resolution).toBeDefined()
        expect(combatsOf(next)[1]?.resolution).toBeUndefined()
        expect(resolve(next, 1)).toBe(next)

        // Combat over for A: B and C keep planning.
        const over = reducer(next, {
            type: 'combat/end',
            campaignId: a.campaignId,
            combatId: alone?.id ?? '',
            end: 'over'
        })
        expect(combatsOf(over)).toEqual([together])
        expect(characterOf(over, a.characterId)?.bag.drawn).toEqual([])
        expect(characterOf(over, b.characterId)?.bag.drawn).toHaveLength(3)

        // Enemies defeated for B and C: 1 XP each, nothing for A.
        const won = reducer(over, {
            type: 'combat/end',
            campaignId: a.campaignId,
            combatId: together?.id ?? '',
            end: 'victory'
        })
        expect(combatsOf(won)).toEqual([])
        expect(characterOf(won, a.characterId)?.progress.xp).toBe(0)
        expect(characterOf(won, b.characterId)?.progress.xp).toBe(1)
        expect(characterOf(won, c.characterId)?.progress.xp).toBe(1)
        expect(characterOf(won, c.characterId)?.bag.drawn).toEqual([])
        // The other ends refuse an unknown combat.
        expect(
            reducer(won, {
                type: 'combat/end',
                campaignId: a.campaignId,
                combatId: together?.id ?? '',
                end: 'victory'
            })
        ).toBe(won)

        // One undo brings back the combat of B and C, with their XP and runes.
        const back = undo(won)
        expect(combatsOf(back)).toEqual([together])
        expect(characterOf(back, b.characterId)).toEqual(characterOf(over, b.characterId))
        expect(characterOf(back, c.characterId)).toEqual(characterOf(over, c.characterId))
        // The next undo brings back the combat of A, the other one stays.
        const both = undo(back)
        expect(combatsOf(both)).toEqual(combatsOf(next))
        expect(characterOf(both, a.characterId)?.bag.drawn).toHaveLength(3)
        expect(reducer(both, { type: 'campaign/end-adventure', campaignId: a.campaignId })).toBe(
            both
        )
    })

    it('gives each combat the lowest free number, kept while it runs', () => {
        const { state, a, b, c } = party()
        let next = reducer(state, { type: 'combat/start', combatId: 'first', ...a })
        next = reducer(next, { type: 'combat/start', combatId: 'second', ...b })
        expect(combatsOf(next).map((combat) => [combat.id, combat.number])).toEqual([
            ['first', 1],
            ['second', 2]
        ])
        // A combat id already in use starts nothing.
        expect(reducer(next, { type: 'combat/start', combatId: 'second', ...c })).toBe(next)
        next = reducer(next, {
            type: 'combat/end',
            campaignId: a.campaignId,
            combatId: 'first',
            end: 'over'
        })
        expect(combatsOf(next).map((combat) => combat.number)).toEqual([2])
        next = reducer(next, { type: 'combat/start', combatId: 'third', ...c })
        expect(combatsOf(next).map((combat) => combat.number)).toEqual([2, 1])
    })

    it('blocks a test for the heroes in a combat only, and a combat for a hero in a test', () => {
        const { state, a, b, c } = party()
        const test = { type: 'Strength', difficulty: 2 } as const
        const seven = [Dark, Dark, Dark, Fire, Fire, Water, Water]
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...a })
        expect(reducer(next, { type: 'test/draw', ...a, test, runes: seven })).toBe(next)
        next = reducer(next, { type: 'test/draw', ...b, test, runes: seven })
        expect(characterOf(next, b.characterId)?.test).toEqual(test)
        // B is in a test: a combat of B and C starts for C only.
        next = reducer(next, {
            type: 'combat/start',
            combatId: newId(),
            ...c,
            others: [b.characterId]
        })
        expect(combatsOf(next)[1]?.heroes.map((planning) => planning.characterId)).toEqual([
            c.characterId
        ])
    })

    it('lets resolution start when the last hero still planning leaves the party', () => {
        const { state, a, b } = party()
        let next = reducer(state, {
            type: 'combat/start',
            combatId: newId(),
            ...a,
            others: [b.characterId]
        })
        next = reducer(next, { type: 'combat/draw', ...a, runes: [Dark, Fire, Water] })
        next = reducer(next, { type: 'combat/stop', ...a })
        next = reducer(next, { type: 'character/remove', ...b })
        expect(combatsOf(next)[0]?.heroes).toHaveLength(1)
        expect(combatsOf(next)[0]?.resolution).toBeUndefined()
        expect(combatsOf(resolve(next))[0]?.resolution).toMatchObject([
            { characterId: a.characterId, zone: 'positive', heroCardMiss: false }
        ])
    })
})

describe('reducer feat cards', () => {
    const FOUR: FeatCardId[] = ['hero-0', 'hero-1', 'class-0', 'class-1']
    const REST: FeatCardId[] = ['hero-2', 'hero-3', 'class-2', 'class-3']
    const EIGHT: FeatCardId[] = [
        'hero-0',
        'hero-1',
        'hero-2',
        'hero-3',
        ...FOUR.slice(2),
        ...REST.slice(2)
    ]

    /** Two heroes of the roster, each with a full feat deck. */
    const party = () => {
        const heroes = DEFAULT_CHARACTERS.slice(0, 2).map(characterFromTemplate)
        const campaign = createCampaign('Winter', heroes)
        const state = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        const [a, b] = heroes.map((character) => ({
            campaignId: campaign.id,
            characterId: character.id
        }))
        if (!a || !b) throw new Error('The roster has fewer than 2 heroes')
        return { state, campaign, a, b }
    }
    const heroOf = (state: AppData, id: string) =>
        state.campaigns[0]?.characters.find((character) => character.id === id)
    const planningOf = (state: AppData, id: string) =>
        state.campaigns[0]?.combats
            .flatMap((combat) => combat.heroes)
            .find((planning) => planning.characterId === id)
    const undo = (state: AppData) =>
        reducer(state, { type: 'campaign/undo', campaignId: state.campaigns[0]?.id ?? '' })
    const end = (state: AppData, how: 'victory' | 'over' = 'over') =>
        reducer(state, {
            type: 'combat/end',
            campaignId: state.campaigns[0]?.id ?? '',
            combatId: state.campaigns[0]?.combats[0]?.id ?? '',
            end: how
        })
    const startDraw = (
        state: AppData,
        ids: { campaignId: string; characterId: string },
        cards: FeatCardId[]
    ) =>
        reducer(state, {
            type: 'combat/start',
            combatId: newId(),
            ...ids,
            featModes: { [ids.characterId]: 'draw' },
            drawnFeats: { [ids.characterId]: cards }
        })

    it('starts every hero with a full feat deck, in pick mode', () => {
        const { state, a } = party()
        expect(heroOf(state, a.characterId)?.featDeck).toEqual({ deck: EIGHT, discard: [] })
        expect(heroOf(state, a.characterId)?.featMode).toBe('pick')
    })

    it('draws the feat cards in draw mode at the start of a combat, in its undo step', () => {
        const { state, a, b } = party()
        const started = reducer(state, {
            type: 'combat/start',
            combatId: newId(),
            ...a,
            others: [b.characterId],
            featModes: { [a.characterId]: 'draw', [b.characterId]: 'pick' },
            drawnFeats: { [a.characterId]: FOUR }
        })
        expect(heroOf(started, a.characterId)?.featDeck).toEqual({ deck: REST, discard: [] })
        expect(heroOf(started, a.characterId)?.featMode).toBe('draw')
        expect(planningOf(started, a.characterId)).toMatchObject({
            featMode: 'draw',
            featCards: FOUR,
            extraFeats: 0
        })
        // Pick mode does not touch the deck: the players tap their cards later.
        expect(planningOf(started, b.characterId)).toMatchObject({
            featMode: 'pick',
            featCards: []
        })
        expect(heroOf(started, b.characterId)?.featDeck).toEqual(
            heroOf(state, b.characterId)?.featDeck
        )
        // One undo takes the draw back with the start.
        const back = undo(started)
        expect(back.campaigns[0]?.combats).toEqual([])
        expect(heroOf(back, a.characterId)?.featDeck).toEqual(
            heroOf(state, a.characterId)?.featDeck
        )
        expect(heroOf(back, a.characterId)?.featMode).toBe('pick')
        // Cards the deck cannot give: no start.
        expect(startDraw(started, b, ['hero-0', 'hero-0'])).toBe(started)
        expect(startDraw(state, a, ['hero-0', 'nope' as FeatCardId])).toBe(state)
    })

    it('keeps the last feat mode of each hero for the next combat', () => {
        const { state, a } = party()
        let next = end(startDraw(state, a, FOUR))
        expect(heroOf(next, a.characterId)?.featMode).toBe('draw')
        next = reducer(next, {
            type: 'combat/start',
            combatId: newId(),
            ...a,
            drawnFeats: { [a.characterId]: REST }
        })
        expect(planningOf(next, a.characterId)).toMatchObject({ featMode: 'draw', featCards: REST })
    })

    it('discards the drawn cards at both ends of a combat, and draws again from the discard pile', () => {
        const { state, a } = party()
        let next = end(startDraw(state, a, FOUR), 'over')
        expect(heroOf(next, a.characterId)?.featDeck).toEqual({ deck: REST, discard: FOUR })
        next = end(startDraw(next, a, REST), 'victory')
        expect(heroOf(next, a.characterId)?.featDeck).toEqual({
            deck: [],
            discard: [...FOUR, ...REST]
        })
        // An empty deck: the discard pile becomes the deck (R p.25).
        const drawn: FeatCardId[] = ['hero-3', 'class-0', 'hero-0', 'class-3']
        next = startDraw(next, a, drawn)
        expect(heroOf(next, a.characterId)?.featDeck).toEqual({
            deck: ['hero-1', 'class-1', 'hero-2', 'class-2'],
            discard: []
        })
        // One undo takes the end back, with the cards in hand.
        const ended = end(next)
        expect(heroOf(ended, a.characterId)?.featDeck.discard).toEqual(drawn)
        expect(heroOf(undo(ended), a.characterId)?.featDeck).toEqual(
            heroOf(next, a.characterId)?.featDeck
        )
        expect(planningOf(undo(ended), a.characterId)?.featCards).toEqual(drawn)
    })

    it('picks and unpicks cards in pick mode, and leaves the deck alone', () => {
        const { state, a } = party()
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...a })
        next = reducer(next, { type: 'combat/pick-feat', ...a, card: 'hero-0' })
        next = reducer(next, { type: 'combat/pick-feat', ...a, card: 'class-2' })
        expect(planningOf(next, a.characterId)?.featCards).toEqual(['hero-0', 'class-2'])
        expect(next.campaigns[0]?.undo.at(-1)?.kind).toBe('feat-pick')
        next = reducer(next, { type: 'combat/pick-feat', ...a, card: 'hero-0' })
        expect(planningOf(next, a.characterId)?.featCards).toEqual(['class-2'])
        expect(heroOf(next, a.characterId)?.featDeck).toEqual(
            heroOf(state, a.characterId)?.featDeck
        )
        // Picked cards just clear at the end of the combat.
        expect(heroOf(end(next), a.characterId)?.featDeck).toEqual(
            heroOf(state, a.characterId)?.featDeck
        )
        // No pick in draw mode.
        const drawn = startDraw(state, a, FOUR)
        expect(reducer(drawn, { type: 'combat/pick-feat', ...a, card: 'hero-2' })).toBe(drawn)
    })

    it('keeps the taps of one hero in a row as one undo step, so they never push out the start', () => {
        const { state, a, b } = party()
        const started = reducer(state, {
            type: 'combat/start',
            combatId: newId(),
            ...a,
            others: [b.characterId]
        })
        let next = started
        for (const card of FOUR) next = reducer(next, { type: 'combat/pick-feat', ...a, card })
        for (const card of FOUR) next = reducer(next, { type: 'combat/pick-feat', ...a, card })
        for (const card of FOUR) next = reducer(next, { type: 'combat/pick-feat', ...a, card })
        const steps = next.campaigns[0]?.undo ?? []
        expect(steps.map((entry) => entry.kind)).toEqual([
            'combat-start',
            'combat-start',
            'feat-pick'
        ])
        expect(planningOf(next, a.characterId)?.featCards).toEqual(FOUR)
        // One undo takes every tap back.
        expect(planningOf(undo(next), a.characterId)?.featCards).toEqual([])
        // A tap of another hero is a new step; a tap after another action too.
        next = reducer(next, { type: 'combat/pick-feat', ...b, card: 'hero-0' })
        next = reducer(next, { type: 'combat/draw', ...b, runes: [RuneType.Dark] })
        next = reducer(next, { type: 'combat/pick-feat', ...b, card: 'hero-1' })
        expect(next.campaigns[0]?.undo.slice(3).map((entry) => entry.kind)).toEqual([
            'feat-pick',
            'combat-draw',
            'feat-pick'
        ])
    })

    it('draws 1 more feat: from the deck in draw mode, 1 more tap in pick mode', () => {
        const { state, a, b } = party()
        let drawn = startDraw(state, a, FOUR)
        drawn = reducer(drawn, { type: 'combat/more-feat', ...a, card: 'class-3' })
        expect(planningOf(drawn, a.characterId)).toMatchObject({
            featCards: [...FOUR, 'class-3'],
            extraFeats: 1
        })
        expect(heroOf(drawn, a.characterId)?.featDeck.deck).toEqual(['hero-2', 'hero-3', 'class-2'])
        expect(drawn.campaigns[0]?.undo.at(-1)?.kind).toBe('feat-more')
        // A card in hand, or no card, is no draw.
        expect(reducer(drawn, { type: 'combat/more-feat', ...a, card: 'hero-0' })).toBe(drawn)
        expect(reducer(drawn, { type: 'combat/more-feat', ...a })).toBe(drawn)
        expect(planningOf(undo(drawn), a.characterId)?.featCards).toEqual(FOUR)

        let picked = reducer(state, { type: 'combat/start', combatId: newId(), ...b })
        for (const card of FOUR) picked = reducer(picked, { type: 'combat/pick-feat', ...b, card })
        const full = reducer(picked, { type: 'combat/pick-feat', ...b, card: 'hero-2' })
        expect(full).toBe(picked)
        picked = reducer(picked, { type: 'combat/more-feat', ...b })
        picked = reducer(picked, { type: 'combat/pick-feat', ...b, card: 'hero-2' })
        expect(planningOf(picked, b.characterId)?.featCards).toHaveLength(5)
    })

    it('stops extra feats in pick mode once every card of the hero can be picked', () => {
        const { state, a } = party()
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...a })
        for (let extra = 0; extra < 4; extra++)
            next = reducer(next, { type: 'combat/more-feat', ...a })
        // 4 + 4: the 8 cards of the hero.
        expect(planningOf(next, a.characterId)?.extraFeats).toBe(4)
        expect(reducer(next, { type: 'combat/more-feat', ...a })).toBe(next)
    })

    it('locks picks and extra feats once resolution has started', () => {
        const { state, a } = party()
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...a })
        next = reducer(next, { type: 'combat/stop', ...a })
        next = reducer(next, {
            type: 'combat/resolve',
            campaignId: a.campaignId,
            combatId: next.campaigns[0]?.combats[0]?.id ?? ''
        })
        expect(reducer(next, { type: 'combat/pick-feat', ...a, card: 'hero-0' })).toBe(next)
        expect(reducer(next, { type: 'combat/more-feat', ...a })).toBe(next)
    })

    it('resets the feat deck of a hero out of a combat, as one undo step', () => {
        const { state, a } = party()
        const used = end(startDraw(state, a, FOUR))
        const reset = reducer(used, { type: 'character/reset-feat-deck', ...a })
        expect(heroOf(reset, a.characterId)?.featDeck).toEqual({ deck: EIGHT, discard: [] })
        expect(reset.campaigns[0]?.undo.at(-1)?.kind).toBe('feat-deck-reset')
        expect(heroOf(undo(reset), a.characterId)?.featDeck).toEqual(
            heroOf(used, a.characterId)?.featDeck
        )
        // A full deck, or a hero in a combat: nothing to do.
        expect(reducer(reset, { type: 'character/reset-feat-deck', ...a })).toBe(reset)
        const fighting = startDraw(state, a, FOUR)
        expect(reducer(fighting, { type: 'character/reset-feat-deck', ...a })).toBe(fighting)
    })

    it('resets every feat deck at the end of the adventure, in its undo step (R p.10)', () => {
        const { state, a, b } = party()
        const used = end(startDraw(state, a, FOUR))
        const over = reducer(used, { type: 'campaign/end-adventure', campaignId: a.campaignId })
        expect(heroOf(over, a.characterId)?.featDeck.discard).toEqual([])
        expect(heroOf(over, a.characterId)?.featDeck.deck).toHaveLength(8)
        // Only the heroes it changed are in the undo step.
        expect(over.campaigns[0]?.undo.at(-1)?.characterId).toBe(a.characterId)
        expect(heroOf(over, b.characterId)).toBe(heroOf(used, b.characterId))
        expect(heroOf(undo(over), a.characterId)?.featDeck).toEqual(
            heroOf(used, a.characterId)?.featDeck
        )
    })

    it('adds the Ultimate feat to the deck pile when the hero takes it, and undo takes it out', () => {
        const { state, a } = party()
        const progress = heroOf(state, a.characterId)?.progress
        if (!progress) throw new Error('No hero')
        const taken = reducer(state, {
            type: 'character/progress',
            ...a,
            progress: { ...progress, ultimate: 'Rain of Arrows' },
            undoKind: 'ultimate'
        })
        expect(heroOf(taken, a.characterId)?.featDeck.deck).toContain('ultimate')
        expect(heroOf(undo(taken), a.characterId)?.featDeck.deck).not.toContain('ultimate')
        // In a combat, the cards in hand stay out of the deck.
        let fighting = startDraw(state, a, FOUR)
        fighting = reducer(fighting, {
            type: 'character/progress',
            ...a,
            progress: { ...progress, ultimate: 'Rain of Arrows' },
            undoKind: 'ultimate'
        })
        expect(heroOf(fighting, a.characterId)?.featDeck).toEqual({
            deck: [...REST, 'ultimate'],
            discard: []
        })
    })

    describe('discard from the hand (WM p.5)', () => {
        const { Earth, Fire, Water, Wind } = RuneType
        // Maelling: Mighty Shot (Earth, Earth or Wind), Focus (Water, Earth), Quick Shot (Earth,
        // Fire), Dodge.
        const HAND: FeatCardId[] = ['hero-0', 'hero-3', 'class-0', 'class-2']
        const tap = (
            state: AppData,
            ids: { campaignId: string; characterId: string },
            card: FeatCardId,
            slot: number
        ) =>
            reducer(state, {
                type: 'combat/place',
                ...ids,
                source: { from: 'toPlace', index: 0 },
                to: { card, slot }
            })
        const discard = (
            state: AppData,
            ids: { campaignId: string; characterId: string },
            card: FeatCardId
        ) => reducer(state, { type: 'combat/discard-feat', ...ids, card })
        /** Mighty Shot and Quick Shot active, 1 rune on Focus, Dodge with no rune. */
        const table = (mode: 'draw' | 'pick') => {
            const { state, b } = party()
            let next = state
            for (const rune of [Earth, Earth, Wind, Water, Fire])
                next = reducer(next, { type: 'character/rune', ...b, rune, delta: 1 })
            next =
                mode === 'draw'
                    ? startDraw(next, b, HAND)
                    : reducer(next, { type: 'combat/start', combatId: newId(), ...b })
            if (mode === 'pick')
                for (const card of HAND)
                    next = reducer(next, { type: 'combat/pick-feat', ...b, card })
            next = reducer(next, { type: 'combat/draw', ...b, runes: [Earth, Wind, Water] })
            next = tap(next, b, 'hero-0', 0)
            next = tap(next, b, 'hero-0', 1)
            next = tap(next, b, 'hero-3', 0)
            next = reducer(next, { type: 'combat/draw', ...b, runes: [Earth, Fire] })
            next = tap(next, b, 'class-0', 0)
            next = tap(next, b, 'class-0', 1)
            return { state: next, b }
        }
        const resolve = (state: AppData, ids: { campaignId: string; characterId: string }) =>
            reducer(reducer(state, { type: 'combat/stop', ...ids }), {
                type: 'combat/resolve',
                campaignId: ids.campaignId,
                combatId: state.campaigns[0]?.combats[0]?.id ?? ''
            })
        const handOf = (state: AppData, id: string) => {
            const hero = heroOf(state, id)
            const planning = planningOf(state, id)
            if (!hero || !planning) throw new Error('No hero in combat')
            return {
                hero,
                planning,
                feats: handFeats(planning, hero.progress, hero.template),
                views: planning.featCards.map((card) =>
                    featCardView(card, hero.progress, hero.template)
                )
            }
        }

        it('sets up Mighty Shot and Quick Shot active and 1 rune on Focus', () => {
            const { state, b } = table('draw')
            const { planning, feats } = handOf(state, b.characterId)
            expect(planning.toPlace).toEqual([])
            expect(feats.filter((feat) => isActive(planning, feat)).map((feat) => feat.id)).toEqual(
                ['hero-0', 'class-0']
            )
        })

        it('discards a drawn card and an active card in draw mode, each as one undo step', () => {
            const { state, b } = table('draw')
            const before = handOf(state, b.characterId)
            const focus = before.feats.find((feat) => feat.id === 'hero-3')
            if (!focus) throw new Error('No Focus')
            const odds = featFillChance(before.hero.bag.inBag, before.planning, focus)
            const prefill = attackPrefills(before.planning, before.views, undefined).cards
            expect(prefill.map((card) => card.id)).toEqual(['class-0'])

            // A drawn card with no rune: to the discard pile of the deck.
            const drawn = discard(state, b, 'class-2')
            expect(heroOf(drawn, b.characterId)?.featDeck.discard).toEqual(['class-2'])
            expect(planningOf(drawn, b.characterId)?.featCards).toEqual([
                'hero-0',
                'hero-3',
                'class-0'
            ])
            expect(drawn.campaigns[0]?.undo.at(-1)?.kind).toBe('feat-discard')

            // An active card: its runes stay out of the bag, and nothing counts it any more.
            const active = discard(drawn, b, 'class-0')
            const after = handOf(active, b.characterId)
            expect(after.hero.featDeck.discard).toEqual(['class-2', 'class-0'])
            expect(after.planning.discarded).toEqual([
                { card: 'class-2', runes: [], level: 'I' },
                { card: 'class-0', runes: [Earth, Fire], level: 'I' }
            ])
            expect(after.hero.bag.inBag).toEqual(before.hero.bag.inBag)
            expect([...after.hero.bag.drawn].sort()).toEqual([...before.hero.bag.drawn].sort())
            expect(after.feats.map((feat) => feat.id)).toEqual(['hero-0', 'hero-3'])
            expect(after.feats.filter((feat) => isActive(after.planning, feat))).toHaveLength(1)
            expect(attackPrefills(after.planning, after.views, undefined).cards).toEqual([])
            expect(featFillChance(after.hero.bag.inBag, after.planning, focus)).toBe(odds)

            // 2 discards, 2 undo steps: the card comes back with its runes.
            expect(planningOf(undo(active), b.characterId)).toEqual(
                planningOf(drawn, b.characterId)
            )
            expect(heroOf(undo(active), b.characterId)?.featDeck).toEqual(
                heroOf(drawn, b.characterId)?.featDeck
            )
            expect(planningOf(undo(undo(active)), b.characterId)).toEqual(
                planningOf(state, b.characterId)
            )
            expect(heroOf(undo(undo(active)), b.characterId)?.featDeck).toEqual(
                before.hero.featDeck
            )

            // The end of the combat: every rune back in the bag, the rest of the hand discarded.
            const ended = end(active)
            const hero = heroOf(ended, b.characterId)
            expect(hero?.bag.drawn).toEqual([])
            expect(hero?.bag.inBag).toHaveLength(
                before.hero.bag.inBag.length + before.hero.bag.drawn.length
            )
            expect(hero?.featDeck.discard).toEqual(['class-2', 'class-0', 'hero-0', 'hero-3'])
        })

        it('discards an activated card in resolution, in draw mode', () => {
            const { state, b } = table('draw')
            const resolved = resolve(state, b)
            expect(resolved.campaigns[0]?.combats[0]?.resolution).toBeDefined()
            const next = discard(resolved, b, 'class-0')
            expect(planningOf(next, b.characterId)?.featCards).toEqual([
                'hero-0',
                'hero-3',
                'class-2'
            ])
            expect(heroOf(next, b.characterId)?.featDeck.discard).toEqual(['class-0'])
            expect(heroOf(next, b.characterId)?.bag).toEqual(heroOf(resolved, b.characterId)?.bag)
            expect(planningOf(undo(next), b.characterId)).toEqual(
                planningOf(resolved, b.characterId)
            )
        })

        it('takes a drawn, an active and an activated card out of the hand in pick mode', () => {
            const { state, b } = table('pick')
            const deck = heroOf(state, b.characterId)?.featDeck
            const bag = heroOf(state, b.characterId)?.bag
            let next = discard(state, b, 'class-2')
            next = discard(next, b, 'hero-0')
            expect(planningOf(next, b.characterId)?.discarded).toEqual([
                { card: 'class-2', runes: [], level: 'I' },
                { card: 'hero-0', runes: [Earth, Wind], level: 'I' }
            ])
            expect(heroOf(next, b.characterId)?.bag.inBag).toEqual(bag?.inBag)
            const activated = discard(resolve(next, b), b, 'class-0')
            expect(planningOf(activated, b.characterId)?.featCards).toEqual(['hero-3'])
            // Picked cards never touch the simulated deck, nor at the end of the combat.
            expect(heroOf(activated, b.characterId)?.featDeck).toEqual(deck)
            expect(heroOf(end(activated), b.characterId)?.featDeck).toEqual(deck)
            expect(heroOf(end(activated), b.characterId)?.bag.drawn).toEqual([])
            expect(planningOf(undo(activated), b.characterId)?.featCards).toEqual([
                'hero-3',
                'class-0'
            ])
        })

        it('counts a discarded card against the pick limit', () => {
            const { state, b } = table('pick')
            const next = discard(state, b, 'class-2')
            // 3 cards in hand and 1 discarded: a fifth card waits for "Draw 1 more feat".
            expect(reducer(next, { type: 'combat/pick-feat', ...b, card: 'class-1' })).toBe(next)
            const more = reducer(next, { type: 'combat/more-feat', ...b })
            const picked = reducer(more, { type: 'combat/pick-feat', ...b, card: 'class-1' })
            expect(planningOf(picked, b.characterId)?.featCards).toHaveLength(4)
        })

        it('refuses a card not in hand, and any card while runes wait to be placed', () => {
            const { state, b } = table('draw')
            expect(discard(state, b, 'class-3')).toBe(state)
            const waiting = reducer(state, { type: 'combat/draw', ...b, runes: [Earth] })
            expect(planningOf(waiting, b.characterId)?.toPlace).toHaveLength(1)
            expect(discard(waiting, b, 'class-0')).toBe(waiting)
        })
    })

    it('places the runes of a draw on the slots of the cards in hand, with one undo step for the taps in a row', () => {
        const { state, b } = party()
        const { Dark, Earth, Water } = RuneType
        // Maelling: Mighty Shot (Earth, Earth or Wind), Focus (Water, Earth), Quick Shot, Dodge.
        let next = startDraw(state, b, ['hero-0', 'hero-3', 'class-0', 'class-2'])
        next = reducer(next, { type: 'combat/draw', ...b, runes: [Earth, Dark, Water] })
        expect(planningOf(next, b.characterId)?.toPlace.map((rune) => rune.type)).toEqual([
            Earth,
            Water
        ])
        // Stop drawing waits for the runes to place; a tap on a slot that does not fit does nothing.
        expect(reducer(next, { type: 'combat/stop', ...b })).toBe(next)
        const water = { from: 'toPlace' as const, index: 1 }
        const wrong = { card: 'hero-0' as const, slot: 0 }
        expect(reducer(next, { type: 'combat/place', ...b, source: water, to: wrong })).toBe(next)

        const drawn = next
        next = reducer(next, {
            type: 'combat/place',
            ...b,
            source: water,
            to: { card: 'hero-3', slot: 0 }
        })
        next = reducer(next, {
            type: 'combat/place',
            ...b,
            source: { from: 'toPlace', index: 0 },
            to: { card: 'hero-3', slot: 1 }
        })
        expect(planningOf(next, b.characterId)).toMatchObject({
            toPlace: [],
            onFeats: [
                { type: Water, group: 1, on: { card: 'hero-3', slot: 0 } },
                { type: Earth, group: 1, on: { card: 'hero-3', slot: 1 } }
            ]
        })
        const steps = next.campaigns[0]?.undo.map((entry) => entry.kind)
        expect(steps?.slice(-2)).toEqual(['combat-draw', 'rune-place'])
        // One undo takes both taps back, and the runes wait again.
        const undone = undo(next)
        expect(planningOf(undone, b.characterId)).toEqual(planningOf(drawn, b.characterId))
        expect(heroOf(undone, b.characterId)?.bag).toEqual(heroOf(drawn, b.characterId)?.bag)
        // The rune of the last group moves to another free slot; Stop drawing works now.
        next = reducer(next, {
            type: 'combat/place',
            ...b,
            source: { from: 'feats', index: 1 },
            to: { card: 'hero-0', slot: 0 }
        })
        expect(planningOf(next, b.characterId)?.onFeats[1]?.on).toEqual({ card: 'hero-0', slot: 0 })
        expect(next.campaigns[0]?.undo.at(-1)?.kind).toBe('rune-place')
        expect(next.campaigns[0]?.undo.slice(-2).map((entry) => entry.kind)).toEqual([
            'combat-draw',
            'rune-place'
        ])
        expect(
            planningOf(reducer(next, { type: 'combat/stop', ...b }), b.characterId)?.stopped
        ).toBe(true)
    })

    it('moves a rune to the Miss track only when a card in hand has no slot data', () => {
        const { state, a, b } = party()
        const { Fire, Water } = RuneType
        // Lydana has no slot data: today's flow.
        let next = reducer(state, { type: 'combat/start', combatId: newId(), ...a })
        next = reducer(next, { type: 'combat/draw', ...a, runes: [Fire, Water] })
        next = reducer(next, { type: 'combat/move', ...a, from: 'feats', index: 0 })
        expect(planningOf(next, a.characterId)?.missTrack.map((rune) => rune.type)).toEqual([Fire])
        // Maelling with Focus: the Fire rune fits no slot and goes to the Miss track by itself.
        let slots = startDraw(state, b, ['hero-3'])
        slots = reducer(slots, { type: 'combat/draw', ...b, runes: [Fire, Water] })
        expect(planningOf(slots, b.characterId)?.missTrack.map((rune) => rune.type)).toEqual([Fire])
        expect(reducer(slots, { type: 'combat/move', ...b, from: 'miss', index: 0 })).toBe(slots)
    })

    it('never leaves runes to place stuck when a typed name loses the slot data in the middle (a level up is not a loss)', () => {
        const { state, b } = party()
        const { Earth, Water } = RuneType
        // Maelling holds Focus (Water, Earth): Earth and Water wait to be placed.
        const drawn = reducer(startDraw(state, b, ['hero-3']), {
            type: 'combat/draw',
            ...b,
            runes: [Earth, Water]
        })
        const progressOf = (next: AppData) => {
            const progress = heroOf(next, b.characterId)?.progress
            if (!progress) throw new Error('No progress')
            return progress
        }
        const renamed = reducer(drawn, {
            type: 'character/progress',
            ...b,
            progress: renameFeat(progressOf(drawn), 'hero-3', 'My own feat')
        })
        const withXp = reducer(drawn, {
            type: 'character/progress',
            ...b,
            progress: changeXp(progressOf(drawn), 3),
            undoKind: 'xp'
        })
        const upgraded = reducer(withXp, {
            type: 'character/progress',
            ...b,
            progress: levelUp(progressOf(withXp), 'hero-3', { id: 'up', at: 'now' }, 'Focus'),
            undoKind: 'level-up'
        })
        // A level up changes no card in hand: the runes still wait for a slot.
        expect(planningOf(upgraded, b.characterId)?.toPlace).toHaveLength(2)
        let next = renamed
        for (let tap = 0; tap < 2; tap++)
            next = reducer(next, {
                type: 'combat/place',
                ...b,
                source: { from: 'toPlace', index: 0 },
                to: null
            })
        expect(planningOf(next, b.characterId)).toMatchObject({
            toPlace: [],
            onFeats: [
                { type: Earth, group: 1 },
                { type: Water, group: 1 }
            ]
        })
        expect(
            planningOf(reducer(next, { type: 'combat/stop', ...b }), b.characterId)?.stopped
        ).toBe(true)
    })

    describe('cards at every level', () => {
        const { Earth, Fire, Water, Wind } = RuneType
        const place = (
            state: AppData,
            ids: { campaignId: string; characterId: string },
            card: FeatCardId,
            slot: number
        ) =>
            reducer(state, {
                type: 'combat/place',
                ...ids,
                source: { from: 'toPlace', index: 0 },
                to: { card, slot }
            })
        const withProgress = (
            state: AppData,
            ids: { campaignId: string; characterId: string },
            change: (progress: Progress) => Progress
        ) => {
            const progress = heroOf(state, ids.characterId)?.progress
            if (!progress) throw new Error('No progress')
            return reducer(state, {
                type: 'character/progress',
                ...ids,
                progress: change(progress)
            })
        }
        const atLevel = (level: FeatLevel) => (progress: Progress) => ({
            ...progress,
            feats: progress.feats.map((feat) => ({ ...feat, level }))
        })

        it('takes runes on the slots of a Level II card, with its own odds', () => {
            const { state, b } = party()
            // Maelling's Focus II keeps Water; Earth.
            const upgraded = withProgress(state, b, atLevel('II'))
            let next = reducer(startDraw(upgraded, b, ['hero-3']), {
                type: 'combat/draw',
                ...b,
                runes: [Earth, Water]
            })
            next = place(next, b, 'hero-3', 1)
            next = place(next, b, 'hero-3', 0)
            expect(planningOf(next, b.characterId)).toMatchObject({
                toPlace: [],
                onFeats: [
                    { type: Earth, on: { card: 'hero-3', slot: 1 } },
                    { type: Water, on: { card: 'hero-3', slot: 0 } }
                ]
            })
            // Earth does not fit the Water slot.
            const wrong = reducer(startDraw(upgraded, b, ['hero-3']), {
                type: 'combat/draw',
                ...b,
                runes: [Earth, Water]
            })
            expect(place(wrong, b, 'hero-3', 0)).toBe(wrong)
        })

        it('takes 3 runes on a Legendary card with 3 slots', () => {
            const { state, b } = party()
            // Legendary Mighty Shot: 3 slots, each Earth or Wind.
            const legendary = withProgress(state, b, atLevel('Legendary'))
            let next = reducer(startDraw(legendary, b, ['hero-0']), {
                type: 'combat/draw',
                ...b,
                runes: [Earth, Wind, Wind]
            })
            for (const slot of [0, 1, 2]) next = place(next, b, 'hero-0', slot)
            expect(planningOf(next, b.characterId)).toMatchObject({
                toPlace: [],
                onFeats: [
                    { type: Earth, on: { card: 'hero-0', slot: 0 } },
                    { type: Wind, on: { card: 'hero-0', slot: 1 } },
                    { type: Wind, on: { card: 'hero-0', slot: 2 } }
                ]
            })
        })

        it('takes runes on the 3 slots of an Ultimate card', () => {
            const { state, b } = party()
            // Maelling is a Ranger: Ultimate Multi-Shot takes 3 runes, each Earth or Fire.
            const ultimate = withProgress(state, b, (progress) => ({
                ...atLevel('Legendary')(progress),
                ultimate: 'Ultimate Multi-Shot'
            }))
            let next = reducer(startDraw(ultimate, b, ['ultimate']), {
                type: 'combat/draw',
                ...b,
                runes: [Fire, Earth, Fire]
            })
            for (const slot of [0, 1, 2]) next = place(next, b, 'ultimate', slot)
            expect(planningOf(next, b.characterId)).toMatchObject({
                toPlace: [],
                onFeats: [
                    { type: Fire, on: { card: 'ultimate', slot: 0 } },
                    { type: Earth, on: { card: 'ultimate', slot: 1 } },
                    { type: Fire, on: { card: 'ultimate', slot: 2 } }
                ]
            })
        })

        it.each([
            {
                name: CharacterName.Maelling,
                card: 'hero-2',
                runes: [Wind, Wind],
                slots: [0, 1],
                empty: 0,
                legendary: 'Legendary Crippling Shot'
            },
            // Volgr has 1 Water rune: Water goes on slot 1 (Earth or Water) of Sacrifice II.
            {
                name: CharacterName.Volgr,
                card: 'hero-1',
                runes: [Water],
                slots: [1],
                empty: 1,
                legendary: 'Legendary Sacrifice'
            }
        ] as const)(
            'keeps $legendary out of the hand until the combat ends: a level up in a combat changes no card in hand',
            ({ name, card, runes, slots, empty, legendary }) => {
                const template = DEFAULT_CHARACTERS.find((item) => item.name === name)
                if (!template) throw new Error(`No ${name}`)
                const hero = characterFromTemplate(template)
                const campaign = createCampaign('Winter', [hero])
                const ids = { campaignId: campaign.id, characterId: hero.id }
                const base = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
                // The card is drawn at Level II: its slot 1 takes 2 runes (Earth or the rune).
                const second = withProgress(base, ids, atLevel('II'))
                let next = reducer(startDraw(second, ids, [card]), {
                    type: 'combat/draw',
                    ...ids,
                    runes: [...runes]
                })
                for (const slot of slots) next = place(next, ids, card, slot)
                const before = planningOf(next, hero.id)
                // A level up in the combat: the Legendary card changes the type of slot 1.
                const upgraded = withProgress(next, ids, (progress) => ({
                    ...progress,
                    feats: progress.feats.map((feat) =>
                        feat.slot === card ? { ...feat, level: 'Legendary' as const } : feat
                    )
                }))
                const planning = planningOf(upgraded, hero.id)
                const progress = heroOf(upgraded, hero.id)?.progress
                if (!planning || !progress) throw new Error('No planning')
                expect(planning.onFeats).toEqual(before?.onFeats)
                // The card in hand keeps the slots and the level it was drawn with: the rune
                // still fills its slot, so the card stays active (or short of the same slots)
                // and the odds count the same empty slots.
                const view = featCardView(
                    card,
                    progress,
                    template.name,
                    planning.featLevels?.[card]
                )
                expect(view.level).toBe('II')
                const [inHand] = handFeats(planning, progress, template.name)
                if (!inHand) throw new Error('No card in hand')
                expect(inHand.slots).toHaveLength(2)
                expect(emptySlots(planning, inHand)).toHaveLength(empty)
                expect(isActive(planning, inHand)).toBe(empty === 0)
                if (empty === 0) expect(featFillChance([Earth, Fire], planning, inHand)).toBe(1)
                // The next combat uses the new level.
                let again = end(upgraded)
                again = reducer(again, {
                    type: 'combat/start',
                    combatId: newId(),
                    ...ids,
                    featModes: { [hero.id]: 'pick' }
                })
                again = reducer(again, { type: 'combat/pick-feat', ...ids, card })
                const next2 = planningOf(again, hero.id)
                const progress2 = heroOf(again, hero.id)?.progress
                if (!next2 || !progress2) throw new Error('No planning')
                const [fresh] = handFeats(next2, progress2, template.name)
                expect(fresh?.slots).toHaveLength(3)
                expect(
                    featCardView(card, progress2, template.name, next2.featLevels?.[card]).card
                        ?.name
                ).toBe(legendary)
            }
        )

        it('reads a hand card with no stored level at the current level, as an old save', () => {
            const { state, b } = party()
            const legendary = withProgress(state, b, atLevel('Legendary'))
            const started = startDraw(legendary, b, ['hero-0'])
            const planning = planningOf(started, b.characterId)
            const progress = heroOf(started, b.characterId)?.progress
            if (!planning || !progress) throw new Error('No planning')
            const { featLevels: _levels, ...old } = planning
            expect(handFeats(old, progress, CharacterName.Maelling)[0]?.slots).toHaveLength(3)
        })
    })
})

describe('reducer health and Chronicle points', () => {
    const heroOf = (state: AppData, id: string) =>
        state.campaigns[0]?.characters.find((character) => character.id === id)

    it('makes one undo step of the taps in a row on one track of one hero', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        // Lydana: max health 8 from her hero card.
        let next = reducer(state, { type: 'character/health', ...ids, delta: -1 })
        next = reducer(next, { type: 'character/health', ...ids, delta: -1 })
        next = reducer(next, { type: 'character/health', ...ids, delta: 1 })
        expect(heroOf(next, hero.id)?.health).toBe(7)
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['health'])
        next = reducer(next, { type: 'character/chronicle', ...ids, delta: 1 })
        next = reducer(next, { type: 'character/chronicle', ...ids, delta: 1 })
        expect(heroOf(next, hero.id)?.chroniclePoints).toBe(2)
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['health', 'chronicle'])

        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.chroniclePoints).toBe(0)
        expect(heroOf(next, hero.id)?.health).toBe(7)
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.health).toBeNull()
        expect(next.campaigns[0]?.undo).toEqual([])
    })

    it('changes nothing at a limit', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        expect(reducer(state, { type: 'character/health', ...ids, delta: 1 })).toBe(state)
        expect(reducer(state, { type: 'character/chronicle', ...ids, delta: -1 })).toBe(state)
    })

    it('tracks no health of a hero with no max health until the players set it', () => {
        const { state, campaign, other } = setup()
        const ids = { campaignId: campaign.id, characterId: other.id }
        expect(reducer(state, { type: 'character/health', ...ids, delta: -1 })).toBe(state)
        expect(reducer(state, { type: 'character/max-health', ...ids, maxHealth: 0 })).toBe(state)
        let next = reducer(state, { type: 'character/max-health', ...ids, maxHealth: 9 })
        expect(heroOf(next, other.id)?.maxHealth).toBe(9)
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['max-health'])
        next = reducer(next, { type: 'character/health', ...ids, delta: -1 })
        expect(heroOf(next, other.id)?.health).toBe(8)
        // A lower max health brings the health down to it.
        next = reducer(next, { type: 'character/max-health', ...ids, maxHealth: 5 })
        expect(heroOf(next, other.id)?.health).toBe(5)
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, other.id)).toMatchObject({ maxHealth: 9, health: 8 })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, other.id)).toMatchObject({ maxHealth: null, health: null })
    })

    it('brings a defeated hero back with 6 health, as one undo step, in a combat too', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: 'c1', ...ids })
        for (let tap = 0; tap < 8; tap++)
            next = reducer(next, { type: 'character/health', ...ids, delta: -1 })
        expect(heroOf(next, hero.id)?.health).toBe(0)
        // A defeated hero stays in the combat.
        expect(next.campaigns[0]?.combats[0]?.heroes.map((item) => item.characterId)).toEqual([
            hero.id
        ])
        const defeated = next
        next = reducer(next, { type: 'character/back-in-game', ...ids })
        expect(heroOf(next, hero.id)?.health).toBe(6)
        expect(next.campaigns[0]?.undo.at(-1)?.kind).toBe('back-in-game')
        expect(reducer(next, { type: 'character/back-in-game', ...ids })).toBe(next)
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters).toEqual(defeated.campaigns[0]?.characters)
        expect(next.campaigns[0]?.combats).toEqual(defeated.campaigns[0]?.combats)
    })

    it('puts health to the max and Chronicle points to 0 at the end of an adventure, in its undo step', () => {
        const { state, campaign, hero, other } = setup()
        const a = { campaignId: campaign.id, characterId: hero.id }
        const b = { campaignId: campaign.id, characterId: other.id }
        let next = reducer(state, { type: 'character/health', ...a, delta: -1 })
        next = reducer(next, { type: 'character/chronicle', ...a, delta: 1 })
        next = reducer(next, { type: 'character/chronicle', ...b, delta: 1 })
        const played = next
        const steps = played.campaigns[0]?.undo.length ?? 0
        // No rune gained and no rune on the table: the tracks alone make the end of an adventure.
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(next, hero.id)).toMatchObject({ health: null, chroniclePoints: 0 })
        expect(heroOf(next, other.id)?.chroniclePoints).toBe(0)
        expect(next.campaigns[0]?.undo).toHaveLength(steps + 2)
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters).toEqual(played.campaigns[0]?.characters)
        expect(next.campaigns[0]?.undo).toHaveLength(steps)
    })
})

describe('reducer Hum tokens', () => {
    /** Vorkal (Darkwoods) and Maelling of the roster. */
    const vorkalParty = () => {
        const vorkal = charMap.get(CharacterName.Vorkal)
        const maelling = charMap.get(CharacterName.Maelling)
        if (!vorkal || !maelling) throw new Error('Not in the roster')
        const campaign = createCampaign('Darkwoods', [
            characterFromTemplate(vorkal),
            characterFromTemplate(maelling)
        ])
        const [hero, other] = campaign.characters
        if (!hero || !other) throw new Error('No hero')
        const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        return { state, campaign, hero, other }
    }
    const heroOf = (state: AppData, id: string) =>
        state.campaigns[0]?.characters.find((character) => character.id === id)

    it('makes one undo step of the taps in a row, from 0 to 6', () => {
        const { state, campaign, hero } = vorkalParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        expect(reducer(state, { type: 'character/hum-tokens', ...ids, delta: -1 })).toBe(state)
        let next = state
        for (let tap = 0; tap < 6; tap++)
            next = reducer(next, { type: 'character/hum-tokens', ...ids, delta: 1 })
        expect(heroOf(next, hero.id)?.humTokens).toBe(6)
        // A gain above 6 is lost (DW p.4): the tap changes nothing.
        expect(reducer(next, { type: 'character/hum-tokens', ...ids, delta: 1 })).toBe(next)
        next = reducer(next, { type: 'character/hum-tokens', ...ids, delta: -1 })
        expect(heroOf(next, hero.id)?.humTokens).toBe(5)
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['hum-tokens'])
        next = reducer(next, { type: 'character/chronicle', ...ids, delta: 1 })
        next = reducer(next, { type: 'character/hum-tokens', ...ids, delta: -1 })
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual([
            'hum-tokens',
            'chronicle',
            'hum-tokens'
        ])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)).toMatchObject({ humTokens: 5, chroniclePoints: 1 })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.humTokens).toBe(0)
        expect(next.campaigns[0]?.undo).toEqual([])
    })

    it('gives no Hum token to another hero', () => {
        const { state, campaign, other } = vorkalParty()
        const ids = { campaignId: campaign.id, characterId: other.id }
        expect(reducer(state, { type: 'character/hum-tokens', ...ids, delta: 1 })).toBe(state)
    })

    it('moves in a combat too', () => {
        const { state, campaign, hero } = vorkalParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: 'c1', ...ids })
        next = reducer(next, { type: 'character/hum-tokens', ...ids, delta: 1 })
        expect(heroOf(next, hero.id)?.humTokens).toBe(1)
        expect(next.campaigns[0]?.combats).toHaveLength(1)
    })

    it('puts Hum tokens to 0 at the end of an adventure, in its undo step', () => {
        const { state, campaign, hero } = vorkalParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'character/hum-tokens', ...ids, delta: 1 })
        next = reducer(next, { type: 'character/hum-tokens', ...ids, delta: 1 })
        const played = next
        // The Hum tokens alone make the end of an adventure.
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.humTokens).toBe(0)
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual([
            'hum-tokens',
            'end-adventure'
        ])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters).toEqual(played.campaigns[0]?.characters)
    })
})

describe('reducer Sheik stance', () => {
    /** Dora (Lost Stories) and Maelling of the roster. */
    const doraParty = () => {
        const dora = charMap.get(CharacterName.Dora)
        const maelling = charMap.get(CharacterName.Maelling)
        if (!dora || !maelling) throw new Error('Not in the roster')
        const campaign = createCampaign('Lost Stories', [
            characterFromTemplate(dora),
            characterFromTemplate(maelling)
        ])
        const [hero, other] = campaign.characters
        if (!hero || !other) throw new Error('No hero')
        const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        return { state, campaign, hero, other }
    }
    const heroOf = (state: AppData, id: string) =>
        state.campaigns[0]?.characters.find((character) => character.id === id)

    it('changes the stance in one undo step per tap, at any time', () => {
        const { state, campaign, hero } = doraParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        expect(heroOf(state, hero.id)?.sheikStance).toBe('Vulnerable')
        // The active stance again: nothing changes.
        expect(
            reducer(state, { type: 'character/sheik-stance', ...ids, stance: 'Vulnerable' })
        ).toBe(state)
        let next = reducer(state, { type: 'character/sheik-stance', ...ids, stance: 'Aggressive' })
        next = reducer(next, { type: 'character/sheik-stance', ...ids, stance: 'Defensive' })
        expect(heroOf(next, hero.id)?.sheikStance).toBe('Defensive')
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual([
            'sheik-stance',
            'sheik-stance'
        ])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.sheikStance).toBe('Aggressive')
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.sheikStance).toBe('Vulnerable')
        expect(next.campaigns[0]?.undo).toEqual([])
    })

    it('gives no stance to another hero', () => {
        const { state, campaign, other } = doraParty()
        const ids = { campaignId: campaign.id, characterId: other.id }
        expect(
            reducer(state, { type: 'character/sheik-stance', ...ids, stance: 'Aggressive' })
        ).toBe(state)
    })

    it('moves in a combat too', () => {
        const { state, campaign, hero } = doraParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: 'c1', ...ids })
        next = reducer(next, { type: 'character/sheik-stance', ...ids, stance: 'Defensive' })
        expect(heroOf(next, hero.id)?.sheikStance).toBe('Defensive')
        expect(next.campaigns[0]?.combats).toHaveLength(1)
    })

    it('puts Sheik back on Vulnerable at the end of an adventure, in its undo step', () => {
        const { state, campaign, hero } = doraParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const played = reducer(state, {
            type: 'character/sheik-stance',
            ...ids,
            stance: 'Defensive'
        })
        // The stance alone makes the end of an adventure.
        let next = reducer(played, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.sheikStance).toBe('Vulnerable')
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual([
            'sheik-stance',
            'end-adventure'
        ])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters).toEqual(played.campaigns[0]?.characters)
    })
})

describe('reducer guards of the Warlord', () => {
    /** Ulf (Wildland, a Warlord) and Volgr of the roster. */
    const ulfParty = () => {
        const ulf = charMap.get(CharacterName.Ulf)
        const volgr = charMap.get(CharacterName.Volgr)
        if (!ulf || !volgr) throw new Error('Not in the roster')
        const campaign = createCampaign('Wildland', [
            characterFromTemplate(ulf),
            characterFromTemplate(volgr)
        ])
        const [hero, other] = campaign.characters
        if (!hero || !other) throw new Error('No hero')
        const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        return { state, campaign, hero, other }
    }
    const heroOf = (state: AppData, id: string) =>
        state.campaigns[0]?.characters.find((character) => character.id === id)
    const kinds = (state: AppData) => state.campaigns[0]?.undo.map((entry) => entry.kind)

    it('makes one undo step of the taps in a row on one guard', () => {
        const { state, campaign, hero } = ulfParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const tap = (from: AppData, guard: 0 | 1, delta: 1 | -1) =>
            reducer(from, { type: 'character/guard-health', ...ids, guard, delta })
        expect(tap(state, 0, 1)).toBe(state)
        let next = state
        for (let i = 0; i < 6; i++) next = tap(next, 0, -1)
        expect(heroOf(next, hero.id)?.guards[0]).toEqual({ health: 0, exhausted: true })
        expect(kinds(next)).toEqual(['guard-1-health'])
        // Plus from 0, for a feat that revives.
        next = tap(next, 0, 1)
        expect(kinds(next)).toEqual(['guard-1-health'])
        next = tap(next, 1, -1)
        next = tap(next, 1, -1)
        expect(kinds(next)).toEqual(['guard-1-health', 'guard-2-health'])
        expect(heroOf(next, hero.id)?.guards).toEqual([
            { health: 1, exhausted: true },
            { health: 3, exhausted: false }
        ])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.guards[1]).toEqual({ health: 5, exhausted: false })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.guards).toEqual(hero.guards)
        expect(next.campaigns[0]?.undo).toEqual([])
    })

    it('flips a guard as one undo step each, and keeps a fallen guard exhausted', () => {
        const { state, campaign, hero } = ulfParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'character/guard-toggle', ...ids, guard: 1 })
        next = reducer(next, { type: 'character/guard-toggle', ...ids, guard: 1 })
        next = reducer(next, { type: 'character/guard-toggle', ...ids, guard: 1 })
        expect(heroOf(next, hero.id)?.guards[1]).toEqual({ health: 5, exhausted: true })
        expect(kinds(next)).toEqual(['guard-2-state', 'guard-2-state', 'guard-2-state'])
        next = reducer(next, { type: 'character/guard-toggle', ...ids, guard: 0 })
        expect(kinds(next)?.at(-1)).toBe('guard-1-state')
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.guards[1]).toEqual({ health: 5, exhausted: false })
        for (let i = 0; i < 5; i++)
            next = reducer(next, { type: 'character/guard-health', ...ids, guard: 0, delta: -1 })
        const fallen = next
        expect(reducer(fallen, { type: 'character/guard-toggle', ...ids, guard: 0 })).toBe(fallen)
    })

    it('gives no guard to a hero of another class', () => {
        const { state, campaign, other } = ulfParty()
        const ids = { campaignId: campaign.id, characterId: other.id }
        expect(
            reducer(state, { type: 'character/guard-health', ...ids, guard: 0, delta: -1 })
        ).toBe(state)
        expect(reducer(state, { type: 'character/guard-toggle', ...ids, guard: 0 })).toBe(state)
    })

    it('keeps the guards of a hero who changes class, hidden and not lost', () => {
        const { state, campaign, hero } = ulfParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'character/guard-health', ...ids, guard: 0, delta: -1 })
        next = reducer(next, {
            type: 'character/progress',
            ...ids,
            progress: { ...hero.progress, heroClass: 'Warrior' }
        })
        expect(heroOf(next, hero.id)?.guards[0]).toEqual({ health: 4, exhausted: false })
        // End adventure brings the hidden guards back too: no old damage on a return.
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.guards[0]).toEqual({ health: 5, exhausted: false })
    })

    it('brings both guards to 5 health, refreshed, at the end of an adventure, in its undo step', () => {
        const { state, campaign, hero } = ulfParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = state
        for (let i = 0; i < 5; i++)
            next = reducer(next, { type: 'character/guard-health', ...ids, guard: 0, delta: -1 })
        next = reducer(next, { type: 'character/guard-toggle', ...ids, guard: 1 })
        const played = next
        // The guards alone make the end of an adventure.
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.guards).toEqual(hero.guards)
        expect(kinds(next)).toEqual(['guard-1-health', 'guard-2-state', 'end-adventure'])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters).toEqual(played.campaigns[0]?.characters)
    })

    it('moves the guards in a combat too, and an enemy attack still hits the Warlord', () => {
        const { state, campaign, hero } = ulfParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'combat/start', combatId: 'c1', ...ids })
        next = reducer(next, { type: 'character/guard-health', ...ids, guard: 1, delta: -1 })
        expect(heroOf(next, hero.id)?.guards[1]?.health).toBe(4)
        expect(next.campaigns[0]?.combats).toHaveLength(1)
    })
})

describe('reducer status tokens', () => {
    const { Dark } = RuneType
    const heroOf = (state: AppData, id: string) =>
        state.campaigns[0]?.characters.find((character) => character.id === id)
    const undo = (state: AppData) =>
        reducer(state, { type: 'campaign/undo', campaignId: state.campaigns[0]?.id ?? '' })
    const token = (aspect: StatusToken['aspect'], side: StatusToken['side']): StatusToken => ({
        aspect,
        side
    })

    it('adds a token in the leftmost slot and removes one, each as an undo step', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const add = (from: AppData, added: StatusToken) =>
            reducer(from, { type: 'character/status-add', ...ids, token: added })
        let next = add(state, token('defense', 'negative'))
        next = add(next, token('defense', 'positive'))
        next = add(next, token('attack', 'negative'))
        const full = next
        // A fourth token pushes the third out of the track: it is discarded (R p.20).
        next = add(next, token('health', 'positive'))
        expect(heroOf(next, hero.id)?.statuses).toEqual([
            token('health', 'positive'),
            token('attack', 'negative'),
            token('defense', 'positive')
        ])
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual([
            'status-add',
            'status-add',
            'status-add',
            'status-add'
        ])
        next = reducer(next, { type: 'character/status-remove', ...ids, index: 1 })
        expect(heroOf(next, hero.id)?.statuses).toEqual([
            token('health', 'positive'),
            token('defense', 'positive')
        ])
        expect(next.campaigns[0]?.undo.at(-1)?.kind).toBe('status-remove')
        expect(reducer(next, { type: 'character/status-remove', ...ids, index: 2 })).toBe(next)
        next = undo(undo(next))
        expect(heroOf(next, hero.id)?.statuses).toEqual(heroOf(full, hero.id)?.statuses)
    })

    it('refuses a token that is not one of the 8 sides', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const bad = { aspect: 'luck', side: 'positive' } as unknown as StatusToken
        expect(reducer(state, { type: 'character/status-add', ...ids, token: bad })).toBe(state)
    })

    it('applies the health and Chronicle point effects once at Start resolution, in its undo step', () => {
        const { state, campaign, hero, other } = setup()
        // Lydana (max health 8 from her card) and Ulf (no max health) fight in one region.
        const a = { campaignId: campaign.id, characterId: hero.id }
        const b = { campaignId: campaign.id, characterId: other.id }
        let next = reducer(state, {
            type: 'character/status-add',
            ...a,
            token: token('health', 'negative')
        })
        next = reducer(next, {
            type: 'character/status-add',
            ...a,
            token: token('attack', 'negative')
        })
        next = reducer(next, {
            type: 'character/status-add',
            ...a,
            token: token('chronicle', 'positive')
        })
        next = reducer(next, { type: 'character/chronicle', ...a, delta: 1 })
        next = reducer(next, {
            type: 'character/status-add',
            ...b,
            token: token('chronicle', 'positive')
        })
        next = reducer(next, {
            type: 'character/status-add',
            ...b,
            token: token('health', 'positive')
        })
        next = reducer(next, {
            type: 'character/status-add',
            ...b,
            token: token('defense', 'positive')
        })
        next = reducer(next, {
            type: 'combat/start',
            combatId: 'c1',
            ...a,
            others: [b.characterId]
        })
        // Lydana fills the Miss track (negative); Ulf stops with an empty one (positive).
        next = reducer(next, { type: 'combat/draw', ...a, runes: [Dark, Dark, Dark] })
        next = reducer(next, { type: 'combat/draw', ...a, runes: [Dark, Dark] })
        next = reducer(next, { type: 'combat/stop', ...b })
        const ready = next
        const steps = ready.campaigns[0]?.undo.length ?? 0
        next = reducer(next, { type: 'combat/resolve', campaignId: campaign.id, combatId: 'c1' })
        // Lydana: Lose 2 health and Lose 1 health; her Chronicle points do not move.
        expect(heroOf(next, hero.id)).toMatchObject({ health: 5, chroniclePoints: 1 })
        // Ulf: Gain 1 Chronicle point twice; no health while his max health is unknown.
        expect(heroOf(next, other.id)).toMatchObject({ health: null, chroniclePoints: 2 })
        expect(next.campaigns[0]?.combats[0]?.resolution?.map((item) => item.statuses)).toEqual([
            { health: -3, chronicle: 0, attack: -1, defense: 0 },
            { health: 1, chronicle: 2, attack: 0, defense: 1 }
        ])
        // What really moved: Ulf has no health track.
        expect(next.campaigns[0]?.combats[0]?.resolution?.map((item) => item.moved)).toEqual([
            { health: -3, chronicle: 0 },
            { health: null, chronicle: 2 }
        ])
        // The tokens stay on the track.
        expect(heroOf(next, hero.id)?.statuses).toHaveLength(3)
        expect(next.campaigns[0]?.undo).toHaveLength(steps + 2)
        // Once only: a second tap changes nothing.
        expect(
            reducer(next, { type: 'combat/resolve', campaignId: campaign.id, combatId: 'c1' })
        ).toBe(next)
        // One undo takes it all back: health, Chronicle points, tokens and the combat.
        const undone = undo(next)
        expect(undone.campaigns[0]?.characters).toEqual(ready.campaigns[0]?.characters)
        expect(undone.campaigns[0]?.combats).toEqual(ready.campaigns[0]?.combats)
    })

    it('defeats a hero at 2 health on a full Miss track, who stays in the combat until undo', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        // Lydana: max health 8, down to 2.
        let next = state
        for (let tap = 0; tap < 6; tap++)
            next = reducer(next, { type: 'character/health', ...ids, delta: -1 })
        next = reducer(next, { type: 'combat/start', combatId: 'c1', ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark, Dark] })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark] })
        const ready = next
        next = reducer(next, { type: 'combat/resolve', campaignId: campaign.id, combatId: 'c1' })
        const lydana = heroOf(next, hero.id)
        expect(lydana?.health).toBe(0)
        expect(lydana && isDefeated(lydana)).toBe(true)
        // Lose 2 health triggered, and 2 really moved.
        expect(next.campaigns[0]?.combats[0]?.resolution?.[0]).toMatchObject({
            statuses: { health: -2 },
            moved: { health: -2, chronicle: 0 }
        })
        expect(next.campaigns[0]?.combats[0]?.heroes.map((item) => item.characterId)).toEqual([
            hero.id
        ])
        next = undo(next)
        expect(heroOf(next, hero.id)?.health).toBe(2)
        expect(next.campaigns[0]?.combats).toEqual(ready.campaigns[0]?.combats)
    })

    it('keeps what really moved when a limit stops the statuses', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        // Lydana at 1 health with a Lose 1 health token: Lose 3 triggers, 1 moves.
        let next = state
        for (let tap = 0; tap < 7; tap++)
            next = reducer(next, { type: 'character/health', ...ids, delta: -1 })
        next = reducer(next, {
            type: 'character/status-add',
            ...ids,
            token: token('health', 'negative')
        })
        next = reducer(next, { type: 'combat/start', combatId: 'c1', ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark, Dark] })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark] })
        next = reducer(next, { type: 'combat/resolve', campaignId: campaign.id, combatId: 'c1' })
        expect(next.campaigns[0]?.combats[0]?.resolution?.[0]).toMatchObject({
            statuses: { health: -3 },
            moved: { health: -1, chronicle: 0 }
        })
    })

    it('ignores a stop once the combat is in resolution', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        // A full Miss track ends planning with no stop: resolution starts with stopped unset.
        let next = reducer(state, { type: 'combat/start', combatId: 'c1', ...ids })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark, Dark] })
        next = reducer(next, { type: 'combat/draw', ...ids, runes: [Dark, Dark] })
        next = reducer(next, { type: 'combat/resolve', campaignId: campaign.id, combatId: 'c1' })
        expect(next.campaigns[0]?.combats[0]?.heroes[0]?.stopped).toBeFalsy()
        // "Stop drawing" is a planning action: no change and no undo step in resolution.
        expect(reducer(next, { type: 'combat/stop', ...ids })).toBe(next)
    })

    it('clears every token at the end of an adventure, in its undo step (R p.33)', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const tokened = reducer(state, {
            type: 'character/status-add',
            ...ids,
            token: token('defense', 'positive')
        })
        // The token alone makes the end of an adventure.
        let next = reducer(tokened, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.statuses).toEqual([])
        expect(next.campaigns[0]?.undo.at(-1)?.kind).toBe('end-adventure')
        next = undo(next)
        expect(next.campaigns[0]?.characters).toEqual(tokened.campaigns[0]?.characters)
    })
})

describe('reducer Rot tokens', () => {
    /** Yrvvi (Lost Stories) and Maelling of the roster. */
    const yrvviParty = () => {
        const yrvvi = charMap.get(CharacterName.Yrvvi)
        const maelling = charMap.get(CharacterName.Maelling)
        if (!yrvvi || !maelling) throw new Error('Not in the roster')
        const campaign = createCampaign('Lost Stories', [
            characterFromTemplate(yrvvi),
            characterFromTemplate(maelling)
        ])
        const [hero, other] = campaign.characters
        if (!hero || !other) throw new Error('No hero')
        const state: AppData = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
        return { state, campaign, hero, other }
    }
    const heroOf = (state: AppData, id: string) =>
        state.campaigns[0]?.characters.find((character) => character.id === id)

    it('makes one undo step of the taps in a row, from 0 to 4', () => {
        const { state, campaign, hero } = yrvviParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        expect(reducer(state, { type: 'character/rot-tokens', ...ids, delta: -1 })).toBe(state)
        let next = state
        for (let tap = 0; tap < 4; tap++)
            next = reducer(next, { type: 'character/rot-tokens', ...ids, delta: 1 })
        expect(heroOf(next, hero.id)?.rotTokens).toBe(4)
        // No token left in the pool (LS p.3): the tap changes nothing.
        expect(reducer(next, { type: 'character/rot-tokens', ...ids, delta: 1 })).toBe(next)
        next = reducer(next, { type: 'character/rot-tokens', ...ids, delta: -1 })
        expect(heroOf(next, hero.id)?.rotTokens).toBe(3)
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual(['rot-tokens'])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.rotTokens).toBe(0)
        expect(next.campaigns[0]?.undo).toEqual([])
    })

    it('gives no Rot token to another hero', () => {
        const { state, campaign, other } = yrvviParty()
        const ids = { campaignId: campaign.id, characterId: other.id }
        expect(reducer(state, { type: 'character/rot-tokens', ...ids, delta: 1 })).toBe(state)
    })

    it('puts Rot tokens to 0 at the end of an adventure, in its undo step', () => {
        const { state, campaign, hero } = yrvviParty()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        let next = reducer(state, { type: 'character/rot-tokens', ...ids, delta: 1 })
        next = reducer(next, { type: 'character/rot-tokens', ...ids, delta: 1 })
        const played = next
        // The Rot tokens alone make the end of an adventure.
        next = reducer(next, { type: 'campaign/end-adventure', campaignId: campaign.id })
        expect(heroOf(next, hero.id)?.rotTokens).toBe(0)
        expect(next.campaigns[0]?.undo.map((entry) => entry.kind)).toEqual([
            'rot-tokens',
            'end-adventure'
        ])
        next = reducer(next, { type: 'campaign/undo', campaignId: campaign.id })
        expect(next.campaigns[0]?.characters).toEqual(played.campaigns[0]?.characters)
    })
})
