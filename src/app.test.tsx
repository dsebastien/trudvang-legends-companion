import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { openFoldedPanels } from './test/folds'

const renderApp = (path = '/') =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    )

const freeDraw = () => screen.getByRole('region', { name: 'Free draw' })
const drawnCount = () => within(freeDraw()).queryAllByRole('img').length
const planning = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const onFeats = () =>
    within(planning()).getByRole('region', { name: 'On feats' }).querySelectorAll('img').length
const heroCard = () => screen.getByRole('region', { name: 'Hero card' })

describe('App', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('creates a campaign, draws runes per character and keeps each bag', async () => {
        const user = userEvent.setup()
        renderApp()

        await user.click(screen.getByRole('link', { name: /New campaign/ }))
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        await user.click(screen.getByRole('button', { name: /Lydana/ }))
        await user.click(screen.getByRole('button', { name: /Volgr/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))

        expect(screen.getByRole('heading', { level: 1, name: 'Lydana' })).toBeInTheDocument()
        // A free draw of 3 runes.
        await user.click(within(freeDraw()).getByRole('button', { name: 'More runes' }))
        await user.click(within(freeDraw()).getByRole('button', { name: 'More runes' }))
        await user.click(within(freeDraw()).getByRole('button', { name: 'Draw 3' }))
        expect(drawnCount()).toBe(3)

        const switcher = screen.getByRole('navigation', { name: 'Characters' })
        await user.click(within(switcher).getByRole('button', { name: /Volgr/ }))
        expect(screen.getByRole('heading', { level: 1, name: 'Volgr' })).toBeInTheDocument()
        expect(drawnCount()).toBe(0)

        await user.keyboard('1')
        expect(screen.getByRole('heading', { level: 1, name: 'Lydana' })).toBeInTheDocument()
        expect(drawnCount()).toBe(3)

        const [campaign] = loadAppData().campaigns
        expect(campaign?.name).toBe('Winter')
        expect(campaign?.characters.map((character) => character.bag.drawn.length)).toEqual([3, 0])
    })

    it('plays a combat, a test and a free draw with the keyboard', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Keys')
        await user.click(screen.getByRole('button', { name: /Lydana/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))

        // The hint lists the keys of the combat, the test and the free draw.
        const hint = document.querySelector('.shortcut-hint')?.textContent ?? ''
        for (const key of [
            '1–9 or ← → switch hero',
            'C start combat',
            'Esc close the picker',
            'D draw',
            'S stop drawing',
            'E exhaust hero card',
            'V start resolution',
            'T test',
            'F free draw',
            'R put it back',
            'X add XP',
            'U undo'
        ])
            expect(hint).toContain(key)
        expect(hint).not.toContain('draw 1')

        // Combat: C opens the picker and Enter starts it, D draws 3, E exhausts the hero card,
        // S stops drawing.
        await user.keyboard('c')
        await user.keyboard('{Enter}')
        expect(planning()).toBeInTheDocument()
        // A held D draws one group of 3, not one per repeat.
        await user.keyboard('{d>3/}')
        expect(onFeats()).toBe(3)
        await user.keyboard('e')
        expect(onFeats()).toBe(0)
        expect(within(heroCard()).getByText('Exhausted')).toBeInTheDocument()
        await user.keyboard('d')
        await user.keyboard('s')
        expect(within(planning()).getByText(/You stopped drawing/)).toBeInTheDocument()
        // F and R do nothing in a combat.
        await user.keyboard('f')
        await user.keyboard('r')
        expect(onFeats()).toBe(3)
        await user.click(within(planning()).getByRole('button', { name: 'Combat over' }))
        await user.click(within(planning()).getByRole('button', { name: 'Confirm combat over' }))

        // Test: T opens it, then T draws 7 once the type is picked; E exhausts and draws again.
        await user.keyboard('t')
        const test = screen.getByRole('region', { name: 'Test' })
        await user.click(within(test).getByRole('button', { name: 'Strength' }))
        await user.keyboard('t')
        expect(within(test).getByRole('status')).toHaveTextContent(/1 needed/)
        await user.click(within(heroCard()).getByRole('button', { name: 'Refresh' }))
        await user.keyboard('e')
        expect(within(heroCard()).getByText('Exhausted')).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Undo Lydana: exhaust and draw again' })
        ).toBeEnabled()
        await user.click(within(test).getByRole('button', { name: 'End test' }))

        // Free draw: F draws the chosen number of runes, R puts them all back, U undoes.
        await user.keyboard('f')
        await user.keyboard('f')
        expect(drawnCount()).toBe(2)
        await user.keyboard('r')
        expect(drawnCount()).toBe(0)
        await user.keyboard('u')
        expect(drawnCount()).toBe(2)
    })

    it('shows the odds of the bag', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Odds')
        await user.click(screen.getByRole('button', { name: /Lydana/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))

        const odds = screen.getByRole('region', { name: 'Odds' })
        // Out of a combat and a test, the odds follow the number of runes of the free draw: 1.
        expect(
            within(odds).getByText(/If you draw 1 rune from the 15 in the bag/)
        ).toBeInTheDocument()
        await user.click(within(odds).getByRole('button', { name: '3' }))
        expect(
            within(odds).getByText(/If you draw 3 runes from the 15 in the bag/)
        ).toBeInTheDocument()
        const darkRow = within(odds).getByRole('row', { name: /Dark/ })
        // Lydana has 5 dark runes out of 15: 1 in 3 for the next rune.
        expect(within(darkRow).getByText('33%')).toBeInTheDocument()
        // The row header shows the rune icon next to its name.
        const darkHeader = within(darkRow).getByRole('rowheader')
        expect(within(darkHeader).getByRole('img', { name: 'dark rune' })).toBeInTheDocument()
        await user.click(within(odds).getByRole('button', { name: '1' }))
        expect(within(odds).getByText(/If you draw 1 rune from the 15/)).toBeInTheDocument()
    })

    it('needs a two-step confirmation to delete a campaign', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Doomed')
        await user.click(screen.getByRole('button', { name: /Iona/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        await user.click(screen.getByRole('link', { name: /All campaigns/ }))

        await user.click(screen.getByRole('button', { name: 'Delete' }))
        expect(screen.getByText('Doomed')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Confirm delete' }))
        expect(screen.queryByText('Doomed')).not.toBeInTheDocument()
        expect(loadAppData().campaigns).toEqual([])
    })

    it('shows a not found page for an unknown campaign', () => {
        renderApp('/c/unknown')
        expect(screen.getByRole('heading', { name: 'Campaign not found' })).toBeInTheDocument()
    })
})
