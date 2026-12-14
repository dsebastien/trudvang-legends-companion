import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

/** A new campaign with Vorkal (Darkwoods), active, and Maelling. */
const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Darkwoods')
    const summary = screen.getByRole('heading', { level: 3, name: 'Darkwoods' }).closest('summary')
    if (!summary) throw new Error('No Darkwoods box')
    await user.click(summary)
    await user.click(screen.getByRole('button', { name: /Vorkal/ }))
    await user.click(screen.getByRole('button', { name: /Maelling/ }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => screen.getByRole('region', { name: 'Health and Chronicle points' })
const humTrack = () => within(panel()).getByRole('group', { name: 'Hum tokens' })
const button = (name: string) => within(panel()).getByRole('button', { name })
const chip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })

describe('Hum tokens', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    afterEach(() => {
        cleanup()
    })

    it('shows the row for Vorkal and for no other hero', async () => {
        const user = await start()
        expect(within(humTrack()).getByText('0 / 6')).toBeInTheDocument()
        await user.click(chip('Maelling'))
        expect(within(panel()).queryByRole('group', { name: 'Hum tokens' })).toBeNull()
        expect(within(panel()).queryByRole('button', { name: 'Gain 1 Hum token' })).toBeNull()
    })

    it('stops at 0 and 6, saves the tokens, and undoes a row of taps at once', async () => {
        const user = await start()
        expect(button('Lose 1 Hum token')).toBeDisabled()
        for (let tap = 0; tap < 6; tap++) await user.click(button('Gain 1 Hum token'))
        expect(within(humTrack()).getByText('6 / 6')).toBeInTheDocument()
        expect(button('Gain 1 Hum token')).toBeDisabled()
        expect(button('Lose 1 Hum token')).toBeEnabled()
        expect(loadAppData().campaigns[0]?.characters[0]?.humTokens).toBe(6)

        await user.click(screen.getByRole('button', { name: 'Undo Vorkal: Hum tokens' }))
        expect(within(humTrack()).getByText('0 / 6')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /^Undo Vorkal/ })).toBeNull()
    })

    it('puts the Hum tokens to 0 at the end of the adventure', async () => {
        const user = await start()
        await user.click(button('Gain 1 Hum token'))
        await user.click(button('Gain 1 Hum token'))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        expect(screen.getByRole('group', { name: 'End the adventure' }).textContent).toContain(
            'Chronicle points and Hum tokens to 0'
        )
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(within(humTrack()).getByText('0 / 6')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'End adventure' })).toBeDisabled()
    })
})
