import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { openFoldedPanels } from './test/folds'

/** A new campaign with Maelling, active, and Njord. */
const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Thorns')
    await user.click(screen.getByRole('button', { name: /Maelling/ }))
    await user.click(screen.getByRole('button', { name: /Njord/ }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => screen.getByRole('region', { name: 'Health and Chronicle points' })
const track = () => within(panel()).getByRole('group', { name: 'Thornroot tokens' })
const button = (name: string) => within(track()).getByRole('button', { name })
const setting = () => screen.getByRole('checkbox', { name: /Thorn Beast in play/ })
const chip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })

describe('Thornroot tokens', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
    })

    afterEach(() => {
        cleanup()
    })

    it('shows the row only when the Thorn Beast is in play, off by default', async () => {
        const user = await start()
        expect(setting()).not.toBeChecked()
        expect(within(panel()).queryByRole('group', { name: 'Thornroot tokens' })).toBeNull()
        await user.click(setting())
        expect(within(track()).getByText('0 / 12')).toBeInTheDocument()
        expect(within(track()).getByText('The party can take 12 more')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.thornBeast).toBe(true)
        await user.click(setting())
        expect(within(panel()).queryByRole('group', { name: 'Thornroot tokens' })).toBeNull()
    })

    it('stops at 0, saves, and undoes a row of taps at once', async () => {
        const user = await start()
        await user.click(setting())
        expect(button('Lose 1 Thornroot token')).toBeDisabled()
        for (let n = 0; n < 3; n++) await user.click(button('Gain 1 Thornroot token'))
        expect(within(track()).getByText('3 / 12')).toBeInTheDocument()
        expect(within(track()).getByText('The party can take 9 more')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.characters[0]?.thornrootTokens).toBe(3)
        await user.click(screen.getByRole('button', { name: 'Undo Maelling: Thornroot tokens' }))
        expect(within(track()).getByText('0 / 12')).toBeInTheDocument()
    })

    it('disables the plus at 12 in the party and says why in text', async () => {
        const user = await start()
        await user.click(setting())
        for (let n = 0; n < 12; n++) await user.click(button('Gain 1 Thornroot token'))
        expect(button('Gain 1 Thornroot token')).toBeDisabled()
        expect(within(track()).getByText('The party holds all 12')).toBeInTheDocument()
        await user.click(chip('Njord'))
        expect(within(track()).getByText('0 / 12')).toBeInTheDocument()
        expect(button('Gain 1 Thornroot token')).toBeDisabled()
        expect(within(track()).getByText('The party holds all 12')).toBeInTheDocument()
        await user.click(chip('Maelling'))
        await user.click(button('Lose 1 Thornroot token'))
        await user.click(chip('Njord'))
        expect(button('Gain 1 Thornroot token')).toBeEnabled()
        expect(within(track()).getByText('The party can take 1 more')).toBeInTheDocument()
    })

    it('puts the tokens back in the box at the end of the adventure', async () => {
        const user = await start()
        await user.click(setting())
        await user.click(button('Gain 1 Thornroot token'))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        expect(screen.getByRole('group', { name: 'End the adventure' }).textContent).toContain(
            'every Thornroot token back in the box'
        )
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(within(track()).getByText('0 / 12')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.characters[0]?.thornrootTokens).toBe(0)
    })
})
