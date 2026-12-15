import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

/** A new campaign with Yrvvi (Lost Stories), active, and Maelling. */
const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Rotting')
    const summary = screen
        .getByRole('heading', { level: 3, name: 'Lost Stories' })
        .closest('summary')
    if (!summary) throw new Error('No Lost Stories box')
    await user.click(summary)
    await user.click(screen.getByRole('button', { name: /Yrvvi/ }))
    await user.click(screen.getByRole('button', { name: /Maelling/ }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => screen.getByRole('region', { name: 'Health and Chronicle points' })
const rotTrack = () => within(panel()).getByRole('group', { name: 'Rot tokens' })
const button = (name: string) => within(panel()).getByRole('button', { name })
const chip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })

describe('Rot tokens', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    afterEach(() => {
        cleanup()
    })

    it('shows the row for Yrvvi and for no other hero', async () => {
        const user = await start()
        expect(within(rotTrack()).getByText('0 / 4')).toBeInTheDocument()
        expect(within(rotTrack()).getByText('Pool: 4')).toBeInTheDocument()
        await user.click(chip('Maelling'))
        expect(within(panel()).queryByRole('group', { name: 'Rot tokens' })).toBeNull()
        expect(within(panel()).queryByRole('button', { name: 'Gain 1 Rot token' })).toBeNull()
    })

    it('stops at 0 and 4, shows the pool, saves, and undoes a row of taps at once', async () => {
        const user = await start()
        expect(button('Lose 1 Rot token')).toBeDisabled()
        for (let tap = 0; tap < 4; tap++) await user.click(button('Gain 1 Rot token'))
        expect(within(rotTrack()).getByText('4 / 4')).toBeInTheDocument()
        expect(within(rotTrack()).getByText('Pool: 0')).toBeInTheDocument()
        expect(button('Gain 1 Rot token')).toBeDisabled()
        expect(button('Lose 1 Rot token')).toBeEnabled()
        expect(loadAppData().campaigns[0]?.characters[0]?.rotTokens).toBe(4)

        await user.click(screen.getByRole('button', { name: 'Undo Yrvvi: Rot tokens' }))
        expect(within(rotTrack()).getByText('0 / 4')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /^Undo Yrvvi/ })).toBeNull()
    })

    it('puts the Rot tokens to 0 at the end of the adventure', async () => {
        const user = await start()
        await user.click(button('Gain 1 Rot token'))
        await user.click(button('Gain 1 Rot token'))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        expect(screen.getByRole('group', { name: 'End the adventure' }).textContent).toContain(
            'Chronicle points and Rot tokens to 0'
        )
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(within(rotTrack()).getByText('0 / 4')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'End adventure' })).toBeDisabled()
    })
})
