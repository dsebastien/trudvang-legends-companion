import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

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

const addCompanion = async (user: Awaited<ReturnType<typeof start>>, name: string) => {
    const form = screen.getByRole('form', { name: 'Add a Companion' })
    await user.type(within(form).getByLabelText('Companion name'), name)
    await user.click(within(form).getByRole('button', { name: 'Add Companion' }))
}

describe('Companions', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('adds, uses, readies, renames and removes a Companion, with the state in words', async () => {
        const user = await start()
        await addCompanion(user, 'Ox')
        const list = () => screen.getByRole('list', { name: 'Companions' })
        expect(within(list()).getByText('Ready')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Use Ox' }))
        expect(within(list()).getByText('Used')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Ox ready again' }))
        expect(within(list()).getByText('Ready')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Rename Ox' }))
        const field = screen.getByLabelText('New name of Ox')
        await user.clear(field)
        await user.type(field, 'Bull{Enter}')
        expect(within(list()).getByText('Bull')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Remove Bull' }))
        await user.click(screen.getByRole('button', { name: 'Confirm remove' }))
        expect(screen.queryByRole('list', { name: 'Companions' })).toBeNull()
    })

    it('undoes a use in one step', async () => {
        const user = await start()
        await addCompanion(user, 'Ox')
        await user.click(screen.getByRole('button', { name: 'Use Ox' }))
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: Companion used' }))
        expect(
            within(screen.getByRole('list', { name: 'Companions' })).getByText('Ready')
        ).toBeInTheDocument()
    })

    it('readies the Companions at the end of the adventure', async () => {
        const user = await start()
        await addCompanion(user, 'Ox')
        await user.click(screen.getByRole('button', { name: 'Use Ox' }))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(screen.getByRole('button', { name: 'Use Ox' })).toBeInTheDocument()
    })

    it('shows the Companions in the combat panel with Use', async () => {
        const user = await start()
        await addCompanion(user, 'Ox')
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        const section = screen.getByRole('region', { name: 'Companions in this combat' })
        await user.click(within(section).getByRole('button', { name: 'Use Ox' }))
        expect(within(section).getByText('Used')).toBeInTheDocument()
    })

    it('moves the focus to the control that replaces the one pressed', async () => {
        const user = await start()
        await addCompanion(user, 'Ox')
        expect(screen.getByLabelText('Companion name')).toHaveFocus()
        await user.click(screen.getByRole('button', { name: 'Rename Ox' }))
        await user.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(screen.getByRole('button', { name: 'Rename Ox' })).toHaveFocus()
        await user.click(screen.getByRole('button', { name: 'Rename Ox' }))
        await user.type(screen.getByLabelText('New name of Ox'), 's')
        await user.click(screen.getByRole('button', { name: 'Save' }))
        expect(screen.getByRole('button', { name: 'Rename Oxs' })).toHaveFocus()
        await user.click(screen.getByRole('button', { name: 'Remove Oxs' }))
        expect(screen.getByRole('button', { name: 'Confirm remove' })).toHaveFocus()
        await user.click(screen.getByRole('button', { name: 'Keep' }))
        expect(screen.getByRole('button', { name: 'Remove Oxs' })).toHaveFocus()
    })
})
