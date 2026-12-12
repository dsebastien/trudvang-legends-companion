import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

const renderApp = (path = '/') =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    )

const drawnCount = () =>
    within(screen.getByRole('region', { name: 'Drawn runes' })).queryAllByRole('img').length

describe('App', () => {
    beforeEach(() => {
        localStorage.clear()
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
        await user.click(screen.getByRole('button', { name: /Draw 3/ }))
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

    it('draws, exhausts and puts runes back with the keyboard', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Keys')
        await user.click(screen.getByRole('button', { name: /Kattly/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))

        await user.keyboard('d')
        await user.keyboard('s')
        expect(drawnCount()).toBe(4)
        await user.keyboard('e')
        expect(drawnCount()).toBe(1)
        await user.keyboard('r')
        expect(drawnCount()).toBe(0)
        await user.keyboard('t')
        expect(drawnCount()).toBe(7)
        expect(screen.getByRole('button', { name: /Draw 1/ })).toBeDisabled()
    })

    it('shows the odds of the bag', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Odds')
        await user.click(screen.getByRole('button', { name: /Lydana/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))

        const odds = screen.getByRole('region', { name: 'Odds' })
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
