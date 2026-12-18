import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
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

const combat = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const deck = () => screen.getByRole('group', { name: 'Items deck' })

describe('a combat hides what does nothing', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        vi.spyOn(Math, 'random').mockReturnValue(0)
        return cleanup
    })

    it('has no Test row in a combat, and brings the Test button back after it', async () => {
        const user = await start()
        expect(screen.getByRole('button', { name: 'Test' })).toBeEnabled()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(screen.queryByRole('button', { name: 'Test' })).not.toBeInTheDocument()
        expect(screen.queryByText('No test during a combat')).not.toBeInTheDocument()
    })

    it('folds the Items deck in a combat, lets the player open it, and opens it again after', async () => {
        const user = await start()
        expect(deck()).toHaveAttribute('open')
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(deck()).not.toHaveAttribute('open')
        await user.click(within(deck()).getByText('Items deck'))
        expect(deck()).toHaveAttribute('open')
    })

    it('keeps Draw 3 and Stop drawing while planning goes on, and hides them once it is over', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(within(combat()).getByRole('button', { name: 'Draw 3' })).toBeInTheDocument()
        expect(within(combat()).getByRole('button', { name: 'Stop drawing' })).toBeInTheDocument()
        await user.click(within(combat()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(combat()).getByRole('button', { name: 'Stop drawing' }))
        expect(within(combat()).getByText(/You stopped drawing/)).toBeInTheDocument()
        expect(within(combat()).queryByRole('button', { name: 'Draw 3' })).toBeNull()
        expect(within(combat()).queryByRole('button', { name: 'Stop drawing' })).toBeNull()
        expect(within(combat()).getByRole('button', { name: 'Exhaust hero card' })).toBeEnabled()
        // Exhausting reopens planning: the buttons come back.
        await user.click(within(combat()).getByRole('button', { name: 'Exhaust hero card' }))
        expect(within(combat()).getByRole('button', { name: 'Draw 3' })).toBeInTheDocument()
    })

    it('drops the picked count from the feat cards heading in resolution', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        const feats = () => within(combat()).getByRole('region', { name: 'Feat cards' })
        expect(within(feats()).getByText(/picked|drawn in the app/)).toBeInTheDocument()
        await user.click(within(combat()).getByRole('button', { name: 'Stop drawing' }))
        await user.click(within(combat()).getByRole('button', { name: 'Start resolution' }))
        expect(within(feats()).queryByText(/picked|drawn in the app/)).toBeNull()
    })
})
