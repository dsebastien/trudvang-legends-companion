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

/** The summary of the box of the roster picker with this name. */
const summaryOf = (box: string) => {
    const summary = screen.getByRole('heading', { level: 3, name: box }).closest('summary')
    if (!summary) throw new Error(`No box ${box}`)
    return summary
}

const boxSummaries = () =>
    [...document.querySelectorAll('.roster-box > summary')].map((summary) => summary.textContent)

const openBoxes = () =>
    [...document.querySelectorAll('.roster-box[open] h3')].map((heading) => heading.textContent)

const openBox = async (user: ReturnType<typeof userEvent.setup>, box: string) => {
    await user.click(summaryOf(box))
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

    it('groups the roster by box, with only the Core box open, and shows the class of each hero', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        expect(boxSummaries()).toEqual([
            'Core box6 heroes',
            'Lost Stories13 heroes',
            'Westmark6 heroes',
            'Wildland4 heroes',
            'Darkwoods3 heroes',
            'Muspelheim5 heroes'
        ])
        expect(openBoxes()).toEqual(['Core box'])
        expect(screen.getByRole('button', { name: /Volgr/ })).toBeVisible()
        expect(screen.getByRole('button', { name: /Johrus/, hidden: true })).not.toBeVisible()

        await openBox(user, 'Darkwoods')
        const darkwoods = screen.getByRole('list', { name: 'Darkwoods' })
        expect(within(darkwoods).getByRole('button', { name: /Johrus/ })).toHaveTextContent(
            'Demon Hunter'
        )
        await openBox(user, 'Lost Stories')
        const lostStories = screen.getByRole('list', { name: 'Lost Stories' })
        expect(within(lostStories).getByRole('button', { name: /Hjalmar/ })).toHaveTextContent(
            'Warrior'
        )
        await openBox(user, 'Muspelheim')
        const muspelheim = screen.getByRole('list', { name: 'Muspelheim' })
        expect(within(muspelheim).getByRole('button', { name: /Morkka/ })).toHaveTextContent(
            'Choose a class'
        )
        const inOpenBoxes = screen
            .getAllByRole('button', { pressed: false })
            .filter((button) => button.closest('details')?.open)
        expect(inOpenBoxes).toHaveLength(6 + 13 + 3 + 5)
    })

    it('reaches the boxes with the keyboard, counts the picked heroes and keeps them open', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        screen.getByLabelText('Campaign name').focus()
        await user.tab()
        expect(summaryOf('Core box')).toHaveFocus()
        await openBox(user, 'Wildland')
        expect(openBoxes()).toEqual(['Core box', 'Wildland'])
        await user.click(screen.getByRole('button', { name: /Ulf/ }))
        expect(summaryOf('Wildland')).toHaveTextContent('Wildland4 heroes, 1 picked')
        await user.click(screen.getByRole('button', { name: /Volgr/ }))
        expect(summaryOf('Core box')).toHaveTextContent('Core box6 heroes, 1 picked')
        expect(openBoxes()).toEqual(['Core box', 'Wildland'])
    })

    it('starts a custom hero with an empty bag and no max health', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Westmark')
        await user.type(screen.getByLabelText('Custom character'), 'Astrid')
        await user.click(screen.getByRole('button', { name: 'Add' }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        const [astrid] = loadAppData().campaigns[0]?.characters ?? []
        expect(astrid?.template).toBeNull()
        expect(astrid?.runes.every((rune) => rune.count === 0)).toBe(true)
        expect(astrid?.maxHealth).toBeNull()
        expect(astrid?.progress.heroClass).toBeNull()
    })

    it('starts Sigge with the bag and the max health of his hero card', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Westmark')
        await openBox(user, 'Westmark')
        await user.click(screen.getByRole('button', { name: /Sigge/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        const [sigge] = loadAppData().campaigns[0]?.characters ?? []
        expect(sigge?.template).toBe('Sigge')
        expect(sigge?.runes.reduce((sum, rune) => sum + rune.count, 0)).toBe(15)
        expect(sigge?.progress.heroClass).toBeNull()
    })
})

describe('New campaign, why Start is off', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    const startButton = () => screen.getByRole('button', { name: /Start the campaign/ })
    const missingSteps = () =>
        screen.queryByRole('list', { name: 'Missing steps' })
            ? within(screen.getByRole('list', { name: 'Missing steps' }))
                  .getAllByRole('listitem')
                  .map((item) => item.textContent)
            : []

    it('says both steps on an empty page, linked to the button', () => {
        renderApp('/new')
        expect(startButton()).toBeDisabled()
        expect(missingSteps()).toEqual(['Name the campaign', 'Pick at least 1 hero'])
        expect(startButton()).toHaveAccessibleDescription('Name the campaign Pick at least 1 hero')
    })

    it('says only the name when a hero is picked', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.click(screen.getByRole('button', { name: /Volgr/ }))
        expect(startButton()).toBeDisabled()
        expect(missingSteps()).toEqual(['Name the campaign'])
        expect(startButton()).toHaveAccessibleDescription('Name the campaign')
    })

    it('says only the hero when the campaign has a name', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), '   ')
        expect(missingSteps()).toEqual(['Name the campaign', 'Pick at least 1 hero'])
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        expect(startButton()).toBeDisabled()
        expect(missingSteps()).toEqual(['Pick at least 1 hero'])
        expect(startButton()).toHaveAccessibleDescription('Pick at least 1 hero')
    })

    it('does not start the campaign on Enter in the name with no hero', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Winter{Enter}')
        expect(screen.getByRole('heading', { level: 1, name: 'New campaign' })).toBeInTheDocument()
        expect(missingSteps()).toEqual(['Pick at least 1 hero'])
        expect(loadAppData().campaigns).toHaveLength(0)
    })

    it('says nothing and turns the button on when nothing is missing', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        await user.click(screen.getByRole('button', { name: /Volgr/ }))
        expect(startButton()).toBeEnabled()
        expect(missingSteps()).toEqual([])
        expect(startButton()).not.toHaveAttribute('aria-describedby')
    })

    it('counts a custom character as a hero', async () => {
        const user = userEvent.setup()
        renderApp('/new')
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        await user.type(customField(), 'Astrid{Enter}')
        expect(startButton()).toBeEnabled()
        expect(missingSteps()).toEqual([])
    })

    it('shows an example name as a placeholder, not as a value', () => {
        renderApp('/new')
        const field = screen.getByLabelText('Campaign name')
        expect(field).toHaveValue('')
        expect(field).toHaveAttribute('placeholder', 'For example: The Winter of the Giants')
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
        expect(summaryOf('Core box')).toHaveTextContent('Core box5 heroes')
        expect(openBoxes()).toEqual(['Core box'])
        await openBox(user, 'Wildland')
        const ulf = within(add).getByRole('button', { name: /Ulf/ })
        expect(ulf).toHaveTextContent('Warlord')
        await user.click(ulf)
        expect(partyOfTheCampaign()).toEqual(['Volgr', 'Ulf'])
    })
})
