import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { smallControls } from './test/tap-targets'

const start = async (...heroes: ('Maelling' | 'Volgr' | { custom: string })[]) => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    for (const hero of heroes) {
        if (typeof hero === 'string') {
            await user.click(screen.getByRole('button', { name: new RegExp(hero) }))
        } else {
            await user.type(screen.getByLabelText('Custom character'), hero.custom)
            await user.click(screen.getByRole('button', { name: 'Add' }))
        }
    }
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => screen.getByRole('region', { name: 'Health and Chronicle points' })

/** Saves the setup card of a new hero: 5 Dark runes and the max health given (it opens at 10). */
const setUp = async (user: ReturnType<typeof userEvent.setup>, maxHealth: number) => {
    const card = within(screen.getByRole('region', { name: 'Hero setup' }))
    for (let value = 10; value > maxHealth; value--)
        await user.click(card.getByRole('button', { name: 'One less max health' }))
    await user.click(card.getByRole('button', { name: 'Save' }))
}
const track = (name: 'Health' | 'Chronicle points') => within(panel()).getByRole('group', { name })
const button = (name: string) => within(panel()).getByRole('button', { name })
const chip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })

describe('health and Chronicle points', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    afterEach(() => {
        cleanup()
    })

    it('asks for the max health of a hero with none, then starts at max health', async () => {
        const user = await start({ custom: 'Ulf' })
        expect(within(track('Health')).getByText('Max health not set')).toBeInTheDocument()
        expect(within(panel()).queryByRole('button', { name: 'Lose 1 health' })).toBeNull()
        // Chronicle points track from the start.
        expect(within(track('Chronicle points')).getByText('0 / 12')).toBeInTheDocument()
        expect(within(chip('Ulf')).getByText(/Health not set · Chronicle 0\/12/)).toBeVisible()

        // The setup card asks for the max health: the panel has no button for it.
        expect(within(panel()).queryByRole('button', { name: /max health/ })).toBeNull()
        await setUp(user, 9)
        expect(within(track('Health')).getByText('9 / 9')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.characters[0]?.maxHealth).toBe(9)

        // A lower max health brings the health down to it.
        await user.click(button('Lose 1 health'))
        await user.click(button('Change max health'))
        const again = within(panel()).getByRole('spinbutton', { name: 'Max health' })
        await user.clear(again)
        await user.type(again, '6')
        await user.click(button('Save max health'))
        expect(within(track('Health')).getByText('6 / 6')).toBeInTheDocument()
    })

    it('stops the plus and minus buttons at the limits, and undoes a row of taps at once', async () => {
        const user = await start('Maelling')
        // Maelling: max health 10 from her hero card.
        expect(within(track('Health')).getByText('10 / 10')).toBeInTheDocument()
        expect(button('Gain 1 health')).toBeDisabled()
        expect(button('Lose 1 Chronicle point')).toBeDisabled()
        // Every control of the panel is a tap target of 44 px at least.
        expect(smallControls(within(panel()).getAllByRole('button'))).toEqual([])

        await user.click(button('Lose 1 health'))
        await user.click(button('Lose 1 health'))
        await user.click(button('Gain 1 health'))
        expect(within(track('Health')).getByText('9 / 10')).toBeInTheDocument()
        for (let tap = 0; tap < 12; tap++) await user.click(button('Gain 1 Chronicle point'))
        expect(within(track('Chronicle points')).getByText('12 / 12')).toBeInTheDocument()
        expect(button('Gain 1 Chronicle point')).toBeDisabled()
        expect(within(chip('Maelling')).getByText(/Health 9\/10 · Chronicle 12\/12/)).toBeVisible()

        await user.click(screen.getByRole('button', { name: 'Undo Maelling: Chronicle points' }))
        expect(within(track('Chronicle points')).getByText('0 / 12')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Undo Maelling: health' }))
        expect(within(track('Health')).getByText('10 / 10')).toBeInTheDocument()
    })

    it('shows a defeated hero at 0 health, and brings the hero back with 6', async () => {
        const user = await start('Maelling')
        for (let tap = 0; tap < 10; tap++) await user.click(button('Lose 1 health'))
        expect(within(track('Health')).getByText('0 / 10')).toBeInTheDocument()
        expect(within(panel()).getByText('Defeated')).toBeInTheDocument()
        expect(button('Lose 1 health')).toBeDisabled()
        expect(within(chip('Maelling')).getByText('Defeated')).toBeVisible()

        await user.click(button('Back in the game'))
        expect(within(track('Health')).getByText('6 / 10')).toBeInTheDocument()
        expect(within(panel()).queryByText('Defeated')).toBeNull()
        expect(within(panel()).queryByRole('button', { name: 'Back in the game' })).toBeNull()
    })

    it('puts health to the max and Chronicle points to 0 at the end of the adventure', async () => {
        const user = await start('Maelling', 'Volgr')
        await user.click(button('Lose 1 health'))
        await user.click(button('Gain 1 Chronicle point'))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(within(track('Health')).getByText('10 / 10')).toBeInTheDocument()
        expect(within(track('Chronicle points')).getByText('0 / 12')).toBeInTheDocument()
        expect(within(chip('Volgr')).getByText(/Health 11\/11 · Chronicle 0\/12/)).toBeVisible()
    })

    it('moves the keyboard focus through the max health form', async () => {
        const user = await start({ custom: 'Ulf' })
        await setUp(user, 9)
        await user.click(button('Change max health'))
        const input = within(panel()).getByRole('spinbutton', { name: 'Max health' })
        expect(input).toHaveFocus()
        await user.clear(input)
        await user.type(input, '8')
        await user.click(button('Save max health'))
        expect(button('Change max health')).toHaveFocus()

        await user.click(button('Change max health'))
        expect(within(panel()).getByRole('spinbutton', { name: 'Max health' })).toHaveFocus()
        await user.click(button('Cancel'))
        expect(button('Change max health')).toHaveFocus()

        await user.click(button('Change max health'))
        await user.keyboard('{Escape}')
        expect(within(panel()).queryByRole('spinbutton', { name: 'Max health' })).toBeNull()
        expect(button('Change max health')).toHaveFocus()
    })

    it('gives no health to a defeated hero, and focuses Lose 1 health after Back in the game', async () => {
        const user = await start('Maelling')
        for (let tap = 0; tap < 10; tap++) await user.click(button('Lose 1 health'))
        expect(button('Gain 1 health')).toBeDisabled()
        await user.click(button('Back in the game'))
        expect(button('Lose 1 health')).toHaveFocus()
        expect(button('Gain 1 health')).toBeEnabled()
    })

    it('announces the value of each track politely', async () => {
        await start('Maelling')
        expect(within(track('Health')).getByText('10 / 10')).toHaveAttribute('aria-live', 'polite')
        expect(within(track('Chronicle points')).getByText('0 / 12')).toHaveAttribute(
            'aria-live',
            'polite'
        )
    })
})
