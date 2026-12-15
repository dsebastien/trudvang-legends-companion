import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import { CLASS_FEATS, CLASSES } from '../data/feats'
import { STARTING_ITEMS } from '../data/items'
import type { FeatLevel, FeatSlot, Progress } from '../types'
import {
    canChooseUltimate,
    canLevelUp,
    changeXp,
    chooseUltimate,
    classOf,
    emptyProgress,
    featCard,
    featSummary,
    featName,
    heroLevel,
    levelUp,
    renameFeat,
    otherHeroesOfClass,
    ultimateCard,
    ultimateCards,
    upgradeableFeats,
    XP_PER_LEVEL
} from './progress'

const must = <T>(value: T | undefined): T => {
    if (value === undefined) throw new Error('Missing value')
    return value
}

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

    it('takes the class of an expansion hero from the roster, with no feat card in the catalog', () => {
        const progress = emptyProgress()
        expect(classOf(progress, CharacterName.Johrus)).toBe('Demon Hunter')
        expect(classOf(progress, CharacterName.Sigge)).toBe('Warlock')
        expect(classOf(progress, CharacterName.Ulf)).toBe('Warlord')
        expect(classOf(progress, CharacterName.Ulf)).toBe('Warlord')
    })

    it('gives Morkka no class until the players choose one, then counts him as that class (MU p.4)', () => {
        const progress = emptyProgress()
        expect(classOf(progress, CharacterName.Morkka)).toBeNull()
        expect(classOf({ ...progress, heroClass: 'Bard' }, CharacterName.Morkka)).toBe('Bard')
    })

    it('takes the class feats and the Ultimate feats of the class chosen for Morkka', () => {
        const chosen = { ...emptyProgress(), heroClass: 'Bard' as const }
        const bard = { ...emptyProgress(), heroClass: 'Bard' as const }
        expect(ultimateCards(chosen, CharacterName.Morkka)).toEqual(ultimateCards(bard, null))
        expect(ultimateCards(chosen, CharacterName.Morkka).length).toBeGreaterThan(0)
        expect(ultimateCards(emptyProgress(), CharacterName.Morkka)).toEqual([])
        const feat = chosen.feats.find((item) => item.slot === 'class-0')
        if (!feat) throw new Error('No class feat')
        expect(featName(feat, chosen, CharacterName.Morkka)).toBe(featName(feat, bard, null))
        expect(featName(feat, chosen, CharacterName.Morkka)).not.toBe('Class feat 1')
    })

    it('lists the other heroes who have a class', () => {
        const hero = (
            id: string,
            name: string,
            heroClass: string | null,
            template: CharacterName | null = null
        ) => ({
            id,
            name,
            template,
            progress: { ...emptyProgress(), heroClass }
        })
        const heroes = [
            hero('a', 'Ylva', 'Bard'),
            hero('b', 'Morkka', 'Bard', CharacterName.Morkka),
            hero('c', 'Volgr', null, CharacterName.Volgr)
        ]
        expect(otherHeroesOfClass(heroes, 'a', 'Bard')).toEqual(['Morkka'])
        expect(otherHeroesOfClass(heroes, 'a', 'Warrior')).toEqual(['Volgr'])
        expect(otherHeroesOfClass(heroes, 'a', 'Rogue')).toEqual([])
        expect(otherHeroesOfClass(heroes, 'a', null)).toEqual([])
    })

    it('gives a Lost Stories hero of a core class the class feats of the catalog', () => {
        const progress = emptyProgress()
        const [, , , , classFeat] = progress.feats
        if (!classFeat) throw new Error('No class feat')
        expect(featName(classFeat, progress, CharacterName.Mordhan)).toBe('Strike')
        expect(featName(classFeat, progress, CharacterName.Morkka)).toBe('Class feat 1')
        expect(ultimateCards(progress, CharacterName.Mordhan).length).toBe(2)
    })

    it('gives Johrus and a custom Demon Hunter the class feats and the Ultimate choice', () => {
        const progress = emptyProgress()
        const classFeats = progress.feats.slice(4)
        expect(classFeats.map((feat) => featName(feat, progress, CharacterName.Johrus))).toEqual([
            'Combustion',
            'Combustion',
            'Bloodlust',
            'Bloodlust'
        ])
        expect(ultimateCards(progress, CharacterName.Johrus).map((card) => card.name)).toEqual([
            'Ultimate Sacrifice by Blood',
            'Ultimate Hunting'
        ])
        const custom = { ...progress, heroClass: 'Demon Hunter' }
        expect(featName(must(custom.feats[4]), custom, null)).toBe('Combustion')
        expect(ultimateCards(custom, null)).toHaveLength(2)
        const chosen = { ...custom, ultimate: 'Ultimate Hunting' }
        expect(ultimateCard(chosen, null)?.name).toBe('Ultimate Hunting')
    })

    it('gives Luriele and a custom Sentinel the class feats and the Ultimate choice', () => {
        const progress = emptyProgress()
        const classFeats = progress.feats.slice(4)
        expect(classFeats.map((feat) => featName(feat, progress, CharacterName.Luriele))).toEqual([
            'Thrust',
            'Thrust',
            'Steadiness',
            'Steadiness'
        ])
        expect(ultimateCards(progress, CharacterName.Luriele).map((card) => card.name)).toEqual([
            'Ultimate Skillset',
            'Ultimate Whirlwind'
        ])
        const custom = { ...progress, heroClass: 'Sentinel' }
        expect(featName(must(custom.feats[4]), custom, null)).toBe('Thrust')
        expect(ultimateCards(custom, null)).toHaveLength(2)
        const chosen = { ...custom, ultimate: 'Ultimate Whirlwind' }
        expect(ultimateCard(chosen, null)?.name).toBe('Ultimate Whirlwind')
    })

    it('gives Ulf and a custom Warlord the class feats and the Ultimate choice', () => {
        const progress = emptyProgress()
        const classFeats = progress.feats.slice(4)
        expect(classFeats.map((feat) => featName(feat, progress, CharacterName.Ulf))).toEqual([
            'Combined Hit',
            'Combined Hit',
            'Safeguard',
            'Safeguard'
        ])
        expect(ultimateCards(progress, CharacterName.Ulf).map((card) => card.name)).toEqual([
            'Ultimate Combo',
            'Ultimate Preparation'
        ])
        const custom = { ...progress, heroClass: 'Warlord' }
        expect(featName(must(custom.feats[4]), custom, null)).toBe('Combined Hit')
        expect(ultimateCards(custom, null)).toHaveLength(2)
        const chosen = { ...custom, ultimate: 'Ultimate Preparation' }
        expect(ultimateCard(chosen, null)?.name).toBe('Ultimate Preparation')
    })

    it('gives Sigge and a custom Warlock the class feats and the Ultimate choice', () => {
        const progress = emptyProgress()
        const classFeats = progress.feats.slice(4)
        expect(classFeats.map((feat) => featName(feat, progress, CharacterName.Sigge))).toEqual([
            'Immolation',
            'Immolation',
            'Blood Spawn',
            'Blood Spawn'
        ])
        expect(ultimateCards(progress, CharacterName.Sigge).map((card) => card.name)).toEqual([
            'Ultimate Mutation',
            'Ultimate Battlecry'
        ])
        const custom = { ...progress, heroClass: 'Warlock' }
        expect(featName(must(custom.feats[4]), custom, null)).toBe('Immolation')
        expect(ultimateCards(custom, null)).toHaveLength(2)
        const chosen = { ...custom, ultimate: 'Ultimate Battlecry' }
        expect(ultimateCard(chosen, null)?.name).toBe('Ultimate Battlecry')
    })

    it('gives every class of the class list class feats, 2 Ultimate cards and a starting item', () => {
        for (const heroClass of CLASSES) {
            const cls = CLASS_FEATS[heroClass]
            expect(cls?.feats.every((feat) => feat !== null)).toBe(true)
            expect(cls?.feats).toHaveLength(4)
            expect(cls?.ultimates).toHaveLength(2)
            expect(STARTING_ITEMS[heroClass]).toBeDefined()
        }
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

        it('names the Level I feats of Vorkal and keeps the feats of the Dimwalker class', () => {
            const names0 = names(emptyProgress(), CharacterName.Vorkal)
            expect(names0.slice(0, 4)).toEqual([
                'Hum Along',
                'Whistle of Strength',
                'Humming Solo',
                'Whistle of Might'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Didre and keeps the feats of the Warrior class', () => {
            const names0 = names(emptyProgress(), CharacterName.Didre)
            expect(names0.slice(0, 4)).toEqual(['Blunt Strike', 'Honor', 'Embattle', 'Chain Hit'])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Hjordis and keeps the feats of the Ranger class', () => {
            const names0 = names(emptyProgress(), CharacterName.Hjordis)
            expect(names0.slice(0, 4)).toEqual([
                'Wild Senses',
                'Wild Hit',
                'Razor Strike',
                'Analytical Block'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Einar and keeps the feats of the Rogue class', () => {
            const names0 = names(emptyProgress(), CharacterName.Einar)
            expect(names0.slice(0, 4)).toEqual([
                'Opportunity Hit',
                'Weak Spot',
                'Reflection',
                'Strategic Block'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Nanna and keeps the feats of the Rogue class', () => {
            const names0 = names(emptyProgress(), CharacterName.Nanna)
            expect(names0.slice(0, 4)).toEqual([
                'Burden',
                'Thirst Strike',
                'Teeming',
                'Close Strike'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the 4 Level I hero feats of Sigge first', () => {
            expect(names(emptyProgress(), CharacterName.Sigge).slice(0, 4)).toEqual([
                'Selection',
                'Hexes Wall',
                'Dark Light',
                'Dark Power'
            ])
        })

        it('names the 4 Level I hero feats of Ulf first', () => {
            expect(names(emptyProgress(), CharacterName.Ulf).slice(0, 4)).toEqual([
                'Supply',
                'Combined Speed',
                'Synchronized Swap',
                'Leadership'
            ])
        })

        it('names the Level I feats of Lagertha and keeps the feats of the Ranger class', () => {
            const names0 = names(emptyProgress(), CharacterName.Lagertha)
            expect(names0.slice(0, 4)).toEqual([
                'Restoration',
                'Inquisition',
                'Relief',
                'Companionship'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Njord and keeps the feats of the Dimwalker class', () => {
            const names0 = names(emptyProgress(), CharacterName.Njord)
            expect(names0.slice(0, 4)).toEqual([
                'Foresight Aid',
                'Complete Aid',
                'Grace',
                'Cleanse'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Luriele', () => {
            const names0 = names(emptyProgress(), CharacterName.Luriele)
            expect(names0.slice(0, 4)).toEqual(['Iteration', 'Ease', 'Lead Up', 'Grand Defense'])
        })

        it('names the Level I feats of Omenspeaker and keeps the feats of the Bard class', () => {
            const names0 = names(emptyProgress(), CharacterName.Omenspeaker)
            expect(names0.slice(0, 4)).toEqual([
                'Improvised Sonata',
                'Fear Song',
                'Empathy',
                'Enthrall'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Ymir and keeps the feats of the Vitner Weaver class', () => {
            const names0 = names(emptyProgress(), CharacterName.Ymir)
            expect(names0.slice(0, 4)).toEqual([
                'Natural Vitner',
                'Hawk Sight',
                'Feline Swiftness',
                'Heighten Senses'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Ivor and keeps the feats of the Ranger class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Ivor)).toEqual([
                'Quiver Deflect',
                'Defensive Shot',
                'Barrier',
                'Defensive Stance',
                'Quick Shot',
                'Quick Shot',
                'Dodge',
                'Dodge'
            ])
            expect(ultimateCards(progress, CharacterName.Ivor).map((card) => card.name)).toEqual([
                'Ultimate Multi-Shot',
                'Ultimate Charged Shot'
            ])
        })

        it('names the Level I feats of Yrvvi and keeps the feats of the Ranger class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Yrvvi)).toEqual([
                'Rotting Gains',
                'Cleanse',
                'Corruptive Strike',
                'Wipe Strike',
                'Quick Shot',
                'Quick Shot',
                'Dodge',
                'Dodge'
            ])
            expect(ultimateCards(progress, CharacterName.Yrvvi).map((card) => card.name)).toEqual([
                'Ultimate Multi-Shot',
                'Ultimate Charged Shot'
            ])
        })

        it('names the Level I feats of Valvoja and keeps the feats of the Dimwalker class', () => {
            const names0 = names(emptyProgress(), CharacterName.Valvoja)
            expect(names0.slice(0, 4)).toEqual(['Nature Charge', 'Mire', 'Foresee', 'Mold Strike'])
            expect(names0).toHaveLength(8)
            expect(names0.slice(4)).not.toContain('Mire')
        })

        it('names the Level I feats of Jharuk and keeps the feats of the Warrior class', () => {
            const names0 = names(emptyProgress(), CharacterName.Jharuk)
            expect(names0.slice(0, 4)).toEqual([
                'Slowdown',
                'Switch Stance',
                'Preemptive Hit',
                'Frozen Block'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Alteric and keeps the feats of the Bard class', () => {
            const names0 = names(emptyProgress(), CharacterName.Alteric)
            expect(names0.slice(0, 4)).toEqual(['Knowledge', 'Heat Song', 'Awaken', 'Glass Wall'])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Johrus and keeps the feats of the Demon Hunter class', () => {
            const names0 = names(emptyProgress(), CharacterName.Johrus)
            expect(names0.slice(0, 4)).toEqual([
                'Demonic Flare',
                'Demonic Dance',
                'Punitive Flame',
                'Wrath'
            ])
        })

        it('names the Level I feats of Dorvid and keeps the feats of the Bard class', () => {
            const names0 = names(emptyProgress(), CharacterName.Dorvid)
            expect(names0.slice(0, 4)).toEqual([
                'Vitner Transfer',
                'Enemy Charm',
                'Defensive Swap',
                'Hold'
            ])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Morkka with no class, and keeps the class feats once chosen', () => {
            const hero = ['Improvement', 'Accurate Blow', 'Growth', 'Protection']
            const before = names(emptyProgress(), CharacterName.Morkka)
            expect(before.slice(0, 4)).toEqual(hero)
            expect(before.slice(4)).toEqual([1, 2, 3, 4].map((n) => `Class feat ${n}`))
            const chosen = { ...emptyProgress(), heroClass: 'Bard' as const }
            const withClass = names(chosen, CharacterName.Morkka)
            expect(withClass.slice(0, 4)).toEqual(hero)
            expect(withClass).toHaveLength(8)
        })

        it('names the Level I feats of Yollannii and keeps the Vitner Weaver class feats', () => {
            const names0 = names(emptyProgress(), CharacterName.Yollannii)
            expect(names0.slice(0, 4)).toEqual(['True Strike', 'Dispel', 'Clairvoyance', 'Bolt'])
            expect(names0).toHaveLength(8)
        })

        it('names the Level I feats of Snorri and keeps the feats of the Rogue class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Snorri)).toEqual([
                'Manipulate',
                'Bloodlust',
                'Advantage',
                'Frenzy Strike',
                'Jump',
                'Jump',
                'Great Strike',
                'Great Strike'
            ])
            expect(ultimateCards(progress, CharacterName.Snorri).map((card) => card.name)).toEqual([
                'Ultimate Uppercut',
                'Ultimate Shiv'
            ])
        })

        it('names the Level I feats of Agnarbork and keeps the feats of the Rogue class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Agnarbork)).toEqual([
                'Selection',
                'Weakness Strike',
                'Resting Mind',
                'Chamber Dream',
                'Jump',
                'Jump',
                'Great Strike',
                'Great Strike'
            ])
            expect(
                ultimateCards(progress, CharacterName.Agnarbork).map((card) => card.name)
            ).toEqual(['Ultimate Uppercut', 'Ultimate Shiv'])
        })

        it('names the Level I feats of Ketil and keeps the feats of the Dimwalker class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Ketil)).toEqual([
                'Drive',
                'Fire Strike',
                'Recharge',
                'Gloom',
                'Healing Flood',
                'Healing Flood',
                'Soul Shatter',
                'Soul Shatter'
            ])
            expect(ultimateCards(progress, CharacterName.Ketil).map((card) => card.name)).toEqual([
                'Ultimate Healing Nova',
                'Ultimate Discharge'
            ])
        })

        it('names the Level I feats of Iona and keeps the feats of the Vitner Weaver class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Iona)).toEqual([
                'Water Barrier',
                'Untouchable',
                'Vitner Charge',
                'Discharge',
                'Vitner Blast',
                'Vitner Blast',
                'Mud Wall',
                'Mud Wall'
            ])
            expect(ultimateCards(progress, CharacterName.Iona).map((card) => card.name)).toEqual([
                'Ultimate Sustain',
                'Ultimate Invigoration'
            ])
        })

        it('names the Level I feats of Dora and keeps the feats of the Bard class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Dora)).toEqual([
                'Stance Swap',
                'Squeal Attack',
                'Shriek Block',
                'Duet',
                'Strike',
                'Strike',
                'Battle Chant',
                'Battle Chant'
            ])
            expect(ultimateCards(progress, CharacterName.Dora).map((card) => card.name)).toEqual([
                'Ultimate Sonata',
                'Ultimate Resting Song'
            ])
        })

        it('names the Level I feats of Tolgjar and keeps the feats of the Vitner Weaver', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Tolgjar)).toEqual([
                'Offense',
                'Hysterical Attack',
                'Outrage',
                'Vitner Punch',
                'Vitner Blast',
                'Vitner Blast',
                'Mud Wall',
                'Mud Wall'
            ])
            expect(ultimateCards(progress, CharacterName.Tolgjar).map((card) => card.name)).toEqual(
                ['Ultimate Sustain', 'Ultimate Invigoration']
            )
        })

        it('names the Level I feats of Mell and keeps the feats of the Warrior class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Mell)).toEqual([
                'Diplomatic',
                'Intimidation',
                'Influence',
                'Gust Strike',
                'Crush',
                'Crush',
                'Defense',
                'Defense'
            ])
            expect(ultimateCards(progress, CharacterName.Mell).map((card) => card.name)).toEqual([
                'Ultimate Charged Strike',
                'Ultimate Charged Block'
            ])
        })

        it('names the Level I feats of Mordhan and keeps the feats of the Bard class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Mordhan)).toEqual([
                'Command',
                'Brave Song',
                'Shuffle',
                'Bounce',
                'Strike',
                'Strike',
                'Battle Chant',
                'Battle Chant'
            ])
            expect(ultimateCards(progress, CharacterName.Mordhan).map((card) => card.name)).toEqual(
                ['Ultimate Sonata', 'Ultimate Resting Song']
            )
        })

        it('names the Level I feats of Hjalmar and keeps the feats of the Warrior class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Hjalmar)).toEqual([
                'Inner Force',
                'Reaction',
                'Preparation',
                'Interruptive Strike',
                'Crush',
                'Crush',
                'Defense',
                'Defense'
            ])
            expect(ultimateCards(progress, CharacterName.Hjalmar).map((card) => card.name)).toEqual(
                ['Ultimate Charged Strike', 'Ultimate Charged Block']
            )
        })

        it('names the Level I feats of Waldkarl and keeps the feats of the Warrior class', () => {
            const progress = emptyProgress()
            expect(names(progress, CharacterName.Waldkarl)).toEqual([
                'Double Hit',
                'Blood Thirst',
                'Swirl Strike',
                'Multi Block',
                'Crush',
                'Crush',
                'Defense',
                'Defense'
            ])
            expect(
                ultimateCards(progress, CharacterName.Waldkarl).map((card) => card.name)
            ).toEqual(['Ultimate Charged Strike', 'Ultimate Charged Block'])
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
                slots: [[Water], [Earth, Water]],
                values: { damage: 2, per: 'health lost', max: 3 }
            })
            expect(card('class-3', CharacterName.Volgr)).toEqual({
                name: 'Defense',
                type: 'Block',
                slots: [[Earth], [Earth, Fire]],
                values: { block: 2, effects: ['If all damage is blocked: gain 1 Chronicle point'] }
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
            expect(names(progress, null)).toEqual([
                'Hero feat 1',
                'Hero feat 2',
                'Hero feat 3',
                'Hero feat 4',
                'Class feat 1',
                'Class feat 2',
                'Class feat 3',
                'Class feat 4'
            ])
            expect(progress.feats.map((feat) => featCard(feat, progress, null))).toEqual(
                Array(8).fill(null)
            )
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
                slots: [[Water], [Earth]],
                values: { effects: ['Gain 1 positive attack token and 1 negative defense token'] }
            })
            expect(featName(second, progress, CharacterName.Maelling)).toBe('Longbow')
            expect(featCard(second, progress, CharacterName.Maelling)).toBeNull()
        })

        it('finds the card of a typed name that carries the printed level', () => {
            const focus = {
                name: 'Focus',
                type: 'Skill',
                slots: [[Water], [Earth]],
                values: { effects: ['Gain 1 positive attack token and 1 negative defense token'] }
            }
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

        it('gives the card of the current level: Level II, Legendary, with 3 slots and values', () => {
            const at = (level: FeatLevel, template: CharacterName, slot: FeatSlot) => {
                const base = emptyProgress()
                const progress = {
                    ...base,
                    feats: base.feats.map((feat) => ({ ...feat, level }))
                }
                const feat = progress.feats.find((item) => item.slot === slot)
                if (!feat) throw new Error('No feat')
                return featCard(feat, progress, template)
            }
            // The name of the feat stays the one of Level I.
            const upgraded = levelUp(withXp(3), 'hero-0', entry, 'Shield Bash')
            const [first] = upgraded.feats
            if (!first) throw new Error('No feat')
            expect(featName(first, upgraded, CharacterName.Volgr)).toBe('Shield Bash')
            expect(featCard(first, upgraded, CharacterName.Volgr)).toEqual({
                name: 'Shield Bash II',
                type: 'Attack',
                slots: [
                    [Fire, Water],
                    [Fire, Water]
                ],
                values: {
                    effects: [
                        'Damage = the amount blocked by 1 feat card',
                        '2 Chronicle points: use again'
                    ]
                }
            })
            expect(at('II', CharacterName.Volgr, 'hero-2')?.values).toEqual({ block: 2, thorns: 3 })
            expect(at('Legendary', CharacterName.Volgr, 'hero-2')).toEqual({
                name: 'Legendary Parry',
                type: 'Block',
                slots: [[Wind], [Earth]],
                values: { block: 3, thorns: 5 }
            })
            // 3 slots, and a changed slot type (Legendary Mighty Shot).
            expect(at('Legendary', CharacterName.Maelling, 'hero-0')?.slots).toEqual([
                [Earth, Wind],
                [Earth, Wind],
                [Earth, Wind]
            ])
            expect(at('Legendary', CharacterName.Volgr, 'class-3')?.slots).toHaveLength(3)
            expect(at('Legendary', CharacterName.Felerion, 'hero-2')?.slots).toEqual([
                [Wind],
                [Earth, Wind]
            ])
            // The Bard class, for any hero of the class.
            expect(at('II', CharacterName.Felerion, 'class-0')).toEqual({
                name: 'Strike II',
                type: 'Attack',
                slots: [[Fire], [Fire, Wind]],
                values: { damage: 4, effects: ['Any hero discards 1 negative status token'] }
            })
        })

        it('finds the card of a typed name at the level of the feat', () => {
            const typed = renameFeat(emptyProgress(), 'hero-2', 'Parry')
            const leveled = {
                ...typed,
                feats: typed.feats.map((feat) =>
                    feat.slot === 'hero-2' ? { ...feat, level: 'II' as const } : feat
                )
            }
            const feat = leveled.feats[2]
            if (!feat) throw new Error('No feat')
            expect(featCard(feat, leveled, CharacterName.Volgr)?.name).toBe('Parry II')
            expect(featName(feat, leveled, CharacterName.Volgr)).toBe('Parry')
        })

        it('holds the Ultimate cards of the 6 classes', () => {
            const progress = emptyProgress()
            expect(ultimateCards(progress, CharacterName.Volgr).map((card) => card.name)).toEqual([
                'Ultimate Charged Strike',
                'Ultimate Charged Block'
            ])
            expect(ultimateCards(progress, CharacterName.Maelling)[1]).toEqual({
                name: 'Ultimate Charged Shot',
                type: 'Attack',
                slots: [
                    [Earth, Water],
                    [Earth, Water],
                    [Earth, Water]
                ],
                values: {
                    damage: 6,
                    fast: true,
                    inChoice: true,
                    effects: [
                        '1 Chronicle point per Earth rune',
                        'Or 2 Chronicle points, or 3 Earth runes: Fast, 6 damage'
                    ]
                }
            })
            expect(ultimateCards(progress, CharacterName.Felerion)[0]?.type).toBe('Skill')
            expect(ultimateCards(progress, null)).toEqual([])
            // The card of the Ultimate the hero took, found by name; a typed name has none.
            const taken = { ...progress, ultimate: 'Ultimate Charged Block' }
            expect(ultimateCard(taken, CharacterName.Volgr)?.values).toMatchObject({
                block: 5,
                inChoice: true
            })
            expect(
                ultimateCard({ ...progress, ultimate: 'Charged Strike' }, CharacterName.Volgr)
            ).not.toBeNull()
            expect(
                ultimateCard({ ...progress, ultimate: 'Rain of Arrows' }, CharacterName.Volgr)
            ).toBeNull()
        })
    })

    it('sums up the feats and the XP on one line, for the folded panel', () => {
        expect(featSummary(emptyProgress())).toBe('8 feats · 0 XP')
        const one = levelUp(withXp(5), 'hero-0', entry, 'hero-0')
        expect(featSummary(one)).toBe('8 feats · 1 at II · 2 XP')
        const legend = levelUp(changeXp(upgradeAll(emptyProgress()), 3), 'hero-1', entry, 'hero-1')
        expect(featSummary(legend)).toBe('8 feats · 7 at II · 1 Legendary · 0 XP')
    })
})
