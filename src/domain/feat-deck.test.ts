import { describe, expect, it } from 'vitest'
import { CharacterName, RuneType } from '../enums'
import type { FeatCardId, FeatDeck, HeroPlanning, Progress } from '../types'
import { exhaustInPlanning, featFillChance, newPlanning, placeGroup } from './combat'
import {
    canPickMore,
    chooseFeats,
    discardFeatCard,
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
import type { HandFeat } from './rune-slots'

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

    describe('discard from the hand (WM p.5)', () => {
        const { Earth, Fire, Water, Wind } = RuneType
        const deck: FeatDeck = { deck: ['hero-2', 'hero-3'], discard: ['class-2'] }
        // hero-0 is active (both slots hold runes), hero-1 holds 1 rune, class-0 holds none.
        const table = (featMode: 'draw' | 'pick'): HeroPlanning => ({
            ...newPlanning('hero', featMode, ['hero-0', 'hero-1', 'class-0']),
            groups: 2,
            featLevels: { 'hero-0': 'II', 'hero-1': 'I', 'class-0': 'I' },
            onFeats: [
                { type: Earth, group: 1, on: { card: 'hero-0', slot: 0 } },
                { type: Fire, group: 1, on: { card: 'hero-1', slot: 0 } },
                { type: Wind, group: 2, on: { card: 'hero-0', slot: 1 } }
            ],
            missTrack: [{ type: Water, group: 2 }]
        })
        const feats: HandFeat[] = [
            { id: 'hero-0', slots: [[Earth], [Wind]] },
            { id: 'hero-1', slots: [[Fire], [Water]] },
            { id: 'class-0', slots: [[Water]] }
        ]

        it('puts a card drawn in the app in the discard pile of the deck, with no rune', () => {
            const result = discardFeatCard(table('draw'), deck, 'class-0')
            expect(result?.featDeck).toEqual({
                deck: ['hero-2', 'hero-3'],
                discard: ['class-2', 'class-0']
            })
            expect(result?.planning.featCards).toEqual(['hero-0', 'hero-1'])
            expect(result?.planning.discarded).toEqual([{ card: 'class-0', runes: [], level: 'I' }])
            expect(result?.planning.onFeats).toEqual(table('draw').onFeats)
        })

        it('takes an active card out of the hand, with the runes on its slots kept out of the bag', () => {
            const result = discardFeatCard(table('draw'), deck, 'hero-0')
            if (!result) throw new Error('The discard was refused')
            const { planning } = result
            expect(planning.featCards).toEqual(['hero-1', 'class-0'])
            expect(planning.featLevels).toEqual({ 'hero-1': 'I', 'class-0': 'I' })
            expect(planning.discarded).toEqual([
                { card: 'hero-0', runes: [Earth, Wind], level: 'II' }
            ])
            // The runes leave the slots: no card in hand holds them, nothing counts them.
            expect(planning.onFeats).toEqual([
                { type: Fire, group: 1, on: { card: 'hero-1', slot: 0 } }
            ])
            // The next draw keeps them out of the bag: the bag still has them as drawn.
            const bag = {
                inBag: [Water, Fire, Earth],
                drawn: [Earth, Fire, Wind, Water],
                mode: 'draw' as const
            }
            const next = placeGroup(bag, planning, [Water], feats.slice(1))
            expect([...next.bag.drawn].sort()).toEqual([Earth, Fire, Wind, Water, Water].sort())
            expect(next.bag.inBag).toEqual([Fire, Earth])
        })

        it('takes a card with some runes out of the hand in pick mode, and leaves the deck alone', () => {
            const result = discardFeatCard(table('pick'), deck, 'hero-1')
            expect(result?.featDeck).toBe(deck)
            expect(result?.planning.featCards).toEqual(['hero-0', 'class-0'])
            expect(result?.planning.discarded).toEqual([
                { card: 'hero-1', runes: [Fire], level: 'I' }
            ])
        })

        it('keeps the runes of a discarded card out of the bag at an exhaust', () => {
            const result = discardFeatCard(table('draw'), deck, 'hero-0')
            if (!result) throw new Error('The discard was refused')
            const hero = {
                exhausted: false,
                bag: { inBag: [], drawn: [Earth, Fire, Wind, Water], mode: 'draw' as const }
            }
            const exhausted = exhaustInPlanning(hero, result.planning)
            // Only the Water rune of the last group on the table returns, not the Wind rune of hero-0.
            expect(exhausted?.returned).toEqual([Water])
            expect([...(exhausted?.hero.bag.drawn ?? [])].sort()).toEqual(
                [Earth, Fire, Wind].sort()
            )
        })

        it('frees the slots of a card drawn again after its discard', () => {
            const result = discardFeatCard(table('draw'), deck, 'hero-0')
            if (!result) throw new Error('The discard was refused')
            const again = {
                ...result.planning,
                featCards: [...result.planning.featCards, 'hero-0' as const]
            }
            const [mighty] = feats
            if (!mighty) throw new Error('No card')
            // Both slots are empty again: a draw of the 3 runes left fills them.
            expect(featFillChance([Earth, Wind, Fire], again, mighty)).toBe(1)
            expect(again.onFeats.some((rune) => rune.on?.card === 'hero-0')).toBe(false)
        })

        it('refuses a card not in hand, and any card while runes wait to be placed', () => {
            expect(discardFeatCard(table('draw'), deck, 'class-3')).toBeNull()
            const waiting = { ...table('draw'), toPlace: [{ type: Earth, group: 2 }] }
            expect(discardFeatCard(waiting, deck, 'class-0')).toBeNull()
        })

        it('counts the discarded cards in the pick limit', () => {
            const progress = emptyProgress()
            let planning = pickPlanning(['hero-0', 'hero-1', 'class-0', 'class-1'])
            planning = discardFeatCard(planning, deck, 'class-1')?.planning ?? planning
            expect(planning.featCards).toHaveLength(3)
            // 3 in hand and 1 discarded: a new card waits for an extra feat.
            expect(togglePickedFeat(planning, 'class-2', progress)).toBe(planning)
            const more = { ...planning, extraFeats: 1 }
            expect(togglePickedFeat(more, 'class-2', progress).featCards).toHaveLength(4)
            // The discarded card is in the discard pile: it is not picked again in this combat.
            expect(togglePickedFeat(more, 'class-1', progress)).toBe(more)
        })
    })
})
