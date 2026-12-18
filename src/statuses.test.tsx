import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { smallControls } from './test/tap-targets'

type User = ReturnType<typeof userEvent.setup>

const start = async (hero: 'Lydana' | 'Maelling') => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    await user.click(screen.getByRole('button', { name: new RegExp(hero) }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => screen.getByRole('region', { name: 'Statuses' })
/** The text of each token of the status track, from the left. No token, no list, no placeholder. */
const slots = () => {
    const list = within(panel()).queryByRole('list', { name: 'Status track' })
    return list
        ? within(list)
              .getAllByRole('listitem')
              .map((slot) => slot.querySelector('.status-token')?.textContent)
        : []
}
const addStatus = async (user: User, token: string) => {
    await user.click(within(panel()).getByRole('button', { name: 'Add status' }))
    const picker = within(panel()).getByRole('group', { name: 'Add status' })
    await user.click(within(picker).getByRole('button', { name: token }))
}
const healthTrack = (name: 'Health' | 'Chronicle points') =>
    within(screen.getByRole('region', { name: 'Health and Chronicle points' })).getByRole('group', {
        name
    })
const planning = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const resolution = () => within(planning()).getByRole('region', { name: 'Miss track effects' })

describe('status tokens', () => {
    afterEach(() => {
        cleanup()
    })

    beforeEach(() => {
        localStorage.clear()
    })

    it('shows the permanent statuses and no placeholder for a free slot', async () => {
        const user = await start('Maelling')
        expect(within(panel()).getByText('Gain 1 Chronicle point')).toBeInTheDocument()
        expect(within(panel()).getByText('Lose 2 health')).toBeInTheDocument()
        expect(slots()).toEqual([])
        expect(within(panel()).queryByText('Empty')).not.toBeInTheDocument()
        // A screen reader still hears that the track is empty.
        expect(within(panel()).getByText('No status tokens')).toHaveClass('visually-hidden')
        await addStatus(user, 'Gain 1 health')
        expect(within(panel()).queryByText('No status tokens')).not.toBeInTheDocument()
    })

    it('says in words when each permanent status triggers, with no hover title needed', async () => {
        await start('Maelling')
        expect(
            within(panel()).getByText('Always on the dashboard, at Start resolution:')
        ).toBeInTheDocument()
        const permanent = within(panel()).getByRole('list', { name: 'Permanent statuses' })
        // The trigger of each one is visible text, from the Miss track (R p.20).
        expect(
            within(permanent)
                .getAllByRole('listitem')
                .map((item) => item.textContent)
        ).toEqual([
            'Gain 1 Chronicle point at 3 runes or fewer on the Miss track',
            'Lose 2 health at 5 runes on the Miss track'
        ])
        // A style of their own: not the pill of a status token.
        expect(permanent.querySelector('.status-token')).toBeNull()
    })

    it('pushes the tokens right, discards the one out of the third slot, and removes one', async () => {
        const user = await start('Maelling')
        await addStatus(user, 'Lose 1 defense')
        // The picker closes and the focus goes back to Add status.
        expect(within(panel()).queryByRole('group', { name: 'Add status' })).toBeNull()
        expect(within(panel()).getByRole('button', { name: 'Add status' })).toHaveFocus()
        await addStatus(user, 'Gain 1 defense')
        await addStatus(user, 'Deal −1 attack')
        expect(slots()).toEqual(['Deal −1 attack', 'Gain 1 defense', 'Lose 1 defense'])

        // With a full track, the picker names the token that the next one discards.
        await user.click(within(panel()).getByRole('button', { name: 'Add status' }))
        // Every control of the panel, the picker and the remove buttons included, is a tap
        // target of 44 px at least.
        expect(smallControls(within(panel()).getAllByRole('button'))).toEqual([])
        expect(within(panel()).getByText(/Lose 1 defense leaves the track/)).toBeInTheDocument()
        await user.click(
            within(within(panel()).getByRole('group', { name: 'Add status' })).getByRole('button', {
                name: 'Gain 1 health'
            })
        )
        expect(slots()).toEqual(['Gain 1 health', 'Deal −1 attack', 'Gain 1 defense'])
        expect(within(panel()).getByText(/Lose 1 defense discarded/)).toHaveAttribute(
            'aria-live',
            'polite'
        )

        await user.click(within(panel()).getByRole('button', { name: 'Remove Deal −1 attack' }))
        expect(slots()).toEqual(['Gain 1 health', 'Gain 1 defense'])
        // The focus goes to the token that took its slot.
        expect(within(panel()).getByRole('button', { name: 'Remove Gain 1 defense' })).toHaveFocus()
        expect(loadAppData().campaigns[0]?.characters[0]?.statuses).toEqual([
            { aspect: 'health', side: 'positive' },
            { aspect: 'defense', side: 'positive' }
        ])

        await user.click(
            screen.getByRole('button', { name: 'Undo Maelling: status token removal' })
        )
        expect(slots()).toEqual(['Gain 1 health', 'Deal −1 attack', 'Gain 1 defense'])
        await user.click(screen.getByRole('button', { name: 'Undo Maelling: status token' }))
        expect(slots()).toEqual(['Deal −1 attack', 'Gain 1 defense', 'Lose 1 defense'])
    })

    it('closes the picker with Escape and gives the focus back to Add status', async () => {
        const user = await start('Maelling')
        await user.click(within(panel()).getByRole('button', { name: 'Add status' }))
        const picker = within(panel()).getByRole('group', { name: 'Add status' })
        expect(within(picker).getByRole('button', { name: 'Gain 1 health' })).toHaveFocus()
        await user.keyboard('{Escape}')
        expect(within(panel()).queryByRole('group', { name: 'Add status' })).toBeNull()
        expect(within(panel()).getByRole('button', { name: 'Add status' })).toHaveFocus()
    })

    it('moves the focus to the first choice when the last token leaves with the picker open', async () => {
        const user = await start('Maelling')
        await addStatus(user, 'Gain 1 health')
        await user.click(within(panel()).getByRole('button', { name: 'Add status' }))
        await user.click(within(panel()).getByRole('button', { name: 'Remove Gain 1 health' }))
        expect(slots()).toEqual([])
        const picker = within(panel()).getByRole('group', { name: 'Add status' })
        expect(within(picker).getByRole('button', { name: 'Gain 1 health' })).toHaveFocus()
    })

    it('clears every token at the end of the adventure', async () => {
        const user = await start('Maelling')
        await addStatus(user, 'Gain 1 health')
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(slots()).toEqual([])
    })
})

describe('statuses at the start of resolution', () => {
    // Lydana's bag, in the order of the bag: 2 Earth, 2 Fire, 3 Water, 3 Wind, 5 Dark.
    // A random source of 0 draws the first rune of the bag, 0.99 the last one.
    let random: MockInstance<() => number>

    beforeEach(() => {
        localStorage.clear()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    afterEach(() => {
        random.mockRestore()
        cleanup()
    })

    const withTokens = async () => {
        const user = await start('Lydana')
        await addStatus(user, 'Lose 1 health')
        await addStatus(user, 'Gain 1 Chronicle point')
        await addStatus(user, 'Deal +1 attack')
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        return user
    }

    it('triggers the positive statuses with 3 runes or fewer, and undoes them in one step', async () => {
        const user = await withTokens()
        // Earth, Earth, Fire: no rune on the Miss track.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
        await user.click(within(planning()).getByRole('button', { name: 'Start resolution' }))

        // Gain 1 Chronicle point twice: the permanent status and the token.
        expect(within(resolution()).getByText('Gain 2 Chronicle points')).toBeInTheDocument()
        expect(
            within(resolution()).getByText('Each Attack deals +1, for the rest of the combat')
        ).toBeInTheDocument()
        expect(within(resolution()).queryByText(/health/)).toBeNull()
        expect(within(healthTrack('Chronicle points')).getByText('2 / 12')).toBeInTheDocument()
        expect(within(healthTrack('Health')).getByText('8 / 8')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Undo Lydana: start of resolution' }))
        expect(within(healthTrack('Chronicle points')).getByText('0 / 12')).toBeInTheDocument()
        expect(slots()).toEqual(['Deal +1 attack', 'Gain 1 Chronicle point', 'Lose 1 health'])
    })

    it('triggers the negative statuses with 5 runes, the permanent Lose 2 health included', async () => {
        const user = await withTokens()
        // 3 Dark runes, then Dark, Dark, Wind: the Miss track is full.
        random.mockReturnValue(0.99)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Start resolution' }))

        expect(within(resolution()).getByText('Lose 3 health')).toBeInTheDocument()
        // No attack modifier: the steps of resolution name the Attacks, not a modifier.
        expect(within(resolution()).queryByText(/^Each Attack deals/)).toBeNull()
        expect(within(resolution()).queryByText(/count for Attacks and Blocks/)).toBeNull()
        expect(within(healthTrack('Health')).getByText('5 / 8')).toBeInTheDocument()
        expect(within(healthTrack('Chronicle points')).getByText('0 / 12')).toBeInTheDocument()
    })

    it('shows what really moved when a limit stops the statuses', async () => {
        const user = await start('Lydana')
        const health = within(screen.getByRole('region', { name: 'Health and Chronicle points' }))
        // Lydana at 1 health, with Lose 1 health: Lose 3 health triggers, 1 moves.
        for (let tap = 0; tap < 7; tap++)
            await user.click(health.getByRole('button', { name: 'Lose 1 health' }))
        await addStatus(user, 'Lose 1 health')
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        random.mockReturnValue(0.99)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Start resolution' }))
        expect(
            within(resolution()).getByText(
                'Lose 1 health (lose 3 health triggered, stopped at the limit)'
            )
        ).toBeInTheDocument()
        expect(within(resolution()).getByText(/already on the tracks/)).toBeInTheDocument()
        expect(within(healthTrack('Health')).getByText('0 / 8')).toBeInTheDocument()
    })

    it('says that nothing moved at 12 Chronicle points, with no claim on the tracks', async () => {
        const user = await start('Lydana')
        const health = within(screen.getByRole('region', { name: 'Health and Chronicle points' }))
        for (let tap = 0; tap < 12; tap++)
            await user.click(health.getByRole('button', { name: 'Gain 1 Chronicle point' }))
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
        await user.click(within(planning()).getByRole('button', { name: 'Start resolution' }))
        expect(
            within(resolution()).getByText(
                'Gain 1 Chronicle point triggered: no change on the track'
            )
        ).toBeInTheDocument()
        expect(within(resolution()).queryByText(/already on the tracks/)).toBeNull()
    })
})
