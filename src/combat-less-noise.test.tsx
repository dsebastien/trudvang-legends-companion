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
type User = Awaited<ReturnType<typeof start>>

const beginCombat = async (user: User) => {
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    await user.click(screen.getByRole('button', { name: 'Start the combat' }))
}
/** One draw, Stop drawing, Start resolution, then Combat over with its confirmation. */
const endCombat = async (user: User) => {
    await user.click(within(combat()).getByRole('button', { name: 'Draw 3' }))
    await user.click(within(combat()).getByRole('button', { name: 'Stop drawing' }))
    await user.click(within(combat()).getByRole('button', { name: 'Start resolution' }))
    await user.click(within(combat()).getByRole('button', { name: 'Combat over' }))
    await user.click(within(combat()).getByRole('button', { name: 'Confirm combat over' }))
}
/** Draws Dark runes until the Miss track holds 5 of them. */
const fillMissTrack = async (user: User) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    await user.click(within(combat()).getByRole('button', { name: 'Draw 3' }))
    await user.click(within(combat()).getByRole('button', { name: 'Draw 3' }))
}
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
        await endCombat(user)
        expect(screen.getByRole('button', { name: 'Test' })).toBeEnabled()
    })

    it('folds the Items deck in a combat, lets the player open it, and opens it again after', async () => {
        const user = await start()
        expect(deck()).toHaveAttribute('open')
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(deck()).not.toHaveAttribute('open')
        await user.click(within(deck()).getByText('Items deck'))
        expect(deck()).toHaveAttribute('open')
        await endCombat(user)
        expect(deck()).toHaveAttribute('open')
    })

    it('opens the Items deck again after a combat when the player left it folded', async () => {
        const user = await start()
        await beginCombat(user)
        expect(deck()).not.toHaveAttribute('open')
        await endCombat(user)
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

    it('hides Draw 3 and Stop drawing when the Miss track is full', async () => {
        const user = await start()
        await beginCombat(user)
        await fillMissTrack(user)
        expect(within(combat()).getByText(/The Miss track is full/)).toBeInTheDocument()
        expect(within(combat()).queryByRole('button', { name: 'Draw 3' })).toBeNull()
        expect(within(combat()).queryByRole('button', { name: 'Stop drawing' })).toBeNull()
    })

    describe('focus', () => {
        it('moves to Exhaust hero card when Stop drawing unmounts', async () => {
            const user = await start()
            await beginCombat(user)
            await user.click(within(combat()).getByRole('button', { name: 'Draw 3' }))
            await user.click(within(combat()).getByRole('button', { name: 'Stop drawing' }))
            expect(
                within(combat()).getByRole('button', { name: /Exhaust hero card/ })
            ).toHaveFocus()
        })

        it('moves to Exhaust hero card when the Miss track fills under Draw 3', async () => {
            const user = await start()
            await beginCombat(user)
            await fillMissTrack(user)
            expect(
                within(combat()).getByRole('button', { name: /Exhaust hero card/ })
            ).toHaveFocus()
        })

        it('moves to Start resolution when Exhaust hero card is off', async () => {
            const user = await start()
            await beginCombat(user)
            // Stop with nothing drawn: no group to take back, so Exhaust stays off.
            await user.click(within(combat()).getByRole('button', { name: 'Stop drawing' }))
            expect(
                within(combat()).getByRole('button', { name: /Exhaust hero card/ })
            ).toBeDisabled()
            expect(within(combat()).getByRole('button', { name: 'Start resolution' })).toHaveFocus()
        })
    })
})
