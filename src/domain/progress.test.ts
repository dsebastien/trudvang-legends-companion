import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import type { Progress } from '../types'
import {
    canChooseUltimate,
    canLevelUp,
    changeXp,
    chooseUltimate,
    classOf,
    emptyProgress,
    featCard,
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

    describe('feat catalog', () => {
        const { Earth, Fire, Water, Wind } = RuneType
        const names = (progress: Progress, template: CharacterName | null) =>
            progress.feats.map((feat) => featName(feat, progress, template))

        it('names the Level I feats of Volgr and of the Warrior class', () => {
            expect(names(emptyProgress(), CharacterName.Volgr)).toEqual([
                'Shield Bash',
                'Sacrifice',
                'Parry',
                'Shieldwall',
                'Crush',
                'Crush',
                'Defense',
                'Defense'
            ])
        })

        it('names the Level I feats of Maelling and of the Ranger class', () => {
            expect(names(emptyProgress(), CharacterName.Maelling)).toEqual([
                'Mighty Shot',
                'Tracking',
                'Crippling Shot',
                'Focus',
                'Quick Shot',
                'Quick Shot',
                'Dodge',
                'Dodge'
            ])
        })

        it('gives the type and the rune slots of a Level I feat, dual slots included', () => {
            const progress = emptyProgress()
            const card = (slot: string, template: CharacterName) => {
                const feat = progress.feats.find((item) => item.slot === slot)
                if (!feat) throw new Error('No feat')
                return featCard(feat, progress, template)
            }
            expect(card('hero-1', CharacterName.Volgr)).toEqual({
                name: 'Sacrifice',
                type: 'Attack',
                slots: [[Water], [Earth, Water]]
            })
            expect(card('hero-2', CharacterName.Volgr)).toEqual({
                name: 'Parry',
                type: 'Block',
                slots: [[Wind], [Earth]]
            })
            expect(card('hero-0', CharacterName.Maelling)).toEqual({
                name: 'Mighty Shot',
                type: 'Skill',
                slots: [[Earth], [Earth, Wind]]
            })
            expect(card('class-3', CharacterName.Volgr)).toEqual({
                name: 'Defense',
                type: 'Block',
                slots: [[Earth], [Earth, Fire]]
            })
            expect(card('class-0', CharacterName.Maelling)).toEqual({
                name: 'Quick Shot',
                type: 'Attack',
                slots: [[Earth], [Fire]]
            })
        })

        it('fills the class slots of any hero of the class, a custom hero included', () => {
            const ranger = { ...emptyProgress(), heroClass: 'Ranger' }
            expect(names(ranger, null)).toEqual([
                'Hero feat 1',
                'Hero feat 2',
                'Hero feat 3',
                'Hero feat 4',
                'Quick Shot',
                'Quick Shot',
                'Dodge',
                'Dodge'
            ])
            const warrior = { ...emptyProgress(), heroClass: 'Warrior' }
            expect(names(warrior, CharacterName.Briya).slice(4)).toEqual([
                'Crush',
                'Crush',
                'Defense',
                'Defense'
            ])
        })

        it('keeps the placeholders for heroes and classes with no data', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Briya)).toEqual([
                'Hero feat 1',
                'Hero feat 2',
                'Hero feat 3',
                'Hero feat 4',
                'Class feat 1',
                'Class feat 2',
                'Class feat 3',
                'Class feat 4'
            ])
            expect(
                progress.feats.map((feat) => featCard(feat, progress, CharacterName.Briya))
            ).toEqual(Array(8).fill(null))
        })

        it('lets a typed name win and finds its card in the catalog of the hero', () => {
            let progress = renameFeat(emptyProgress(), 'hero-0', 'focus')
            progress = renameFeat(progress, 'hero-1', 'Longbow')
            const [first, second] = progress.feats
            if (!first || !second) throw new Error('No feat')
            expect(featName(first, progress, CharacterName.Maelling)).toBe('focus')
            expect(featCard(first, progress, CharacterName.Maelling)).toEqual({
                name: 'Focus',
                type: 'Skill',
                slots: [[Water], [Earth]]
            })
            expect(featName(second, progress, CharacterName.Maelling)).toBe('Longbow')
            expect(featCard(second, progress, CharacterName.Maelling)).toBeNull()
        })

        it('finds the card of a typed name that carries the printed level', () => {
            const focus = { name: 'Focus', type: 'Skill', slots: [[Water], [Earth]] }
            for (const typed of ['Focus I', 'focus ii', 'Focus Legendary ']) {
                const progress = renameFeat(emptyProgress(), 'hero-2', typed)
                const feat = progress.feats[2]
                if (!feat) throw new Error('No feat')
                expect(featCard(feat, progress, CharacterName.Maelling)).toEqual(focus)
            }
            const progress = renameFeat(emptyProgress(), 'hero-2', 'Focusi')
            const feat = progress.feats[2]
            if (!feat) throw new Error('No feat')
            expect(featCard(feat, progress, CharacterName.Maelling)).toBeNull()
        })

        it('keeps the name of an upgraded feat but gives no Level I slots for it', () => {
            const progress = levelUp(withXp(3), 'hero-0', entry, 'Shield Bash')
            const [feat] = progress.feats
            if (!feat) throw new Error('No feat')
            expect(featName(feat, progress, CharacterName.Volgr)).toBe('Shield Bash')
            expect(featCard(feat, progress, CharacterName.Volgr)).toBeNull()
        })
    })
})
