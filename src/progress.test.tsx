import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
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
    await user.click(screen.getByRole('button', { name: /Maelling/ }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

describe('experience and feats', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('levels up a feat with 3 XP and undoes it', async () => {
        const user = await start()
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        expect(within(panel).getByText('Level 1')).toBeInTheDocument()
        expect(within(panel).getByRole('combobox')).toHaveValue('Ranger')

        await user.click(within(panel).getByRole('button', { name: 'Add 1 XP' }))
        await user.keyboard('x')
        await user.keyboard('x')
        expect(within(panel).getByText(/Level up! Draw 3 cards/)).toBeInTheDocument()

        const upgrades = within(panel).getAllByRole('button', { name: 'Upgrade to II' })
        expect(upgrades).toHaveLength(8)
        const first = upgrades[0]
        if (!first) throw new Error('No upgrade button')
        await user.click(first)
        expect(within(panel).getByText('Level 2')).toBeInTheDocument()
        expect(
            within(panel).queryByRole('button', { name: 'Upgrade to II' })
        ).not.toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.characters[0]?.progress.feats[0]?.level).toBe('II')

        await user.click(screen.getByRole('button', { name: 'Undo Maelling: level up' }))
        expect(within(panel).getByText('Level 1')).toBeInTheDocument()
        expect(within(panel).getAllByRole('button', { name: 'Upgrade to II' })).toHaveLength(8)
    })

    it('renames a feat and keeps the name', async () => {
        const user = await start()
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        await user.click(within(panel).getByRole('button', { name: 'Edit names' }))
        await user.type(
            within(panel).getByRole('textbox', { name: 'Name of hero feat 1' }),
            'Longbow'
        )
        await user.click(within(panel).getByRole('button', { name: 'Done' }))
        expect(within(panel).getByText('Longbow')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.characters[0]?.progress.feats[0]?.customName).toBe(
            'Longbow'
        )
    })
})
