import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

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

const campaignNotes = () =>
    within(screen.getByRole('region', { name: 'Campaign notes' })).getByRole('textbox', {
        name: 'Campaign notes'
    })

const drawnCount = () =>
    within(screen.getByRole('region', { name: 'Free draw' })).queryAllByRole('img').length

describe('campaign notes on the play page', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('edits the campaign notes at the table, apart from the notes of the hero', async () => {
        const user = await start()
        await user.click(
            within(screen.getByRole('region', { name: 'Campaign notes' })).getByRole('button', {
                name: 'Campaign notes'
            })
        )
        await user.click(screen.getByRole('button', { name: 'Notes on Lydana' }))
        expect(screen.getByRole('textbox', { name: 'Notes for Lydana' })).toHaveValue('')

        // The letters of the shortcuts (C, D, S, T, E, F, R, X, U) go to the text, not to the app.
        await user.type(campaignNotes(), 'Defeat the cruel troll at dusk, fix the axe')
        expect(campaignNotes()).toHaveValue('Defeat the cruel troll at dusk, fix the axe')
        expect(
            screen.queryByRole('region', { name: /^Combat (planning|resolution)$/ })
        ).not.toBeInTheDocument()
        expect(screen.queryByRole('region', { name: 'Test' })).not.toBeInTheDocument()
        expect(screen.getByRole('textbox', { name: 'Notes for Lydana' })).toHaveValue('')
        expect(drawnCount()).toBe(0)
        expect(screen.getByRole('button', { name: /Undo/ })).toBeDisabled()

        // The Manage page edits the same text.
        await user.click(screen.getByRole('link', { name: 'Manage' }))
        expect(screen.getByLabelText('Campaign notes')).toHaveValue(
            'Defeat the cruel troll at dusk, fix the axe'
        )

        // A reload keeps it.
        const id = loadAppData().campaigns[0]?.id ?? ''
        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${id}`]}>
                <App />
            </MemoryRouter>
        )
        expect(campaignNotes()).toHaveValue('Defeat the cruel troll at dusk, fix the axe')
    })
})
