import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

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

        await user.click(button('Set max health'))
        const input = within(panel()).getByRole('spinbutton', { name: 'Max health' })
        await user.clear(input)
        await user.type(input, '9')
        await user.click(button('Save max health'))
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
})
