import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { FEATS_OPEN_KEY } from './components/progress-panel'
import { characterFromTemplate, createCampaign } from './domain/campaign'
import { CharacterName, RuneType } from './enums'
import { charMap } from './k'
import { reducer } from './store/reducer'
import { loadAppData, STORAGE_KEY } from './store/storage'
import type { AppData } from './types'

type User = ReturnType<typeof userEvent.setup>

const renderApp = (route: string) =>
    render(
        <MemoryRouter initialEntries={[route]}>
            <App />
        </MemoryRouter>
    )

/** A campaign with the heroes named. The first one is the active hero. */
/** Clicks the roster card of a hero, after opening the box of the hero when it is closed. */
const pickHero = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    const card = screen.getByRole('button', { name: new RegExp(name) })
    const box = card.closest('details')
    const summary = box?.querySelector('summary')
    if (box && !box.open && summary) await user.click(summary)
    await user.click(card)
}

const start = async (heroes: string[] = ['Maelling'], custom: string[] = []) => {
    const user = userEvent.setup()
    renderApp('/new')
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    for (const name of heroes) await pickHero(user, name)
    for (const name of custom) {
        await user.type(screen.getByLabelText('Custom character'), name)
        await user.click(screen.getByRole('button', { name: 'Add' }))
    }
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const picker = () => screen.getByRole('region', { name: 'Start combat' })
const planning = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const hand = () => within(planning()).getByRole('region', { name: 'Feat cards' })
const handNames = () =>
    within(hand())
        .queryAllByRole('listitem')
        .map((item) => item.querySelector('.feat-name')?.textContent)
const choices = () => within(planning()).getByRole('group', { name: 'Pick your feat cards' })
/** A card to pick, by its accessible name: a second copy of a card says "copy 2". */
const choice = (name: string) => within(choices()).getByRole('button', { name })
const progress = () => screen.getByRole('region', { name: 'Experience and feats' })
const deckLine = () => within(progress()).getByText(/in the deck/)

/** Opens the picker, sets the feat mode of each hero named, and starts the combat. */
const startCombat = async (user: User, modes: Record<string, string> = {}) => {
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    for (const [name, mode] of Object.entries(modes)) {
        if (!within(picker()).getByLabelText(name).matches(':checked'))
            await user.click(within(picker()).getByLabelText(name))
        await user.selectOptions(within(picker()).getByLabelText(`Feat cards of ${name}`), mode)
    }
    await user.click(screen.getByRole('button', { name: 'Start the combat' }))
}

const endCombat = async (user: User) => {
    await user.click(within(planning()).getByRole('button', { name: 'Combat over' }))
    await user.click(within(planning()).getByRole('button', { name: 'Confirm combat over' }))
}

describe('feat cards of a combat', () => {
    beforeEach(() => {
        localStorage.clear()
        // The feats panel open, as a player who opened it once on this device.
        localStorage.setItem(FEATS_OPEN_KEY, 'true')
        // 0 draws the first card left in the deck pile.
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('draws 4 feat cards in the app, with their type and rune slots, and 1 more on demand', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        // No saved choice yet: the players pick their cards.
        expect(within(picker()).getByLabelText('Feat cards of Maelling')).toHaveValue('pick')
        await user.click(within(picker()).getByRole('button', { name: 'Cancel' }))

        await startCombat(user, { Maelling: 'draw' })
        expect(handNames()).toEqual(['Mighty Shot', 'Tracking', 'Crippling Shot', 'Focus'])
        const [mightyShot] = within(hand()).getAllByRole('listitem')
        if (!mightyShot) throw new Error('No card')
        expect(within(mightyShot).getByText('Hero · Skill')).toBeInTheDocument()
        expect(
            within(mightyShot)
                .getAllByRole('img')
                .map((slot) => slot.getAttribute('aria-label'))
        ).toEqual(['Earth', 'Earth or Wind'])
        expect(deckLine()).toHaveTextContent('4 in the deck, 0 in the discard pile')
        // The draws of runes do not wait for the cards.
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeEnabled()

        await user.click(within(planning()).getByRole('button', { name: 'Draw 1 more feat' }))
        expect(handNames()).toEqual([
            'Mighty Shot',
            'Tracking',
            'Crippling Shot',
            'Focus',
            'Quick Shot'
        ])
        await user.click(screen.getByRole('button', { name: 'Undo Maelling: one more feat' }))
        expect(handNames()).toHaveLength(4)

        // The end of the combat discards the cards; the next combat draws from the rest.
        await endCombat(user)
        expect(deckLine()).toHaveTextContent('4 in the deck, 4 in the discard pile')
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        expect(within(picker()).getByLabelText('Feat cards of Maelling')).toHaveValue('draw')
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(handNames()).toEqual(['Quick Shot', 'Quick Shot', 'Dodge', 'Dodge'])

        // The deck and the cards in hand stay through a reload.
        cleanup()
        renderApp(`/c/${loadAppData().campaigns[0]?.id ?? ''}`)
        expect(handNames()).toEqual(['Quick Shot', 'Quick Shot', 'Dodge', 'Dodge'])
        expect(deckLine()).toHaveTextContent('0 in the deck, 4 in the discard pile')
    })

    it('lets the players pick the cards they drew, unpick them, and pick 1 more', async () => {
        const user = await start()
        await startCombat(user)
        expect(within(hand()).getByText(/Tap the feat cards you drew/)).toBeInTheDocument()
        // Runes before the cards: pick mode never blocks planning.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))

        await user.click(choice('Tracking'))
        await user.click(choice('Quick Shot, copy 2'))
        await user.click(choice('Dodge'))
        await user.click(choice('Focus'))
        expect(handNames()).toEqual(['Tracking', 'Quick Shot', 'Dodge', 'Focus'])
        expect(choice('Tracking')).toHaveAttribute('aria-pressed', 'true')
        // The 2 copies of a class card have their own names; the first copy keeps the card name.
        expect(choice('Quick Shot')).toHaveAttribute('aria-pressed', 'false')
        expect(choice('Dodge, copy 2')).toHaveTextContent('Dodge')
        // 4 cards: the others wait for an extra feat.
        expect(choice('Mighty Shot')).toBeDisabled()
        await user.click(within(planning()).getByRole('button', { name: 'Draw 1 more feat' }))
        await user.click(choice('Mighty Shot'))
        expect(handNames()).toHaveLength(5)

        // A tap on a picked card unpicks it; Undo takes back the taps made in a row.
        await user.click(choice('Dodge'))
        expect(handNames()).toEqual(['Tracking', 'Quick Shot', 'Focus', 'Mighty Shot'])
        await user.click(screen.getByRole('button', { name: 'Undo Maelling: feat card tap' }))
        expect(handNames()).toEqual(['Tracking', 'Quick Shot', 'Dodge', 'Focus'])

        // Pick mode does not touch the simulated deck.
        expect(deckLine()).toHaveTextContent('8 in the deck, 0 in the discard pile')
        await endCombat(user)
        expect(deckLine()).toHaveTextContent('8 in the deck, 0 in the discard pile')
    })

    it('discards a card in hand to the discard pile of the deck, with Undo (WM p.5)', async () => {
        const user = await start()
        await startCombat(user, { Maelling: 'draw' })
        expect(handNames()).toEqual(['Mighty Shot', 'Tracking', 'Crippling Shot', 'Focus'])
        await user.click(within(hand()).getByRole('button', { name: 'Discard Tracking' }))
        expect(handNames()).toEqual(['Mighty Shot', 'Crippling Shot', 'Focus'])
        expect(within(hand()).getByText(/3 drawn in the app, 1 discarded/)).toBeInTheDocument()
        expect(within(hand()).getByText(/Discarded:/)).toHaveTextContent('Discarded: Tracking')
        expect(deckLine()).toHaveTextContent('4 in the deck, 1 in the discard pile')
        await user.click(screen.getByRole('button', { name: 'Undo Maelling: feat card discard' }))
        expect(handNames()).toEqual(['Mighty Shot', 'Tracking', 'Crippling Shot', 'Focus'])
        expect(within(hand()).queryByText(/Discarded:/)).not.toBeInTheDocument()
        expect(deckLine()).toHaveTextContent('4 in the deck, 0 in the discard pile')
        // Each discard is its own step; the end of the combat discards the rest of the hand.
        await user.click(within(hand()).getByRole('button', { name: 'Discard Focus' }))
        await user.click(within(hand()).getByRole('button', { name: 'Discard Mighty Shot' }))
        expect(deckLine()).toHaveTextContent('4 in the deck, 2 in the discard pile')
        await endCombat(user)
        expect(deckLine()).toHaveTextContent('4 in the deck, 4 in the discard pile')
    })

    it('shows the discard bonus line of a discarded card as a reminder, with Undo (#231)', async () => {
        const user = await start(['Luriele'])
        await startCombat(user, { Luriele: 'pick' })
        for (const name of ['Thrust', 'Ease', 'Iteration']) await user.click(choice(name))
        const reminders = () => within(hand()).queryByRole('list', { name: 'Discard bonuses' })
        const reminderCount = () => reminders()?.querySelectorAll('li').length ?? 0
        expect(reminders()).not.toBeInTheDocument()

        await user.click(within(hand()).getByRole('button', { name: 'Discard Thrust' }))
        expect(reminders()).toHaveTextContent('Thrust I')
        expect(reminders()).toHaveTextContent('Discard bonus: 3 damage, 6 if it was active')
        expect(within(hand()).getByText(/apply each bonus at the table/)).toBeInTheDocument()

        await user.click(within(hand()).getByRole('button', { name: 'Discard Ease' }))
        expect(reminders()).toHaveTextContent('Discard bonus: gain 2 Chronicle points')

        // A card with no discard bonus adds no reminder.
        await user.click(within(hand()).getByRole('button', { name: 'Discard Iteration' }))
        expect(reminderCount()).toBe(2)
        expect(within(hand()).getByText(/Discarded: Thrust, Ease, Iteration/)).toBeInTheDocument()

        // Each discard is its own undo step.
        await user.click(screen.getByRole('button', { name: /Undo Luriele: feat card discard/ }))
        await user.click(screen.getByRole('button', { name: /Undo Luriele: feat card discard/ }))
        expect(reminderCount()).toBe(1)
        await user.click(screen.getByRole('button', { name: /Undo Luriele: feat card discard/ }))
        expect(reminders()).not.toBeInTheDocument()
    })

    it('takes a picked card out of the hand, and counts it against the pick limit', async () => {
        const user = await start()
        await startCombat(user)
        for (const name of ['Tracking', 'Quick Shot', 'Dodge', 'Focus'])
            await user.click(choice(name))
        await user.click(within(hand()).getByRole('button', { name: 'Discard Dodge' }))
        expect(handNames()).toEqual(['Tracking', 'Quick Shot', 'Focus'])
        expect(within(hand()).getByText(/3 \/ 4 picked, 1 discarded/)).toBeInTheDocument()
        // The discarded card filled a place of the hand: a new card waits for an extra feat.
        expect(choice('Mighty Shot')).toBeDisabled()
        expect(deckLine()).toHaveTextContent('8 in the deck, 0 in the discard pile')
        // The discarded card shows as discarded, and stays out of the hand after 1 more feat.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 1 more feat' }))
        expect(choice('Mighty Shot')).toBeEnabled()
        expect(choice('Dodge (discarded)')).toBeDisabled()
        await user.click(choice('Dodge (discarded)'))
        expect(handNames()).toEqual(['Tracking', 'Quick Shot', 'Focus'])
    })

    it('says on screen why Discard waits while runes wait to be placed', async () => {
        const template = charMap.get(CharacterName.Maelling)
        if (!template) throw new Error('No Maelling')
        const campaign = createCampaign('Winter', [characterFromTemplate(template)])
        const ids = { campaignId: campaign.id, characterId: campaign.characters[0]?.id ?? '' }
        let data: AppData = { campaigns: [campaign] }
        data = reducer(data, {
            type: 'combat/start',
            combatId: 'region',
            ...ids,
            featModes: { [ids.characterId]: 'draw' },
            drawnFeats: { [ids.characterId]: ['hero-0', 'hero-3'] }
        })
        // Earth fits a free slot of Mighty Shot and of Focus: it waits to be placed.
        data = reducer(data, { type: 'combat/draw', ...ids, runes: [RuneType.Earth] })
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
        const user = userEvent.setup()
        renderApp(`/c/${campaign.id}`)
        const discard = within(hand()).getByRole('button', { name: 'Discard Focus' })
        expect(discard).toBeDisabled()
        const reason = within(hand()).getByText(
            'Discard waits until every rune you drew is placed.'
        )
        expect(discard).toHaveAttribute('aria-describedby', reason.id)
        await user.click(within(planning()).getByRole('button', { name: 'Earth rune to place' }))
        await user.click(within(planning()).getByRole('button', { name: /Mighty Shot.*slot 1/ }))
        expect(within(hand()).getByRole('button', { name: 'Discard Focus' })).toBeEnabled()
        expect(within(hand()).queryByText(/Discard waits/)).not.toBeInTheDocument()
    })

    it('keeps the Discard button of a card in hand, a small red button in the card', async () => {
        const user = await start()
        await startCombat(user, { Maelling: 'draw' })
        const discard = within(hand()).getByRole('button', { name: 'Discard Tracking' })
        expect(discard).toHaveTextContent('Discard')
        expect(discard).toHaveClass('button-danger', 'feat-discard')
        expect(discard).toHaveAttribute('title', expect.stringContaining('discards a feat'))
        // A direct child of its card, so the card can put it at its bottom right corner.
        expect(discard.parentElement).toBe(discard.closest('li'))
        await user.click(discard)
        expect(within(hand()).getByText(/Discarded:/)).toHaveTextContent('Discarded: Tracking')
    })

    it('turns Draw 1 more feat off in pick mode once every card of the hero can be picked', async () => {
        const user = await start()
        await startCombat(user)
        const more = () => within(planning()).getByRole('button', { name: 'Draw 1 more feat' })
        for (let extra = 0; extra < 4; extra++) await user.click(more())
        expect(within(hand()).getByText('0 / 8 picked')).toBeInTheDocument()
        expect(more()).toBeDisabled()
    })

    it('shows the name only of a card with no catalog data, and a typed name first', async () => {
        const user = await start([], ['Astrid'])
        await user.click(within(progress()).getByRole('button', { name: 'Edit names' }))
        await user.type(
            within(progress()).getByRole('textbox', { name: 'Name of hero feat 1' }),
            'Soul Shatter'
        )
        await user.click(within(progress()).getByRole('button', { name: 'Done' }))
        await startCombat(user, { Astrid: 'draw' })
        expect(handNames()).toEqual(['Soul Shatter', 'Hero feat 2', 'Hero feat 3', 'Hero feat 4'])
        expect(within(hand()).queryAllByRole('img')).toHaveLength(0)
    })

    it('shows a typed name first, and the catalog name of the other cards', async () => {
        const user = await start(['Lydana'])
        await user.click(within(progress()).getByRole('button', { name: 'Edit names' }))
        await user.type(
            within(progress()).getByRole('textbox', { name: 'Name of hero feat 1' }),
            'Dark Tendrils'
        )
        await user.click(within(progress()).getByRole('button', { name: 'Done' }))
        await startCombat(user, { Lydana: 'draw' })
        expect(handNames()).toEqual([
            'Dark Tendrils',
            'Silence',
            "Lindwurm's Blood",
            'Hand of Death'
        ])
    })

    it('chooses the mode of each hero of a party in the picker', async () => {
        const user = await start(['Maelling', 'Volgr'])
        await startCombat(user, { Maelling: 'pick', Volgr: 'draw' })
        expect(within(hand()).getByText(/Tap the feat cards you drew/)).toBeInTheDocument()
        await user.click(
            within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
                name: /Volgr/
            })
        )
        expect(handNames()).toEqual(['Shield Bash', 'Sacrifice', 'Parry', 'Shieldwall'])
        // One undo takes the start back for both heroes, the draw of Volgr included.
        await user.click(screen.getByRole('button', { name: 'Undo start of combat' }))
        expect(deckLine()).toHaveTextContent('8 in the deck, 0 in the discard pile')
    })

    it('resets the feat deck of a hero after a confirmation, and at the end of the adventure', async () => {
        const user = await start()
        await startCombat(user, { Maelling: 'draw' })
        // No reset during a combat.
        expect(within(progress()).getByRole('button', { name: 'Reset feat deck' })).toBeDisabled()
        await endCombat(user)

        await user.click(within(progress()).getByRole('button', { name: 'Reset feat deck' }))
        const confirm = within(progress()).getByRole('group', { name: 'Reset the feat deck' })
        await user.click(within(confirm).getByRole('button', { name: 'Keep it' }))
        expect(deckLine()).toHaveTextContent('4 in the deck, 4 in the discard pile')
        await user.click(within(progress()).getByRole('button', { name: 'Reset feat deck' }))
        await user.click(within(progress()).getByRole('button', { name: 'Confirm reset' }))
        expect(deckLine()).toHaveTextContent('8 in the deck, 0 in the discard pile')
        expect(within(progress()).getByRole('button', { name: 'Reset feat deck' })).toBeDisabled()
        await user.click(screen.getByRole('button', { name: 'Undo Maelling: feat deck reset' }))
        expect(deckLine()).toHaveTextContent('4 in the deck, 4 in the discard pile')

        // End adventure puts every card back in the deck, with no gained rune to remove.
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(deckLine()).toHaveTextContent('8 in the deck, 0 in the discard pile')
    })
})
