import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { typeNumber } from './test/steppers'
import { smallControls } from './test/tap-targets'
import { openFoldedPanels } from './test/folds'

type User = ReturnType<typeof userEvent.setup>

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

const kindsPanel = () => within(screen.getByRole('region', { name: 'Enemy kinds' }))
const mapPanel = () => within(screen.getByRole('region', { name: 'Enemies still on the map' }))
const planning = () =>
    within(screen.getByRole('region', { name: /^Combat (planning|resolution)$/ }))
const enemies = () => within(planning().getByRole('region', { name: 'Enemies' }))
const enemy = (label: string) => within(enemies().getByRole('listitem', { name: label }))
const onMap = (label: string) => within(mapPanel().getByRole('listitem', { name: label }))

/** A Draugr kind (health 5, attack 3, defense 2). */
const addDraugr = async (user: User) => {
    await user.click(kindsPanel().getByRole('button', { name: 'New enemy kind' }))
    const form = within(kindsPanel().getByRole('form', { name: 'New enemy kind' }))
    await user.type(form.getByLabelText('Name'), 'Draugr')
    for (const [label, value] of [
        ['Health', 5],
        ['Attack', 3],
        ['Defense', 2]
    ] as const) {
        await user.clear(form.getByLabelText(label))
        await user.type(form.getByLabelText(label), String(value))
    }
    await user.click(form.getByRole('button', { name: 'Save' }))
}

/** Lydana against 2 Draugr: Draugr 1 takes 3 damage, then "Combat over". */
const survivors = async () => {
    const user = await start()
    await addDraugr(user)
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    const picker = within(screen.getByRole('region', { name: 'Start combat' }))
    await typeNumber(user, picker, 'Number of Draugr', 2)
    await user.click(picker.getByRole('button', { name: 'Start the combat' }))
    await user.click(enemy('Draugr 1').getByRole('button', { name: 'Attack it: Draugr 1' }))
    await typeNumber(user, enemy('Draugr 1'), 'Attack total', 5)
    await user.click(enemy('Draugr 1').getByRole('button', { name: 'Deal 3 damage' }))
    await user.click(planning().getByRole('button', { name: 'Combat over' }))
    const confirm = within(planning().getByRole('group', { name: 'End the combat' }))
    expect(
        confirm.getByText(/The 2 enemies left stay on the map with their damage\./)
    ).toBeInTheDocument()
    await user.click(confirm.getByRole('button', { name: 'Confirm combat over' }))
    return user
}

describe('enemies still on the map', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
    })

    it('shows the survivors of a combat with their damage, saved with the campaign', async () => {
        await survivors()
        expect(onMap('Draugr 1').getByText('Health 2/5 · Attack 3 · Defense 2')).toBeInTheDocument()
        expect(onMap('Draugr 2').getByText('Health 5/5 · Attack 3 · Defense 2')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.enemiesOnMap.map((item) => item.damage)).toEqual([3, 0])
        // A kind that an enemy on the map uses cannot go.
        const row = within(kindsPanel().getByRole('listitem', { name: 'Draugr' }))
        expect(row.getByRole('button', { name: 'Remove Draugr' })).toBeDisabled()
    })

    it('starts a combat against an enemy picked from the map, with its damage', async () => {
        const user = await survivors()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        const picker = within(screen.getByRole('region', { name: 'Start combat' }))
        const fromMap = within(picker.getByRole('group', { name: 'Enemies still on the map' }))
        await user.click(fromMap.getByRole('checkbox', { name: /Draugr 1/ }))
        // Every button and select of the picker is a tap target of 44 px at least.
        expect(
            smallControls([...picker.getAllByRole('button'), ...picker.getAllByRole('combobox')])
        ).toEqual([])
        await user.click(picker.getByRole('button', { name: 'One more Draugr' }))
        await user.click(picker.getByRole('button', { name: 'Start the combat' }))
        expect(enemy('Draugr 1').getByText('Health 2/5')).toBeInTheDocument()
        expect(enemy('Draugr 2').getByText('Health 5/5')).toBeInTheDocument()
        // The other survivor stays on the map.
        expect(onMap('Draugr').getByText('Health 5/5 · Attack 3 · Defense 2')).toBeInTheDocument()
    })

    it('removes an enemy from the map after a confirmation', async () => {
        const user = await survivors()
        await user.click(
            onMap('Draugr 2').getByRole('button', { name: 'Remove Draugr 2 from the map' })
        )
        const confirm = within(
            mapPanel().getByRole('group', { name: 'Remove Draugr 2 from the map' })
        )
        await user.click(confirm.getByRole('button', { name: 'Keep it' }))
        expect(mapPanel().getByRole('listitem', { name: 'Draugr 2' })).toBeInTheDocument()

        await user.click(
            onMap('Draugr 2').getByRole('button', { name: 'Remove Draugr 2 from the map' })
        )
        await user.click(
            within(
                mapPanel().getByRole('group', { name: 'Remove Draugr 2 from the map' })
            ).getByRole('button', { name: 'Confirm removal' })
        )
        expect(mapPanel().queryByRole('listitem', { name: /Draugr 2/ })).toBeNull()
        expect(onMap('Draugr').getByText('Health 2/5 · Attack 3 · Defense 2')).toBeInTheDocument()

        await user.click(
            onMap('Draugr').getByRole('button', { name: 'Remove Draugr from the map' })
        )
        await user.click(screen.getByRole('button', { name: 'Confirm removal' }))
        expect(screen.queryByRole('region', { name: 'Enemies still on the map' })).toBeNull()
        expect(loadAppData().campaigns[0]?.enemiesOnMap).toEqual([])
    })
})

describe('"End adventure" and the enemies still on the map', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
    })

    it('sends every enemy on the map back to the box, and an undo brings them back', async () => {
        const user = await survivors()
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        expect(
            screen.getByText(/every enemy still on the map goes back to the box/)
        ).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(screen.queryByRole('region', { name: 'Enemies still on the map' })).toBeNull()
        expect(loadAppData().campaigns[0]?.enemiesOnMap).toEqual([])

        await user.click(screen.getByRole('button', { name: 'Undo end adventure' }))
        expect(onMap('Draugr 1').getByText('Health 2/5 · Attack 3 · Defense 2')).toBeInTheDocument()
        expect(onMap('Draugr 2').getByText('Health 5/5 · Attack 3 · Defense 2')).toBeInTheDocument()
    })
})
