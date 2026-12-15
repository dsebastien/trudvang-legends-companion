import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

/** A new campaign with Dora (Lost Stories), active, and Maelling. */
const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Lost Stories')
    const summary = screen
        .getByRole('heading', { level: 3, name: 'Lost Stories' })
        .closest('summary')
    if (!summary) throw new Error('No Lost Stories box')
    await user.click(summary)
    await user.click(screen.getByRole('button', { name: /Dora/ }))
    await user.click(screen.getByRole('button', { name: /Maelling/ }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => screen.getByRole('region', { name: 'Health and Chronicle points' })
const stanceGroup = () => within(panel()).getByRole('radiogroup', { name: 'Sheik stance' })
const stance = (name: string) => within(stanceGroup()).getByRole('radio', { name })
const chip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })

describe('Sheik stance', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    afterEach(() => {
        cleanup()
    })

    it('shows the row for Dora, on Vulnerable, and for no other hero', async () => {
        const user = await start()
        expect(stance('Vulnerable')).toBeChecked()
        expect(stance('Aggressive')).not.toBeChecked()
        expect(stance('Defensive')).not.toBeChecked()
        await user.click(chip('Maelling'))
        expect(within(panel()).queryByRole('radiogroup', { name: 'Sheik stance' })).toBeNull()
    })

    it('changes the stance, saves it, and undoes one tap at a time', async () => {
        const user = await start()
        await user.click(stance('Aggressive'))
        await user.click(stance('Defensive'))
        expect(stance('Defensive')).toBeChecked()
        expect(loadAppData().campaigns[0]?.characters[0]?.sheikStance).toBe('Defensive')
        await user.click(screen.getByRole('button', { name: 'Undo Dora: Sheik stance' }))
        expect(stance('Aggressive')).toBeChecked()
    })

    it('puts Sheik back on Vulnerable at the end of the adventure', async () => {
        const user = await start()
        await user.click(stance('Defensive'))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        expect(screen.getByRole('group', { name: 'End the adventure' }).textContent).toContain(
            'Sheik back on Vulnerable'
        )
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(stance('Vulnerable')).toBeChecked()
    })
})
