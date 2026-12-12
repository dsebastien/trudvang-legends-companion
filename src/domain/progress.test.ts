import { describe, expect, it } from 'vitest'
import { CharacterName } from '../enums'
import type { Progress } from '../types'
import {
    canChooseUltimate,
    canLevelUp,
    changeXp,
    chooseUltimate,
    classOf,
    emptyProgress,
    featName,
    heroLevel,
    levelUp,
    renameFeat,
    upgradeableFeats,
    XP_PER_LEVEL
} from './progress'

const entry = { id: 'e', at: '2026-12-12T20:00:00.000Z' }

const withXp = (xp: number): Progress => changeXp(emptyProgress(), xp)

const upgradeAll = (start: Progress): Progress => {
    let progress = start
    for (const feat of start.feats) {
        progress = changeXp(progress, XP_PER_LEVEL)
        progress = levelUp(progress, feat.slot, entry, feat.slot)
    }
    return progress
}

describe('progress', () => {
    it('starts at level 1 with 8 Level I feats and no XP', () => {
        const progress = emptyProgress()
        expect(progress.feats).toHaveLength(8)
        expect(progress.feats.every((feat) => feat.level === 'I')).toBe(true)
        expect(heroLevel(progress)).toBe(1)
        expect(canLevelUp(progress)).toBe(false)
    })

    it('counts XP and never goes below zero', () => {
        const progress = changeXp(withXp(2), -5)
        expect(progress.xp).toBe(0)
        expect(progress.totalXp).toBe(0)
        expect(withXp(4).totalXp).toBe(4)
    })

    it('spends 3 XP to upgrade one feat from I to II', () => {
        const progress = levelUp(withXp(4), 'hero-1', entry, 'Longbow')
        expect(progress.xp).toBe(1)
        expect(progress.totalXp).toBe(4)
        expect(progress.feats.find((feat) => feat.slot === 'hero-1')?.level).toBe('II')
        expect(progress.levelUps).toEqual([{ ...entry, slot: 'hero-1', to: 'II', name: 'Longbow' }])
        expect(heroLevel(progress)).toBe(2)
    })

    it('refuses a level up without enough XP', () => {
        const progress = withXp(2)
        expect(levelUp(progress, 'hero-0', entry, 'x')).toBe(progress)
    })

    it('upgrades to Legendary only once every feat is at Level II', () => {
        let progress = levelUp(withXp(3), 'hero-0', entry, 'x')
        progress = changeXp(progress, 3)
        expect(upgradeableFeats(progress).map((feat) => feat.slot)).not.toContain('hero-0')
        expect(levelUp(progress, 'hero-0', entry, 'x')).toBe(progress)

        const allTwo = upgradeAll(emptyProgress())
        expect(allTwo.feats.every((feat) => feat.level === 'II')).toBe(true)
        const legendary = levelUp(changeXp(allTwo, 3), 'class-2', entry, 'x')
        expect(legendary.feats.find((feat) => feat.slot === 'class-2')?.level).toBe('Legendary')
    })

    it('opens the Ultimate feat once every Level I feat is upgraded, once', () => {
        expect(canChooseUltimate(emptyProgress())).toBe(false)
        const allTwo = upgradeAll(emptyProgress())
        expect(canChooseUltimate(allTwo)).toBe(true)
        const chosen = chooseUltimate(allTwo, '  Rain of Arrows ', entry)
        expect(chosen.ultimate).toBe('Rain of Arrows')
        expect(chosen.levelUps.at(-1)).toEqual({
            ...entry,
            slot: null,
            to: 'Ultimate',
            name: 'Rain of Arrows'
        })
        expect(canChooseUltimate(chosen)).toBe(false)
        expect(heroLevel(chosen)).toBe(9)
    })

    it('names feats from the players, then the catalog, then a placeholder', () => {
        const progress = emptyProgress()
        const [heroFeat] = progress.feats
        if (!heroFeat) throw new Error('No feat')
        expect(featName(heroFeat, progress, null)).toBe('Hero feat 1')
        const renamed = renameFeat(progress, 'hero-0', 'Longbow')
        const [named] = renamed.feats
        if (!named) throw new Error('No feat')
        expect(featName(named, renamed, null)).toBe('Longbow')
        expect(renameFeat(renamed, 'hero-0', '  ').feats[0]?.customName).toBeNull()
    })

    it('takes the class from the catalog unless the players chose one', () => {
        const progress = emptyProgress()
        expect(classOf(progress, CharacterName.Maelling)).toBe('Ranger')
        expect(classOf({ ...progress, heroClass: 'Rogue' }, CharacterName.Maelling)).toBe('Rogue')
        expect(classOf(progress, null)).toBeNull()
    })
})
