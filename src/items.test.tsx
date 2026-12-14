import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { MAX_ITEMS } from './domain/items'
import { loadAppData, saveAppData } from './store/storage'

/** A campaign with Lydana, a Dimwalker: her deck holds Dimwalker's Texts. */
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

type User = Awaited<ReturnType<typeof start>>

const deckPanel = () => screen.getByRole('group', { name: 'Items deck' })
const deck = () => within(deckPanel()).getByRole('list', { name: 'Items in the deck' })
const deckNames = () =>
    within(deck())
        .getAllByRole('listitem')
        .map((row) => row.querySelector('.item-name')?.textContent)
const combatItems = () =>
    within(screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })).getByRole(
        'region',
        {
            name: 'Items'
        }
    )
const savedHero = () => loadAppData().campaigns[0]?.characters[0]

const addForm = () => within(deckPanel()).queryByRole('form', { name: 'Add an item' })
/** The button that opens the add form: the form stays closed until then. */
const addButton = () => within(deckPanel()).getByRole('button', { name: 'Add item' })

const addTyped = async (user: User, name: string, where: 'Top' | 'Bottom') => {
    await user.click(addButton())
    const form = within(deckPanel()).getByRole('form', { name: 'Add an item' })
    await user.click(within(form).getByRole('radio', { name: `${where} of the deck` }))
    await user.type(within(form).getByLabelText('Item name'), name)
    const cost = within(form).getByLabelText('Cost in Chronicle points')
    await user.clear(cost)
    await user.type(cost, '1')
    await user.type(within(form).getByLabelText('Effect lines, one per line'), 'Heal 2 health')
    await user.click(within(form).getByRole('button', { name: 'Add item' }))
}

describe('Items deck', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('shows the starting item of the class as the active item', () => {
        return start().then(() => {
            const [row] = within(deck()).getAllByRole('listitem')
            if (!row) throw new Error('No item')
            expect(within(row).getByText("Dimwalker's Texts")).toBeInTheDocument()
            expect(within(row).getByText('Active')).toBeInTheDocument()
            expect(within(row).getByText('2 Chronicle points')).toBeInTheDocument()
            expect(within(row).getByText('3 damage')).toBeInTheDocument()
            expect(
                within(row).getByText('1 Chronicle point if the target is a Draugr')
            ).toBeInTheDocument()
        })
    })

    it('opens the add form only on Add item, and closes it after Add or Cancel', async () => {
        const user = await start()
        expect(addForm()).toBeNull()
        await user.click(addButton())
        const form = addForm()
        if (!form) throw new Error('No add form')
        expect(within(form).getByLabelText('Item name')).toHaveFocus()
        expect(within(deckPanel()).getAllByRole('button', { name: 'Add item' })).toHaveLength(1)

        await user.type(within(form).getByLabelText('Item name'), 'Rope')
        await user.click(within(form).getByRole('button', { name: 'Cancel' }))
        expect(addForm()).toBeNull()
        expect(addButton()).toHaveFocus()
        expect(deckNames()).toEqual(["Dimwalker's Texts"])

        await addTyped(user, 'Horn', 'Bottom')
        expect(addForm()).toBeNull()
        expect(addButton()).toHaveFocus()
        expect(deckNames()).toEqual(["Dimwalker's Texts", 'Horn'])
        // The form opens empty again.
        await user.click(addButton())
        expect(within(deckPanel()).getByLabelText('Item name')).toHaveValue('')
    })

    it('takes the focus to the deck when an add fills it, as Add item is off then', async () => {
        const user = await start()
        // A deck one item short of full, saved and loaded again.
        const data = loadAppData()
        const hero = data.campaigns[0]?.characters[0]
        if (!hero) throw new Error('No hero')
        hero.items = Array.from({ length: MAX_ITEMS - 1 }, (_, index) => ({
            id: `item-${String(index)}`,
            kind: 'typed' as const,
            name: `Torch ${String(index + 1)}`,
            cost: 0,
            instant: false,
            effects: []
        }))
        saveAppData(data)
        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${data.campaigns[0]?.id ?? ''}`]}>
                <App />
            </MemoryRouter>
        )

        await addTyped(user, 'Rope', 'Bottom')
        expect(deckNames()).toHaveLength(MAX_ITEMS)
        expect(addButton()).toBeDisabled()
        expect(deck()).toHaveFocus()

        // A removal turns "Add item" on again, and it takes the focus.
        await user.click(within(deck()).getByRole('button', { name: 'Remove Rope' }))
        await user.click(within(deck()).getByRole('button', { name: 'Confirm remove' }))
        expect(addButton()).toBeEnabled()
        expect(addButton()).toHaveFocus()
    })

    it('adds at the top or the bottom, moves, removes after a confirmation, and undoes', async () => {
        const user = await start()
        await addTyped(user, 'Rope', 'Bottom')
        await addTyped(user, 'Horn', 'Top')
        expect(deckNames()).toEqual(['Horn', "Dimwalker's Texts", 'Rope'])
        expect(within(deck()).getAllByText('Heal 2 health')).toHaveLength(2)

        await user.click(within(deck()).getByRole('button', { name: 'Move Horn down' }))
        expect(deckNames()).toEqual(["Dimwalker's Texts", 'Horn', 'Rope'])
        expect(
            within(deck()).getByRole('button', { name: "Move Dimwalker's Texts up" })
        ).toBeDisabled()

        // Remove asks first, with the focus on the confirmation; Keep takes it back to Remove.
        await user.click(within(deck()).getByRole('button', { name: 'Remove Rope' }))
        expect(within(deck()).getByRole('button', { name: 'Confirm remove' })).toHaveFocus()
        await user.click(within(deck()).getByRole('button', { name: 'Keep' }))
        expect(within(deck()).getByRole('button', { name: 'Remove Rope' })).toHaveFocus()
        await user.click(within(deck()).getByRole('button', { name: 'Remove Rope' }))
        expect(deckNames()).toHaveLength(3)
        await user.click(within(deck()).getByRole('button', { name: 'Confirm remove' }))
        expect(deckNames()).toEqual(["Dimwalker's Texts", 'Horn'])
        expect(addButton()).toHaveFocus()

        await user.click(screen.getByRole('button', { name: 'Undo Lydana: item removal' }))
        expect(deckNames()).toEqual(["Dimwalker's Texts", 'Horn', 'Rope'])
        expect(savedHero()?.items).toHaveLength(3)
    })

    it('locks the order in a combat and uses the active item from the combat panel', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))

        // The deck changes only outside a combat and a test.
        const lockNote = 'Not in a combat: the deck keeps its order until the combat ends.'
        const removeButton = within(deck()).getByRole('button', {
            name: "Remove Dimwalker's Texts"
        })
        expect(removeButton).toBeDisabled()
        expect(removeButton).toHaveAccessibleDescription(lockNote)
        expect(
            within(deck()).getByRole('button', { name: "Move Dimwalker's Texts down" })
        ).toHaveAccessibleDescription(lockNote)
        expect(addForm()).toBeNull()
        expect(within(deckPanel()).queryByRole('button', { name: 'Add item' })).toBeNull()

        // In planning, only an Instant item.
        const use = () => within(combatItems()).getByRole('button', { name: /^Use / })
        expect(use()).toBeDisabled()
        expect(use()).toHaveAccessibleDescription(
            'Not Instant: use it after Start resolution (R p.25).'
        )

        const planning = screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
        await user.click(within(planning).getByRole('button', { name: 'Stop drawing' }))
        await user.click(within(planning).getByRole('button', { name: 'Start resolution' }))
        // The empty Miss track triggers the permanent status: Lydana gains 1 Chronicle point.
        expect(use()).toHaveAccessibleDescription('Needs 2 Chronicle points: Lydana has 1.')

        const tracks = screen.getByRole('region', { name: 'Health and Chronicle points' })
        await user.click(within(tracks).getByRole('button', { name: 'Gain 1 Chronicle point' }))
        expect(use()).toBeEnabled()
        await user.click(use())
        expect(savedHero()?.chroniclePoints).toBe(0)

        // Back at the top of a deck of 1, the item waits for the next combat.
        expect(use()).toBeDisabled()
        expect(use()).toHaveAccessibleDescription('Used in this combat: once per combat (R p.14).')
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: item use' }))
        expect(savedHero()?.chroniclePoints).toBe(2)
        expect(use()).toBeEnabled()
    })

    it('offers the starting item of the class when the deck has lost it', async () => {
        const user = await start()
        await user.click(within(deck()).getByRole('button', { name: "Remove Dimwalker's Texts" }))
        await user.click(within(deck()).getByRole('button', { name: 'Confirm remove' }))
        expect(within(deckPanel()).queryByRole('list', { name: 'Items in the deck' })).toBeNull()
        await user.click(addButton())
        await user.click(within(deckPanel()).getByRole('button', { name: "Add Dimwalker's Texts" }))
        expect(deckNames()).toEqual(["Dimwalker's Texts"])
        expect(addForm()).toBeNull()
        await user.click(addButton())
        expect(
            within(deckPanel()).queryByRole('button', { name: "Add Dimwalker's Texts" })
        ).toBeNull()
    })
})
