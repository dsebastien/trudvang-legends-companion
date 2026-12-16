import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { characterFromTemplate, createCampaign } from './domain/campaign'
import { CharacterName, RuneType } from './enums'
import { charMap } from './k'
import { reducer, type Action } from './store/reducer'
import { STORAGE_KEY } from './store/storage'
import type { AppData, AttackCardKind, AttackDeckMode, FeatCardId } from './types'

const { Dark, Fire, Water, Wild } = RuneType

/**
 * A hero in a combat in planning, with the 4 hero feat cards picked and 1 group drawn onto the
 * table (so the bag holds 3 runes fewer). The attack deck takes the mode and the cards given.
 */
const seed = (
    hero: CharacterName,
    deck: { mode?: AttackDeckMode; revealed?: AttackCardKind[]; gained?: RuneType[] } = {}
): string => {
    const template = charMap.get(hero)
    if (!template) throw new Error(`No ${hero}`)
    const campaign = createCampaign('Winter', [characterFromTemplate(template)])
    const campaignId = campaign.id
    const characterId = campaign.characters[0]?.id ?? ''
    const ids = { campaignId, characterId }
    let data: AppData = { campaigns: [campaign] }
    const act = (action: Action) => {
        const next = reducer(data, action)
        if (next === data) throw new Error(`${action.type} changed nothing`)
        data = next
    }
    for (const rune of deck.gained ?? []) act({ type: 'character/rune', ...ids, rune, delta: 1 })
    if (deck.mode) act({ type: 'attack-deck/mode', campaignId, mode: deck.mode })
    for (const kind of deck.revealed ?? []) act({ type: 'attack-deck/reveal', campaignId, kind })
    act({ type: 'combat/start', ...ids, combatId: 'region', featModes: { [characterId]: 'pick' } })
    for (const card of ['hero-0', 'hero-1', 'hero-2', 'hero-3'] as FeatCardId[])
        act({ type: 'combat/pick-feat', ...ids, card })
    act({ type: 'combat/draw', ...ids, runes: [Fire, Dark, Water] })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return campaignId
}

const open = (campaignId: string) => {
    render(
        <MemoryRouter initialEntries={[`/c/${campaignId}`]}>
            <App />
        </MemoryRouter>
    )
}

/** The text of a card of the combat hand, by name. */
const card = (name: string): HTMLElement => {
    const hand = screen.getByRole('region', { name: 'Feat cards' })
    const item = within(hand).getAllByText(name, { selector: '.feat-name' }).at(0)?.closest('li')
    if (!item) throw new Error(`No card ${name}`)
    return item
}

describe('guess odds on the Omenspeaker cards', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('shows the chance of each rune type on Improvised Sonata and Empathy', () => {
        // Omenspeaker's bag: 2 Earth, 3 Fire, 3 Water, 2 Wind, 5 Dark. Fire, Dark, Water are on the
        // table: 12 runes left, 2 Earth, 2 Fire, 2 Water, 2 Wind, 4 Dark. No Wild rune: no entry.
        open(seed(CharacterName.Omenspeaker))
        const line = 'Guess odds: Earth 17% · Fire 17% · Water 17% · Wind 17% · Dark 33%'
        expect(within(card('Improvised Sonata')).getByText(line)).toBeInTheDocument()
        expect(within(card('Empathy')).getByText(line)).toBeInTheDocument()
    })

    it('lets a gained Wild rune match every type, with the Wild note (house rule)', () => {
        // The same 12 runes plus 1 gained Wild rune: 13 runes, and the Wild one matches any guess.
        open(seed(CharacterName.Omenspeaker, { gained: [Wild] }))
        const line =
            'Guess odds: Wild 8% · Earth 23% · Fire 23% · Water 23% · Wind 23% · Dark 38% ' +
            '(a Wild rune matches every type)'
        expect(within(card('Improvised Sonata')).getByText(line)).toBeInTheDocument()
    })

    it('shows the chance of each modifier on Fear Song, from the deck recorded', () => {
        open(seed(CharacterName.Omenspeaker, { revealed: ['minus2Ability2'] }))
        expect(
            within(card('Fear Song')).getByText(
                'Guess odds: −1 18% · +0 36% · +1 18% · +2 9% · +3 9% · Miss 9%'
            )
        ).toBeInTheDocument()
    })

    it('shows the chance of each modifier on Fear Song in the draw mode of the deck', () => {
        open(seed(CharacterName.Omenspeaker, { mode: 'draw' }))
        expect(
            within(card('Fear Song')).getByText(
                'Guess odds: −2 8% · −1 17% · +0 33% · +1 17% · +2 8% · +3 8% · Miss 8%'
            )
        ).toBeInTheDocument()
    })

    it('shows no line on a card that guesses nothing', () => {
        open(seed(CharacterName.Omenspeaker))
        expect(within(card('Enthrall')).queryByText(/Guess odds/)).toBeNull()
        expect(screen.getAllByText(/Guess odds/)).toHaveLength(3)
    })

    it('shows no line on the cards of another hero', () => {
        open(seed(CharacterName.Volgr))
        expect(screen.queryByText(/Guess odds/)).toBeNull()
    })
})
