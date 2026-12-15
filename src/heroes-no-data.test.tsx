import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { CharacterName } from './enums'
import type * as HeroStats from './domain/hero-stats'

vi.mock('./domain/hero-stats', async (importOriginal) => {
    const actual = await importOriginal<typeof HeroStats>()
    return {
        ...actual,
        heroRows: (...args: Parameters<typeof actual.heroRows>) =>
            actual
                .heroRows(...args)
                .map((row) => (row.name === CharacterName.Njord ? { ...row, stats: null } : row))
    }
})

describe('the Heroes page with a hero with no data', () => {
    it('shows no rank for that hero, with a text for a screen reader', () => {
        render(
            <MemoryRouter initialEntries={['/heroes']}>
                <App />
            </MemoryRouter>
        )
        const table = within(screen.getByRole('region', { name: 'Heroes table' }))
        const row = table.getByRole('rowheader', { name: 'Njord' }).closest('tr')
        if (!row) throw new Error('No row')
        const [rank] = within(row).getAllByRole('cell')
        if (!rank) throw new Error('No rank cell')
        expect(rank).toHaveTextContent('–no rank')
        expect(within(rank).getByText('no rank')).toHaveClass('visually-hidden')
    })
})
