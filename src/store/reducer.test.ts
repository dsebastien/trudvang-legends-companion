import { describe, expect, it } from 'vitest'
import { RuneType } from '../enums'
import { DEFAULT_CHARACTERS } from '../k'
import { drawRunes, isBagConsistent } from '../domain/bag'
import {
    characterFromTemplate,
    createCampaign,
    customCharacter,
    logEntry,
    MAX_UNDO_ENTRIES
} from '../domain/campaign'
import { totalDrawn } from '../domain/luck'
import { changeXp, levelUp, renameFeat } from '../domain/progress'
import type { AppData } from '../types'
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

    it('changes the bag contents and keeps the live bag consistent', () => {
        const { state, campaign, other } = setup()
        const ids = { campaignId: campaign.id, characterId: other.id }
        let next = reducer(state, { type: 'character/rune', ...ids, rune: RuneType.Fire, delta: 1 })
        next = reducer(next, { type: 'character/rune', ...ids, rune: RuneType.Fire, delta: 1 })
        next = reducer(next, { type: 'character/rune', ...ids, rune: RuneType.Dark, delta: -1 })
        const ulf = next.campaigns[0]?.characters[1]
        expect(ulf?.runes.find((rune) => rune.type === RuneType.Fire)?.count).toBe(2)
        expect(ulf?.runes.find((rune) => rune.type === RuneType.Dark)?.count).toBe(0)
        expect(ulf && isBagConsistent(ulf.bag, ulf.runes)).toBe(true)
    })

    it('resets a roster character to its default bag', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const changed = reducer(state, {
            type: 'character/rune',
            ...ids,
            rune: RuneType.Wild,
            delta: 1
        })
        const reset = reducer(changed, { type: 'character/reset-runes', ...ids })
        expect(reset.campaigns[0]?.characters[0]?.runes).toEqual(hero.runes)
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
        const result = drawRunes(hero.bag, 3, 'draw', () => 0)
        const drawn = reducer(state, {
            type: 'bag/set',
            ...ids,
            bag: result.bag,
            entry: logEntry('draw', result.drawn)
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
        const undone = reducer(edited, { type: 'campaign/undo', campaignId: campaign.id })
        expect(undone.campaigns[0]?.characters[0]?.runes).toEqual(hero.runes)
        expect(undone.campaigns[0]?.activeCharacterId).toBe(hero.id)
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

describe('reducer progress', () => {
    it('keeps feat names and the class typed after the undone step', () => {
        const { state, campaign, hero } = setup()
        const ids = { campaignId: campaign.id, characterId: hero.id }
        const result = drawRunes(hero.bag, 3, 'draw', () => 0)
        let next = reducer(state, {
            type: 'bag/set',
            ...ids,
            bag: result.bag,
            entry: logEntry('draw', result.drawn)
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
