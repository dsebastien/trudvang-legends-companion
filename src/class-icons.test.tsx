import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

const CLASS_ICON = /class$/

const renderApp = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    )

/** A campaign with Volgr (a Warrior) and Astrid, a custom hero with no class. */
const start = async () => {
    const user = userEvent.setup()
    renderApp('/new')
    // The custom hero first: its form sits in the campaign form, and Add also submits the
    // campaign form once the campaign has a name and a hero.
    await user.type(screen.getByLabelText('Custom character'), 'Astrid')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await user.click(screen.getByRole('button', { name: /Volgr/ }))
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const switcherChip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })

const heroHeader = (name: string) => {
    const header = screen.getByRole('heading', { level: 1, name }).closest('header')
    if (!header) throw new Error('No hero header')
    return header
}

const progressPanel = () => screen.getByRole('region', { name: 'Experience and feats' })

describe('class icons', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('shows the class icon of each roster hero in the new campaign roster', () => {
        renderApp('/new')
        const volgr = screen.getByRole('button', { name: /Volgr/ })
        expect(within(volgr).getByRole('img', { name: 'Warrior class' })).toBeInTheDocument()
        const kattly = screen.getByRole('button', { name: /Kattly/ })
        expect(within(kattly).getByRole('img', { name: 'Vitner Weaver class' })).toBeInTheDocument()
    })

    it('shows the Warrior icon for Volgr in the switcher, the header and the feats', async () => {
        await start()
        expect(
            within(switcherChip('Volgr')).getByRole('img', { name: 'Warrior class' })
        ).toBeInTheDocument()
        expect(
            within(heroHeader('Volgr')).getByRole('img', { name: 'Warrior class' })
        ).toBeInTheDocument()
        // Beside the class picker, and on each of the 4 class feats.
        expect(within(progressPanel()).getAllByRole('img', { name: 'Warrior class' })).toHaveLength(
            5
        )
    })

    it('shows no class icon for a custom hero with no class, until a class is chosen', async () => {
        const user = await start()
        expect(
            within(switcherChip('Astrid')).queryByRole('img', { name: CLASS_ICON })
        ).not.toBeInTheDocument()

        await user.click(switcherChip('Astrid'))
        expect(
            within(heroHeader('Astrid')).queryByRole('img', { name: CLASS_ICON })
        ).not.toBeInTheDocument()
        expect(
            within(progressPanel()).queryByRole('img', { name: CLASS_ICON })
        ).not.toBeInTheDocument()

        await user.selectOptions(within(progressPanel()).getByRole('combobox'), 'Bard')
        expect(
            within(switcherChip('Astrid')).getByRole('img', { name: 'Bard class' })
        ).toBeInTheDocument()
        expect(
            within(heroHeader('Astrid')).getByRole('img', { name: 'Bard class' })
        ).toBeInTheDocument()
    })

    it('shows no icon for an expansion class with no official icon', async () => {
        const user = await start()
        await user.click(switcherChip('Astrid'))
        await user.selectOptions(within(progressPanel()).getByRole('combobox'), 'Warlock')
        expect(
            within(switcherChip('Astrid')).queryByRole('img', { name: CLASS_ICON })
        ).not.toBeInTheDocument()
    })

    it('shows the class icon in the party list of the Manage page', async () => {
        const user = await start()
        await user.click(screen.getByRole('link', { name: /Manage/ }))
        const party = screen.getByRole('region', { name: 'Party' })
        const rows = within(party).getAllByRole('listitem')
        const [volgr, astrid] = rows
        if (!volgr || !astrid) throw new Error('Missing party rows')
        expect(within(volgr).getByRole('img', { name: 'Warrior class' })).toBeInTheDocument()
        expect(within(astrid).queryByRole('img', { name: CLASS_ICON })).not.toBeInTheDocument()
    })
})
