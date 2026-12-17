import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { openFoldedPanels } from './test/folds'

const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    await user.click(screen.getByRole('button', { name: /Lydana/ }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => within(screen.getByRole('region', { name: 'Enemy attack deck' }))

describe('enemy attack deck panel', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        vi.restoreAllMocks()
    })

    it('shows a full deck with exact odds, outside any combat', async () => {
        await start()
        expect(panel().getByText('12 of 12 cards left')).toBeInTheDocument()
        const row = panel().getByRole('row', { name: /Ability 1 trigger/ })
        expect(within(row).getByText('3/12 (25%)')).toBeInTheDocument()
        expect(panel().getByRole('button', { name: 'Record +0, Ability 1' })).toBeEnabled()
        expect(panel().getByRole('button', { name: 'Shuffle deck' })).toBeDisabled()
    })

    it('records a card, shows what is left and undoes it', async () => {
        const user = await start()
        await user.click(panel().getByRole('button', { name: 'Record +0, Ability 1' }))
        expect(panel().getByText('11 of 12 cards left')).toBeInTheDocument()
        const row = panel().getByRole('row', { name: /^\+0, Ability 1/ })
        expect(within(row).getByText('1/2')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.attackDeck.revealed).toEqual(['zeroAbility1'])
        await user.click(screen.getByRole('button', { name: /Undo enemy attack card/ }))
        expect(panel().getByText('12 of 12 cards left')).toBeInTheDocument()
    })

    it('blocks a kind with no card left', async () => {
        const user = await start()
        await user.click(panel().getByRole('button', { name: 'Record +2' }))
        expect(panel().getByRole('button', { name: 'Record +2' })).toBeDisabled()
    })

    it('shows the card and the reshuffle after a +3', async () => {
        const user = await start()
        await user.click(panel().getByRole('button', { name: 'Record +1' }))
        await user.click(panel().getByRole('button', { name: 'Record +3, reshuffle' }))
        expect(panel().getByRole('status')).toHaveTextContent(
            'Revealed +3, reshuffle. The deck was reshuffled: 12 cards.'
        )
        expect(panel().getByText('12 of 12 cards left')).toBeInTheDocument()
    })

    it('draws in the app among the cards left, and keeps the choice after a reload', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = await start()
        expect(panel().queryByRole('button', { name: 'Draw an attack card' })).toBeNull()
        await user.click(panel().getByRole('button', { name: 'Draw in the app' }))
        expect(panel().queryByRole('button', { name: /^Record [+-]|^Record Miss/ })).toBeNull()
        await user.click(panel().getByRole('button', { name: 'Draw an attack card' }))
        expect(panel().getByRole('status')).toHaveTextContent('Revealed −2, Ability 2.')
        expect(panel().getByText('11 of 12 cards left')).toBeInTheDocument()

        const id = loadAppData().campaigns[0]?.id ?? ''
        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${id}`]}>
                <App />
            </MemoryRouter>
        )
        expect(panel().getByRole('button', { name: 'Draw in the app' })).toHaveAttribute(
            'aria-pressed',
            'true'
        )
        expect(panel().getByText('11 of 12 cards left')).toBeInTheDocument()
    })

    it('shuffles after a confirmation, and the end of the adventure shuffles too', async () => {
        const user = await start()
        await user.click(panel().getByRole('button', { name: 'Record +1' }))
        await user.click(panel().getByRole('button', { name: 'Shuffle deck' }))
        await user.click(panel().getByRole('button', { name: 'Keep the deck' }))
        expect(panel().getByText('11 of 12 cards left')).toBeInTheDocument()
        await user.click(panel().getByRole('button', { name: 'Shuffle deck' }))
        await user.click(panel().getByRole('button', { name: 'Confirm shuffle' }))
        expect(panel().getByText('12 of 12 cards left')).toBeInTheDocument()

        await user.click(panel().getByRole('button', { name: 'Record +1' }))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(panel().getByText('12 of 12 cards left')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Undo end adventure' }))
        expect(panel().getByText('11 of 12 cards left')).toBeInTheDocument()
    })

    it('keeps the keyboard focus on the shuffle controls', async () => {
        const user = await start()
        await user.click(panel().getByRole('button', { name: 'Record +1' }))
        await user.click(panel().getByRole('button', { name: 'Shuffle deck' }))
        expect(panel().getByRole('button', { name: 'Confirm shuffle' })).toHaveFocus()
        await user.click(panel().getByRole('button', { name: 'Keep the deck' }))
        expect(panel().getByRole('button', { name: 'Shuffle deck' })).toHaveFocus()
        await user.click(panel().getByRole('button', { name: 'Shuffle deck' }))
        await user.click(panel().getByRole('button', { name: 'Confirm shuffle' }))
        // The deck is full: "Shuffle deck" is disabled, the status line takes the focus.
        expect(panel().getByRole('status')).toHaveFocus()
    })
})
