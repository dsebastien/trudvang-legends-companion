import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from './App'

const renderApp = (path = '/') =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    )

const table = () => within(screen.getByRole('region', { name: 'Heroes table' }))

/** The names of the heroes, in the order of the rows. */
const heroNames = () =>
    table()
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent)

const cell = (hero: string, column: string) => {
    const headers = table()
        .getAllByRole('columnheader')
        .map((header) => header.textContent.replace(/[▲▼]/g, ''))
    const index = headers.indexOf(column)
    const row = table().getByRole('rowheader', { name: hero }).closest('tr')
    if (index < 0 || !row) throw new Error(`No ${column} of ${hero}`)
    // The row header is the first cell of the row.
    return within(row).getAllByRole('cell')[index - 1]?.textContent
}

describe('the Heroes page', () => {
    it('opens from the header with no campaign', async () => {
        const user = userEvent.setup()
        renderApp('/')
        await user.click(
            within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
                name: 'Heroes'
            })
        )
        expect(screen.getByRole('heading', { level: 1, name: 'Heroes' })).toBeInTheDocument()
        expect(heroNames()).toHaveLength(37)
        expect(heroNames()[0]).toBe('Lydana')
    })

    it('shows the numbers of a hero from the cards', () => {
        renderApp('/heroes')
        expect(cell('Hjalmar', 'Max health')).toBe('11')
        expect(cell('Hjalmar', 'Damage')).toBe('4')
        expect(cell('Hjalmar', 'Block')).toBe('2')
        expect(cell('Hjalmar', 'Class')).toBe('Warrior')
        expect(cell('Hjalmar', 'Box')).toBe('Lost Stories')
        expect(cell('Lydana', 'Dark')).toBe('33%')
        expect(cell('Njord', 'Healing')).toBe('2')
        expect(cell('Njord', 'Strong at')).toBe('most healing, many Fast cards')
        expect(cell('Njord', 'Role')).toMatch(/^support/)
    })

    it('puts Rank right after Hero, Role and Strong at right after Class, and names the rune buttons as shares', () => {
        renderApp('/heroes')
        const headers = table()
            .getAllByRole('columnheader')
            .map((header) => header.textContent.replace(/[▲▼]/g, ''))
        expect(headers.slice(0, 6)).toEqual(['Hero', 'Rank', 'Class', 'Role', 'Strong at', 'Box'])
        expect(table().getByRole('button', { name: 'Fire share' })).toBeInTheDocument()
        expect(table().getByRole('button', { name: 'Dark share' })).toBeInTheDocument()
        expect(screen.getByText(/every starting bag holds 5 Dark runes of 15/i)).toBeInTheDocument()
    })

    it('names the table region and keeps every column header a button with a sort state', () => {
        renderApp('/heroes')
        const region = screen.getByRole('region', { name: 'Heroes table' })
        expect(region).toHaveAttribute('tabindex', '0')
        for (const header of table().getAllByRole('columnheader')) {
            expect(header).toHaveAttribute('aria-sort', 'none')
            expect(within(header).getByRole('button')).toBeInTheDocument()
        }
    })

    it('sorts a column both ways and announces the state', async () => {
        const user = userEvent.setup()
        renderApp('/heroes')
        const health = table().getByRole('button', { name: 'Max health' })
        await user.click(health)
        expect(health.closest('th')).toHaveAttribute('aria-sort', 'descending')
        expect(['Hjalmar', 'Volgr', 'Didre']).toContain(heroNames()[0])
        await user.click(health)
        expect(health.closest('th')).toHaveAttribute('aria-sort', 'ascending')
        expect(['Lydana', 'Ketil', 'Tolgjar']).toContain(heroNames()[0])
        // Another column takes the sort state.
        await user.click(table().getByRole('button', { name: 'Hero' }))
        expect(health.closest('th')).toHaveAttribute('aria-sort', 'none')
        expect(heroNames()[0]).toBe('Agnarbork')
        await user.click(table().getByRole('button', { name: 'Hero' }))
        expect(heroNames()[0]).toBe('Yrvvi')
    })

    it('changes the level of the damage and the block', async () => {
        const user = userEvent.setup()
        renderApp('/heroes')
        const levels = screen.getByRole('radiogroup', { name: 'Level of the feats' })
        expect(within(levels).getByRole('radio', { name: 'Level I' })).toBeChecked()
        expect(cell('Hjalmar', 'Damage')).toBe('4')
        await user.click(within(levels).getByRole('radio', { name: 'Level II' }))
        expect(cell('Hjalmar', 'Damage')).toBe('5')
        expect(cell('Hjalmar', 'Block')).toBe('3')
        await user.click(within(levels).getByRole('radio', { name: 'Legendary' }))
        expect(cell('Hjalmar', 'Damage')).toBe('6')
        expect(cell('Hjalmar', 'Block')).toBe('4')
    })

    it('shows the weights of the overall rank under the table', () => {
        renderApp('/heroes')
        expect(
            screen.getByText(
                /Overall = 2 × damage \+ 2 × block \+ 1 × max health \+ 1 × healing \+ 1 × Chronicle \+ 1 × Fast, each scaled 0 to 1/
            )
        ).toBeInTheDocument()
    })

    it('sorts the overall rank both ways, 1 first', async () => {
        const user = userEvent.setup()
        renderApp('/heroes')
        expect(cell('Hjalmar', 'Rank')).toMatch(/^\d+$/)
        const rank = table().getByRole('button', { name: 'Rank' })
        await user.click(rank)
        expect(rank.closest('th')).toHaveAttribute('aria-sort', 'ascending')
        const first = heroNames()[0] ?? ''
        expect(cell(first, 'Rank')).toBe('1')
        await user.click(rank)
        expect(rank.closest('th')).toHaveAttribute('aria-sort', 'descending')
        const last = heroNames()[0] ?? ''
        expect(Number(cell(last, 'Rank'))).toBeGreaterThan(1)
    })
})
