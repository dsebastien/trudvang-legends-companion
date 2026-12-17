import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { openFoldedPanels } from './test/folds'

const start = async (heroes: string[]) => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    for (const hero of heroes)
        await user.click(screen.getByRole('button', { name: new RegExp(hero) }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const drawnCount = () =>
    within(screen.getByRole('region', { name: 'Free draw' })).queryAllByRole('img').length

describe('play tools', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('undoes the last action with the button and with the U key', async () => {
        const user = await start(['Lydana', 'Volgr'])
        const undo = screen.getByRole('button', { name: /Undo/ })
        expect(undo).toBeDisabled()

        // Two free draws of 1 rune, with the F key.
        await user.keyboard('f')
        await user.keyboard('f')
        expect(drawnCount()).toBe(2)
        expect(screen.getByRole('button', { name: 'Undo Lydana: free draw' })).toBeEnabled()

        await user.click(screen.getByRole('button', { name: 'Undo Lydana: free draw' }))
        expect(drawnCount()).toBe(1)
        await user.keyboard('u')
        expect(drawnCount()).toBe(0)
        expect(screen.getByRole('button', { name: /Undo/ })).toBeDisabled()
    })

    it('puts the one Undo at the right end of the hero switcher, with its full label', async () => {
        const user = await start(['Lydana', 'Volgr'])
        const switcher = screen.getByRole('navigation', { name: 'Characters' })
        const undo = screen.getByRole('button', { name: 'Undo' })
        // The sticky bar of the switcher holds the row of heroes, then Undo: none in the campaign bar.
        expect(undo.previousElementSibling).toBe(switcher)
        expect(screen.getAllByRole('button', { name: /^Undo/ })).toHaveLength(1)
        expect(undo).toBeDisabled()
        expect(undo).toHaveAttribute('title', 'Undo')
        expect(undo).toHaveAttribute('aria-keyshortcuts', 'U Control+Z Meta+Z')

        await user.keyboard('f')
        const full = screen.getByRole('button', { name: 'Undo Lydana: free draw' })
        expect(full).toBe(undo)
        expect(full).toBeEnabled()
        expect(full).toHaveAttribute('title', 'Undo Lydana: free draw')
        // The button shows the icon and the word only, so 4 heroes and Undo fit on a phone.
        expect(full).toHaveTextContent(/^↺\s*Undo$/)
    })

    it('undoes once for a held U or a held Ctrl+Z', async () => {
        const user = await start(['Lydana'])
        await user.keyboard('fff')
        expect(drawnCount()).toBe(3)
        await user.keyboard('{u>3/}')
        expect(drawnCount()).toBe(2)
        await user.keyboard('{Control>}{z>3/}{/Control}')
        expect(drawnCount()).toBe(1)
    })

    it('goes back to the hero of the undone action', async () => {
        const user = await start(['Lydana', 'Volgr'])
        await user.keyboard('f')
        await user.keyboard('2')
        expect(screen.getByRole('heading', { level: 1, name: 'Volgr' })).toBeInTheDocument()
        await user.keyboard('{Control>}z{/Control}')
        expect(screen.getByRole('heading', { level: 1, name: 'Lydana' })).toBeInTheDocument()
        expect(drawnCount()).toBe(0)
    })

    it('gives the chance to get a set of runes', async () => {
        const user = await start(['Lydana'])
        const odds = screen.getByRole('region', { name: 'Odds' })
        expect(within(odds).getByText('Pick the runes you need.')).toBeInTheDocument()
        await user.click(within(odds).getByRole('button', { name: 'Need one Dark rune more' }))
        // Lydana: 5 dark runes of 15. The free draw takes 1 rune: 5 / 15.
        expect(within(odds).getByText('33%', { selector: 'strong' })).toBeInTheDocument()
        await user.click(within(odds).getByRole('button', { name: '3' }))
        // No dark in 3 draws: C(10,3) / C(15,3) = 120 / 455.
        expect(within(odds).getByText('74%', { selector: 'strong' })).toBeInTheDocument()
        await user.click(within(odds).getByRole('button', { name: '1' }))
        expect(within(odds).getByText('33%', { selector: 'strong' })).toBeInTheDocument()
        await user.click(within(odds).getByRole('button', { name: 'Need one Dark rune more' }))
        expect(
            within(odds).getByText(/You need 2 runes, but the draw takes only 1/)
        ).toBeInTheDocument()
    })

    it('tracks the luck of a hero', async () => {
        const user = await start(['Lydana'])
        const luck = screen.getByRole('region', { name: 'Luck' })
        expect(within(luck).getByText(/No draw yet/)).toBeInTheDocument()
        // A free draw of 1 rune, then a combat draw of 3: both count.
        await user.keyboard('f')
        expect(within(luck).getByText('1 drawn')).toBeInTheDocument()
        await user.keyboard('c')
        await user.keyboard('{Enter}')
        await user.keyboard('d')
        expect(within(luck).getByText('4 drawn')).toBeInTheDocument()
        expect(within(luck).getByRole('row', { name: /Dark/ })).toBeInTheDocument()
    })

    it('keeps sessions, quests and keywords in the journal', async () => {
        const user = await start(['Lydana'])
        await user.click(screen.getByRole('link', { name: 'Journal' }))
        expect(screen.getByRole('heading', { level: 1, name: 'Winter' })).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: '+ New session' }))
        await user.click(screen.getByRole('button', { name: /Session 1/ }))
        await user.type(screen.getByLabelText('What happened'), 'Wolves at the gate')

        await user.type(screen.getByLabelText('New quest or chapter'), 'Find the giant')
        await user.click(
            within(screen.getByRole('region', { name: 'Quests and chapters' })).getByRole(
                'button',
                { name: 'Add' }
            )
        )
        await user.click(screen.getByRole('checkbox', { name: 'Find the giant' }))

        await user.type(screen.getByLabelText('New keyword'), 'oath{Enter}')

        const [campaign] = loadAppData().campaigns
        expect(campaign?.journal.sessions[0]?.notes).toBe('Wolves at the gate')
        expect(campaign?.journal.quests).toEqual([
            expect.objectContaining({ title: 'Find the giant', done: true })
        ])
        expect(campaign?.journal.keywords).toEqual(['oath'])
        expect(screen.getByRole('region', { name: 'Party luck' })).toBeInTheDocument()
    })
})
