import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import type { FeatCardId, FeatDeck, HeroPlanning, Progress } from '../types'
import { featFillChance, newPlanning } from './combat'
import {
    canPickMore,
    chooseFeats,
    discardFeats,
    drawFeats,
    FEAT_HAND_SIZE,
    featCardView,
    fullFeatDeck,
    handFeats,
    heroFeatCards,
    isFullFeatDeck,
    pickLimit,
    syncFeatDeck,
    togglePickedFeat
} from './feat-deck'
import { emptyProgress } from './progress'

const EIGHT: FeatCardId[] = [
    'hero-0',
    'hero-1',
    'hero-2',
    'hero-3',
    'class-0',
    'class-1',
    'class-2',
    'class-3'
]

const withUltimate = (): Progress => ({ ...emptyProgress(), ultimate: 'Rain of Arrows' })

/** A random source that returns the numbers given, in turn. */
const sequence =
    (...values: number[]) =>
    () =>
        values.shift() ?? 0

const pickPlanning = (cards: FeatCardId[] = [], extraFeats = 0): HeroPlanning => ({
    ...newPlanning('hero'),
    featMode: 'pick',
    featCards: cards,
    extraFeats
})

describe('feat deck', () => {
    it('holds the 8 feats of the hero, and the Ultimate feat once taken (R p.32)', () => {
        expect(heroFeatCards(emptyProgress())).toEqual(EIGHT)
        expect(heroFeatCards(withUltimate())).toEqual([...EIGHT, 'ultimate'])
        expect(fullFeatDeck(emptyProgress())).toEqual({ deck: EIGHT, discard: [] })
        expect(FEAT_HAND_SIZE).toBe(4)
    })

    it('chooses cards at random from the deck pile only while it holds enough', () => {
        const deck: FeatDeck = { deck: ['hero-0', 'hero-1', 'class-0'], discard: ['class-1'] }
        // 0 takes the first card left, 0.99 the last one.
        expect(chooseFeats(deck, 2, sequence(0.99, 0))).toEqual(['class-0', 'hero-0'])
        expect(chooseFeats(deck, 3, sequence(0, 0, 0))).toEqual(['hero-0', 'hero-1', 'class-0'])
    })

    it('takes the whole deck pile, then the rest from the discard pile, when the deck runs out (R p.25)', () => {
        const deck: FeatDeck = { deck: ['hero-0'], discard: ['class-1', 'class-2', 'class-3'] }
        const chosen = chooseFeats(deck, 4, sequence(0, 0.99, 0))
        expect(chosen).toEqual(['hero-0', 'class-1', 'class-3', 'class-2'])
        // Fewer cards than wanted in both piles: every card.
        expect(chooseFeats({ deck: ['hero-0'], discard: [] }, 4)).toEqual(['hero-0'])
    })

    it('draws chosen cards out of the deck pile', () => {
        const deck: FeatDeck = { deck: ['hero-0', 'hero-1', 'class-0'], discard: ['class-1'] }
        expect(drawFeats(deck, ['class-0', 'hero-0'])).toEqual({
            deck: ['hero-1'],
            discard: ['class-1']
        })
    })

    it('moves the discard pile into the deck when the deck pile runs out (R p.25)', () => {
        const deck: FeatDeck = { deck: ['hero-0'], discard: ['class-1', 'class-2', 'class-3'] }
        expect(drawFeats(deck, ['hero-0', 'class-3', 'class-1'])).toEqual({
            deck: ['class-2'],
            discard: []
        })
    })

    it('refuses cards that the rules cannot draw', () => {
        const deck: FeatDeck = { deck: ['hero-0', 'hero-1'], discard: ['class-1'] }
        // A card of the discard pile while the deck pile still holds enough.
        expect(drawFeats(deck, ['class-1'])).toBeNull()
        // The deck runs out, but a card of the deck pile is not among the cards drawn.
        expect(drawFeats(deck, ['hero-0', 'class-1', 'class-1'])).toBeNull()
        // A card in neither pile, or the same card twice.
        expect(drawFeats(deck, ['class-3'])).toBeNull()
        expect(drawFeats(deck, ['hero-0', 'hero-0'])).toBeNull()
    })

    it('puts drawn cards in the discard pile at the end of a combat (R p.27)', () => {
        expect(discardFeats({ deck: ['hero-0'], discard: ['class-1'] }, ['hero-2'])).toEqual({
            deck: ['hero-0'],
            discard: ['class-1', 'hero-2']
        })
    })

    it('says when every card of the hero is in the deck pile', () => {
        expect(isFullFeatDeck(fullFeatDeck(emptyProgress()), emptyProgress())).toBe(true)
        expect(isFullFeatDeck({ deck: ['hero-0'], discard: [] }, emptyProgress())).toBe(false)
        // The Ultimate feat joins the deck when the hero takes it.
        expect(isFullFeatDeck(fullFeatDeck(emptyProgress()), withUltimate())).toBe(false)
        expect(isFullFeatDeck({ deck: [...EIGHT].reverse(), discard: [] }, emptyProgress())).toBe(
            true
        )
    })

    it('adds the Ultimate feat and any missing card to the deck pile, and drops the unknown ones', () => {
        const progress = withUltimate()
        const deck: FeatDeck = {
            deck: ['hero-0', 'hero-0', 'class-0'],
            discard: ['hero-1', 'class-0']
        }
        // The cards in hand stay out of both piles.
        expect(syncFeatDeck(deck, progress, ['hero-2', 'hero-3'])).toEqual({
            deck: ['hero-0', 'class-0', 'class-1', 'class-2', 'class-3', 'ultimate'],
            discard: ['hero-1']
        })
        // No Ultimate feat: the card leaves the piles.
        expect(
            syncFeatDeck({ deck: [...EIGHT, 'ultimate'], discard: [] }, emptyProgress(), [])
        ).toEqual({ deck: EIGHT, discard: [] })
        // A card the hero does not have makes room for the missing one.
        expect(
            syncFeatDeck(
                { deck: [...EIGHT.slice(0, 7), 'ultimate'], discard: [] },
                emptyProgress(),
                []
            )
        ).toEqual({ deck: EIGHT, discard: [] })
        // A deck that is right stays the same object.
        const right = fullFeatDeck(emptyProgress())
        expect(syncFeatDeck(right, emptyProgress(), [])).toBe(right)
    })

    it('picks up to 4 cards of the hero, more with extra feats, and unpicks with a second tap', () => {
        const progress = emptyProgress()
        let planning = pickPlanning()
        for (const card of ['hero-0', 'hero-1', 'class-0', 'class-1'] as const)
            planning = togglePickedFeat(planning, card, progress)
        expect(planning.featCards).toEqual(['hero-0', 'hero-1', 'class-0', 'class-1'])
        expect(pickLimit(planning)).toBe(4)
        // A fifth card waits for an extra feat.
        expect(togglePickedFeat(planning, 'class-2', progress)).toBe(planning)
        const more = { ...planning, extraFeats: 1 }
        expect(pickLimit(more)).toBe(5)
        expect(togglePickedFeat(more, 'class-2', progress).featCards).toHaveLength(5)
        // A tap on a picked card unpicks it.
        expect(togglePickedFeat(planning, 'hero-1', progress).featCards).toEqual([
            'hero-0',
            'class-0',
            'class-1'
        ])
        // The Ultimate feat only once the hero has it; never in the draw mode.
        expect(togglePickedFeat(pickPlanning(), 'ultimate', progress).featCards).toEqual([])
        expect(togglePickedFeat(pickPlanning(), 'ultimate', withUltimate()).featCards).toEqual([
            'ultimate'
        ])
        const drawn = { ...pickPlanning(['hero-0']), featMode: 'draw' as const }
        expect(togglePickedFeat(drawn, 'hero-0', progress)).toBe(drawn)
    })

    it('lets the players pick 1 more card only while some card of the hero is left', () => {
        expect(canPickMore(pickPlanning([], 3), emptyProgress())).toBe(true)
        expect(canPickMore(pickPlanning([], 4), emptyProgress())).toBe(false)
        // The Ultimate feat is a ninth card.
        expect(canPickMore(pickPlanning([], 4), withUltimate())).toBe(true)
        expect(canPickMore(pickPlanning([], 5), withUltimate())).toBe(false)
    })

    it('shows a card with the name, type and rune slots of the catalog, at its level', () => {
        const progress = emptyProgress()
        expect(featCardView('hero-0', progress, CharacterName.Maelling)).toEqual({
            id: 'hero-0',
            name: 'Mighty Shot',
            level: 'I',
            card: {
                name: 'Mighty Shot',
                type: 'Skill',
                slots: [[RuneType.Earth], [RuneType.Earth, RuneType.Wind]],
                values: {
                    effects: [
                        '1 Attack loses Fast: +3 damage',
                        'Or 2 Chronicle points: 1 Attack +3 damage'
                    ]
                }
            }
        })
        // A typed name wins; a card with no catalog data shows its name only.
        const typed: Progress = {
            ...progress,
            feats: progress.feats.map((feat) =>
                feat.slot === 'hero-0' ? { ...feat, customName: 'Longbow' } : feat
            )
        }
        expect(featCardView('hero-0', typed, CharacterName.Lydana)).toEqual({
            id: 'hero-0',
            name: 'Longbow',
            level: 'I',
            card: null
        })
        expect(featCardView('ultimate', withUltimate(), CharacterName.Maelling)).toEqual({
            id: 'ultimate',
            name: 'Rain of Arrows',
            level: 'Ultimate',
            card: null
        })
    })

    it('shows the card at the level of the feat, and the Ultimate card with its 3 slots', () => {
        const { Earth, Fire, Wind } = RuneType
        const progress = emptyProgress()
        const leveled: Progress = {
            ...progress,
            ultimate: 'Ultimate Multi-Shot',
            feats: progress.feats.map((feat) =>
                feat.slot === 'hero-0' ? { ...feat, level: 'Legendary' as const } : feat
            )
        }
        const view = featCardView('hero-0', leveled, CharacterName.Maelling)
        expect(view.level).toBe('Legendary')
        expect(view.card?.name).toBe('Legendary Mighty Shot')
        expect(view.card?.slots).toHaveLength(3)
        expect(featCardView('ultimate', leveled, CharacterName.Maelling).card?.slots).toEqual([
            [Earth, Fire],
            [Earth, Fire],
            [Earth, Fire]
        ])
        // The odds per card: 3 slots need all 3 runes of one draw to fit.
        const [mighty, ultimate] = handFeats(
            pickPlanning(['hero-0', 'ultimate']),
            leveled,
            CharacterName.Maelling
        )
        if (!mighty || !ultimate) throw new Error('No card in hand')
        expect(featFillChance([Earth, Wind, Wind, Earth], pickPlanning([]), mighty)).toBe(1)
        expect(featFillChance([Earth, Wind, Wind, Fire], pickPlanning([]), mighty)).toBeCloseTo(
            0.25
        )
        expect(featFillChance([Fire, Earth, Fire, Wind], pickPlanning([]), ultimate)).toBeCloseTo(
            0.25
        )
        expect(
            handFeats(pickPlanning(['hero-0', 'ultimate']), leveled, CharacterName.Maelling)
        ).toEqual([
            {
                id: 'hero-0',
                slots: [
                    [Earth, Wind],
                    [Earth, Wind],
                    [Earth, Wind]
                ]
            },
            {
                id: 'ultimate',
                slots: [
                    [Earth, Fire],
                    [Earth, Fire],
                    [Earth, Fire]
                ]
            }
        ])
    })

    it('gives the cards in hand with their rune slots, or none for a card with no slot data', () => {
        const typed: Progress = {
            ...emptyProgress(),
            feats: emptyProgress().feats.map((feat) =>
                feat.slot === 'hero-1' ? { ...feat, customName: 'Kick' } : feat
            )
        }
        const { Earth, Wind } = RuneType
        expect(handFeats(pickPlanning(['hero-2', 'hero-1']), typed, CharacterName.Volgr)).toEqual([
            { id: 'hero-2', slots: [[Wind], [Earth]] },
            { id: 'hero-1', slots: null }
        ])
    })

    it('stores the level of a picked card, and a card in hand keeps it after a level up', () => {
        const progress = emptyProgress()
        const levelTwo: Progress = {
            ...progress,
            feats: progress.feats.map((feat) =>
                feat.slot === 'hero-2' ? { ...feat, level: 'II' as const } : feat
            )
        }
        const picked = togglePickedFeat(pickPlanning([]), 'hero-2', levelTwo)
        expect(picked.featLevels).toEqual({ 'hero-2': 'II' })
        // The feat reaches Legendary while the card is in hand: the card keeps Level II.
        const legendary: Progress = {
            ...levelTwo,
            feats: levelTwo.feats.map((feat) =>
                feat.slot === 'hero-2' ? { ...feat, level: 'Legendary' as const } : feat
            )
        }
        const view = featCardView(
            'hero-2',
            legendary,
            CharacterName.Volgr,
            picked.featLevels?.['hero-2']
        )
        expect(view.level).toBe('II')
        expect(view.card?.name).toBe('Parry II')
        // Without a stored level, the current level applies.
        expect(featCardView('hero-2', legendary, CharacterName.Volgr).card?.name).toBe(
            'Legendary Parry'
        )
        // Putting the card back drops its level.
        expect(togglePickedFeat(picked, 'hero-2', legendary).featLevels).toEqual({})
    })

    it('keeps a picked card that holds a rune, or while runes wait to be placed', () => {
        const progress = emptyProgress()
        const rune = { type: RuneType.Wind, group: 1 }
        const holding: HeroPlanning = {
            ...pickPlanning(['hero-2', 'class-0']),
            groups: 1,
            onFeats: [{ ...rune, on: { card: 'hero-2', slot: 0 } }]
        }
        expect(togglePickedFeat(holding, 'hero-2', progress)).toBe(holding)
        expect(togglePickedFeat(holding, 'class-0', progress).featCards).toEqual(['hero-2'])
        const waiting: HeroPlanning = { ...pickPlanning(['hero-2']), groups: 1, toPlace: [rune] }
        expect(togglePickedFeat(waiting, 'hero-2', progress)).toBe(waiting)
        // A new card only adds free slots: it may come while runes wait.
        expect(togglePickedFeat(waiting, 'hero-0', progress).featCards).toEqual([
            'hero-2',
            'hero-0'
        ])
    })
})
