import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

// The chunk of the share pages cannot load: offline with no cached copy, or after a deploy.
vi.mock('./components/share', () => {
    throw new Error('Failed to fetch dynamically imported module')
})

describe('Share pages that cannot load', () => {
    it('shows a message and a reload button, and keeps the rest of the app', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        render(
            <MemoryRouter initialEntries={['/share/1.abc']}>
                <App />
            </MemoryRouter>
        )
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'This page could not load. Check the network, then reload.'
        )
        expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Trudvang Legends Companion home' })).toBeVisible()
    })
})
