import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

const renderApp = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    )

const customField = () => screen.getByLabelText('Custom character')

/** New campaign with a name and Volgr picked, and a custom name typed but not added yet. */
const fillIn = async () => {
    const user = userEvent.setup()
    renderApp('/new')
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    await user.click(screen.getByRole('button', { name: /Volgr/ }))
    await user.type(customField(), 'Astrid')
    return user
}

/** The custom name is listed, and the page still holds the name and the pick. */
const expectStillOnNewCampaign = () => {
    expect(screen.getByRole('heading', { level: 1, name: 'New campaign' })).toBeInTheDocument()
    const customs = screen.getByRole('list', { name: 'Custom characters' })
    expect(within(customs).getByText('Astrid')).toBeInTheDocument()
    expect(customField()).toHaveValue('')
    expect(screen.getByLabelText('Campaign name')).toHaveValue('Winter')
    expect(screen.getByRole('button', { name: /Volgr/ })).toHaveAttribute('aria-pressed', 'true')
    expect(loadAppData().campaigns).toHaveLength(0)
}

const partyOfTheCampaign = () =>
    loadAppData().campaigns[0]?.characters.map((character) => character.name)

describe('New campaign', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('has no form inside another form', () => {
        const { container } = renderApp('/new')
        expect(container.querySelectorAll('form form')).toHaveLength(0)
    })

    it('adds a custom character with Add and stays on the page', async () => {
        const user = await fillIn()
        await user.click(screen.getByRole('button', { name: 'Add' }))
        expectStillOnNewCampaign()
    })

    it('adds a custom character with Enter and stays on the page', async () => {
        const user = await fillIn()
        await user.type(customField(), '{Enter}')
        expectStillOnNewCampaign()
    })

    it('keeps the focus in the custom character field after Add', async () => {
        const user = await fillIn()
        await user.click(screen.getByRole('button', { name: 'Add' }))
        expect(customField()).toHaveFocus()
    })

    it('does nothing on Enter in an empty custom character field', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        await user.click(screen.getByRole('button', { name: /Volgr/ }))
        await user.type(customField(), '{Enter}')
        expect(screen.getByRole('heading', { level: 1, name: 'New campaign' })).toBeInTheDocument()
        expect(screen.queryByRole('list', { name: 'Custom characters' })).not.toBeInTheDocument()
        expect(loadAppData().campaigns).toHaveLength(0)
    })

    it('starts the campaign with the roster heroes and the custom characters', async () => {
        const user = await fillIn()
        await user.click(screen.getByRole('button', { name: 'Add' }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        expect(screen.getByRole('heading', { level: 1, name: 'Volgr' })).toBeInTheDocument()
        expect(partyOfTheCampaign()).toEqual(['Volgr', 'Astrid'])
    })

    it('starts the campaign with Enter in the campaign name', async () => {
        const user = await fillIn()
        await user.click(screen.getByRole('button', { name: 'Add' }))
        await user.type(screen.getByLabelText('Campaign name'), '{Enter}')
        expect(partyOfTheCampaign()).toEqual(['Volgr', 'Astrid'])
    })
})

describe('Manage, add characters', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('adds a custom character with Add and with Enter', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        await user.click(screen.getByRole('button', { name: /Volgr/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        await user.click(screen.getByRole('link', { name: 'Manage' }))

        await user.type(customField(), 'Astrid')
        await user.click(screen.getByRole('button', { name: 'Add' }))
        await user.type(customField(), 'Brand{Enter}')

        expect(customField()).toHaveValue('')
        const party = screen.getByRole('region', { name: 'Party' })
        expect(within(party).getByDisplayValue('Astrid')).toBeInTheDocument()
        expect(within(party).getByDisplayValue('Brand')).toBeInTheDocument()
        expect(partyOfTheCampaign()).toEqual(['Volgr', 'Astrid', 'Brand'])
    })
})
