import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { FEATS_OPEN_KEY } from './components/progress-panel'
import { loadAppData } from './store/storage'

/** A new campaign with Ulf (Wildland, a Warlord), active, Volgr and Hakon, a custom hero. */
const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Wildland')
    const summary = screen.getByRole('heading', { level: 3, name: 'Wildland' }).closest('summary')
    if (!summary) throw new Error('No Wildland box')
    await user.click(summary)
    await user.click(screen.getByRole('button', { name: /Ulf/ }))
    await user.click(screen.getByRole('button', { name: /Volgr/ }))
    await user.type(screen.getByLabelText('Custom character'), 'Hakon')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => screen.getByRole('region', { name: 'Guards' })
const noPanel = () => screen.queryByRole('region', { name: 'Guards' })
const guard = (n: 1 | 2) => within(panel()).getByRole('group', { name: `Guard ${n}` })
const button = (n: 1 | 2, name: string) => within(guard(n)).getByRole('button', { name })
const chip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })
const classPicker = () =>
    within(screen.getByRole('region', { name: 'Experience and feats' })).getByRole('combobox', {
        name: 'Class'
    })

describe('guards of the Warlord', () => {
    beforeEach(() => {
        localStorage.clear()
        // The feats panel open, as a player who opened it once on this device.
        localStorage.setItem(FEATS_OPEN_KEY, 'true')
    })

    afterEach(() => {
        cleanup()
    })

    it('shows 2 guards at 5 health, refreshed, for Ulf and for no hero of another class', async () => {
        const user = await start()
        for (const n of [1, 2] as const) {
            expect(within(guard(n)).getByText('5 / 5')).toBeInTheDocument()
            expect(within(guard(n)).getByText('Refreshed')).toBeInTheDocument()
            expect(button(n, `Gain 1 health of guard ${n}`)).toBeDisabled()
        }
        expect(within(panel()).queryByText(/Chronicle point per fallen guard/)).toBeNull()
        await user.click(chip('Volgr'))
        expect(noPanel()).toBeNull()
        await user.click(chip('Hakon'))
        expect(noPanel()).toBeNull()
    })

    it('shows the guards of a custom hero whose class is Warlord', async () => {
        const user = await start()
        await user.click(chip('Hakon'))
        await user.selectOptions(classPicker(), 'Warlord')
        expect(within(guard(1)).getByText('5 / 5')).toBeInTheDocument()
    })

    it('makes a guard fall at 0, with the travel hint, and lets it gain health again', async () => {
        const user = await start()
        for (let tap = 0; tap < 5; tap++) await user.click(button(1, 'Lose 1 health of guard 1'))
        expect(within(guard(1)).getByText('0 / 5')).toBeInTheDocument()
        expect(within(guard(1)).getByText('Fallen')).toBeInTheDocument()
        expect(button(1, 'Lose 1 health of guard 1')).toBeDisabled()
        // A fallen guard stays exhausted: no toggle.
        expect(
            within(guard(1)).queryByRole('button', { name: /^(Refresh|Exhaust) guard 1$/ })
        ).toBeNull()
        expect(within(panel()).getByText(/1 Chronicle point per fallen guard/)).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.characters[0]?.guards[0]).toEqual({
            health: 0,
            exhausted: true
        })
        // The health of Ulf does not move: an enemy attack still hits the Warlord.
        await user.click(button(1, 'Gain 1 health of guard 1'))
        expect(within(guard(1)).getByText('1 / 5')).toBeInTheDocument()
        expect(within(guard(1)).getByText('Exhausted')).toBeInTheDocument()
        expect(within(panel()).queryByText(/Chronicle point per fallen guard/)).toBeNull()
    })

    it('flips a guard between refreshed and exhausted', async () => {
        const user = await start()
        await user.click(button(2, 'Exhaust guard 2'))
        expect(within(guard(2)).getByText('Exhausted')).toBeInTheDocument()
        expect(within(guard(1)).getByText('Refreshed')).toBeInTheDocument()
        await user.click(button(2, 'Refresh guard 2'))
        expect(within(guard(2)).getByText('Refreshed')).toBeInTheDocument()
        // The undo step names its guard.
        await user.click(
            screen.getByRole('button', { name: 'Undo Ulf: guard 2 refreshed or exhausted' })
        )
        expect(within(guard(2)).getByText('Exhausted')).toBeInTheDocument()
    })

    it('undoes a row of taps on a guard at once', async () => {
        const user = await start()
        for (let tap = 0; tap < 3; tap++) await user.click(button(2, 'Lose 1 health of guard 2'))
        expect(within(guard(2)).getByText('2 / 5')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Undo Ulf: guard 2 health' }))
        expect(within(guard(2)).getByText('5 / 5')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /^Undo Ulf/ })).toBeNull()
    })

    it('brings the guards back to 5 health, refreshed, at the end of the adventure', async () => {
        const user = await start()
        for (let tap = 0; tap < 5; tap++) await user.click(button(1, 'Lose 1 health of guard 1'))
        await user.click(button(2, 'Exhaust guard 2'))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        expect(screen.getByRole('group', { name: 'End the adventure' }).textContent).toContain(
            'the guards back to 5 health and refreshed'
        )
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        for (const n of [1, 2] as const) {
            expect(within(guard(n)).getByText('5 / 5')).toBeInTheDocument()
            expect(within(guard(n)).getByText('Refreshed')).toBeInTheDocument()
        }
        expect(screen.getByRole('button', { name: 'End adventure' })).toBeDisabled()
    })

    it('hides the guards of a hero who changes class, and keeps them', async () => {
        const user = await start()
        await user.click(button(1, 'Lose 1 health of guard 1'))
        await user.selectOptions(classPicker(), 'Warrior')
        expect(noPanel()).toBeNull()
        expect(loadAppData().campaigns[0]?.characters[0]?.guards[0]?.health).toBe(4)
        await user.selectOptions(classPicker(), 'Warlord')
        expect(within(guard(1)).getByText('4 / 5')).toBeInTheDocument()
    })

    it('brings back the hidden guards too at the end of the adventure', async () => {
        const user = await start()
        await user.click(button(1, 'Lose 1 health of guard 1'))
        await user.selectOptions(classPicker(), 'Warrior')
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        await user.selectOptions(classPicker(), 'Warlord')
        expect(within(guard(1)).getByText('5 / 5')).toBeInTheDocument()
    })
})
