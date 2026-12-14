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

    it('groups the roster by box and shows the class of each hero', () => {
        renderApp('/new')
        const boxes = screen
            .getAllByRole('heading', { level: 3 })
            .map((heading) => heading.textContent)
        expect(boxes).toEqual([
            'Core box',
            'Lost Stories',
            'Westmark',
            'Wildland',
            'Darkwoods',
            'Muspelheim'
        ])
        expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(37)
        const darkwoods = screen.getByRole('list', { name: 'Darkwoods' })
        expect(within(darkwoods).getByRole('button', { name: /Johrus/ })).toHaveTextContent(
            'Demon Hunter'
        )
        const lostStories = screen.getByRole('list', { name: 'Lost Stories' })
        expect(within(lostStories).getByRole('button', { name: /Hjalmar/ })).toHaveTextContent(
            'Warrior'
        )
        const muspelheim = screen.getByRole('list', { name: 'Muspelheim' })
        expect(within(muspelheim).getByRole('button', { name: /Morkka/ })).toHaveTextContent(
            'No class'
        )
    })

    it('starts an expansion hero with an empty bag and no max health', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Westmark')
        await user.click(screen.getByRole('button', { name: /Sigge/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        const [sigge] = loadAppData().campaigns[0]?.characters ?? []
        expect(sigge?.template).toBe('Sigge')
        expect(sigge?.runes.every((rune) => rune.count === 0)).toBe(true)
        expect(sigge?.maxHealth).toBeNull()
        expect(sigge?.progress.heroClass).toBeNull()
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

    it('offers the expansion heroes with their class, and not the heroes in the campaign', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        await user.click(screen.getByRole('button', { name: /Volgr/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        await user.click(screen.getByRole('link', { name: 'Manage' }))

        const add = screen.getByRole('region', { name: 'Add characters' })
        expect(within(add).queryByRole('button', { name: /Volgr/ })).not.toBeInTheDocument()
        const ulf = within(add).getByRole('button', { name: /Ulf/ })
        expect(ulf).toHaveTextContent('Warlord')
        await user.click(ulf)
        expect(partyOfTheCampaign()).toEqual(['Volgr', 'Ulf'])
    })
})
