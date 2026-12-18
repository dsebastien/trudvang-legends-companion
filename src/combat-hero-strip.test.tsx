import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { modifiersLine } from './components/status-text'

type User = ReturnType<typeof userEvent.setup>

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

const addStatus = async (user: User, token: string) => {
    const panel = screen.getByRole('region', { name: 'Statuses' })
    await user.click(within(panel).getByRole('button', { name: 'Add status' }))
    const picker = within(panel).getByRole('group', { name: 'Add status' })
    await user.click(within(picker).getByRole('button', { name: token }))
}

const combat = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const strip = () => within(combat()).getByRole('region', { name: 'Hero strip' })
const region = (name: string | RegExp) => screen.getByRole('region', { name })

const inOrder = (...elements: HTMLElement[]) =>
    elements.every((element, index) => {
        const before = elements[index - 1]
        return (
            !before ||
            (before.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        )
    })

const startCombat = async (user: User) => {
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    await user.click(screen.getByRole('button', { name: 'Start the combat' }))
}

const resolve = async (user: User) => {
    // Earth, Earth, Fire with a random source of 0: no rune on the Miss track.
    await user.click(within(combat()).getByRole('button', { name: 'Draw 3' }))
    await user.click(within(combat()).getByRole('button', { name: 'Stop drawing' }))
    await user.click(within(combat()).getByRole('button', { name: 'Start resolution' }))
}

describe('modifiersLine', () => {
    const totals = (attack: number, defense: number) => ({
        health: 0,
        chronicle: 0,
        attack,
        defense
    })

    it('names the attack modifier and its source', () => {
        expect(modifiersLine(totals(2, 0))).toBe('Attack +2 (2 status tokens)')
    })

    it('names the block modifier and its source', () => {
        expect(modifiersLine(totals(0, -1))).toBe('Block −1 (1 status token)')
    })

    it('puts both in one line', () => {
        expect(modifiersLine(totals(1, -1))).toBe(
            'Attack +1 (1 status token) · Block −1 (1 status token)'
        )
    })

    it('has no line when nothing changes an Attack or a Block', () => {
        expect(modifiersLine({ health: 3, chronicle: -1, attack: 0, defense: 0 })).toBeNull()
    })
})

describe('the hero strip of the combat panel', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    afterEach(() => {
        vi.restoreAllMocks()
        cleanup()
    })

    it('changes health and Chronicle points like the panels, with the same undo steps', async () => {
        const user = await start()
        await startCombat(user)
        const inStrip = within(strip())
        expect(inStrip.getByText('8 / 8')).toBeInTheDocument()
        expect(inStrip.getByText('0 / 12')).toBeInTheDocument()

        await user.click(inStrip.getByRole('button', { name: 'Lose 1 health of the strip' }))
        await user.click(
            inStrip.getByRole('button', { name: 'Gain 1 Chronicle point of the strip' })
        )
        expect(inStrip.getByText('7 / 8')).toBeInTheDocument()
        expect(inStrip.getByText('1 / 12')).toBeInTheDocument()
        // The full panels show the same values: one source of truth.
        const panel = within(region('Health and Chronicle points'))
        expect(panel.getByText('7 / 8')).toBeInTheDocument()
        expect(panel.getByText('1 / 12')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Undo Lydana: Chronicle points' }))
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: health' }))
        expect(inStrip.getByText('8 / 8')).toBeInTheDocument()
        expect(inStrip.getByText('0 / 12')).toBeInTheDocument()
    })

    it('stops at the limits of the tracks', async () => {
        const user = await start()
        await startCombat(user)
        const inStrip = within(strip())
        expect(inStrip.getByRole('button', { name: 'Gain 1 health of the strip' })).toBeDisabled()
        expect(
            inStrip.getByRole('button', { name: 'Lose 1 Chronicle point of the strip' })
        ).toBeDisabled()
    })

    it('shows the active status tokens as read-only chips', async () => {
        const user = await start()
        await addStatus(user, 'Lose 1 health')
        await addStatus(user, 'Deal +1 attack')
        await startCombat(user)
        const chips = within(within(strip()).getByRole('list', { name: 'Status tokens in play' }))
            .getAllByRole('listitem')
            .map((chip) => chip.textContent)
        expect(chips).toEqual(['Deal +1 attack', 'Lose 1 health'])
        expect(within(strip()).queryByRole('button', { name: /Remove/ })).toBeNull()
    })

    it('shows no chip list without a status token', async () => {
        const user = await start()
        await startCombat(user)
        expect(within(strip()).queryByRole('list')).toBeNull()
    })

    it('shows the modifiers of the round in the Miss track effects box', async () => {
        const user = await start()
        await addStatus(user, 'Deal +1 attack')
        await addStatus(user, 'Deal +1 attack')
        await addStatus(user, 'Gain 1 defense')
        await startCombat(user)
        await resolve(user)
        const effects = within(combat()).getByRole('region', { name: 'Miss track effects' })
        expect(within(effects).getByLabelText('Modifiers of the round')).toHaveTextContent(
            'Attack +2 (2 status tokens) · Block +1 (1 status token)'
        )
        // The strip stays at the top of the resolution panel.
        expect(strip()).toBeInTheDocument()
    })

    it('shows no modifiers line when no status changes an Attack or a Block', async () => {
        const user = await start()
        await addStatus(user, 'Lose 1 health')
        await startCombat(user)
        await resolve(user)
        const effects = within(combat()).getByRole('region', { name: 'Miss track effects' })
        expect(within(effects).queryByLabelText('Modifiers of the round')).toBeNull()
    })

    it('shows no modifiers line for a token of the side the Miss track does not trigger', async () => {
        const user = await start()
        await addStatus(user, 'Deal −1 attack')
        await startCombat(user)
        await resolve(user)
        // A negative token does not trigger with an empty Miss track.
        const effects = within(combat()).getByRole('region', { name: 'Miss track effects' })
        expect(within(effects).queryByLabelText('Modifiers of the round')).toBeNull()
    })

    it('moves Health and Statuses before the bag in resolution only', async () => {
        const user = await start()
        await startCombat(user)
        const bag = region('In the bag')
        expect(
            inOrder(region('Hero card'), combat(), bag, region('Health and Chronicle points'))
        ).toBe(true)
        expect(inOrder(bag, region('Statuses'))).toBe(true)

        await resolve(user)
        expect(
            inOrder(
                combat(),
                region('Health and Chronicle points'),
                region('Statuses'),
                region('In the bag')
            )
        ).toBe(true)
        // One Health panel only: the board does not show it twice.
        expect(screen.getAllByRole('region', { name: 'Health and Chronicle points' })).toHaveLength(
            1
        )
    })
})
