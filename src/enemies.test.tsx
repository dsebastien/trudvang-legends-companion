import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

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
const planning = () =>
    within(screen.getByRole('region', { name: /^Combat (planning|resolution)$/ }))
const enemies = () => within(planning().getByRole('region', { name: 'Enemies' }))
const enemy = (label: string) => within(enemies().getByRole('listitem', { name: label }))

/** Types an enemy kind in the form of the Enemy kinds panel. */
const addKind = async (
    user: User,
    {
        name,
        health,
        attack,
        defense
    }: { name: string; health: number; attack: number; defense: number }
) => {
    await user.click(kindsPanel().getByRole('button', { name: 'New enemy kind' }))
    const form = within(kindsPanel().getByRole('form', { name: 'New enemy kind' }))
    await user.type(form.getByLabelText('Name'), name)
    for (const [label, value] of [
        ['Health', health],
        ['Attack', attack],
        ['Defense', defense]
    ] as const) {
        await user.clear(form.getByLabelText(label))
        await user.type(form.getByLabelText(label), String(value))
    }
    await user.type(form.getByLabelText('Ability 1'), 'Poison')
    await user.click(form.getByRole('button', { name: 'Save' }))
}

/** Starts a combat of Lydana against the enemies picked, by kind name. */
const startCombat = async (user: User, picks: Record<string, number>) => {
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    const picker = within(screen.getByRole('region', { name: 'Start combat' }))
    for (const [name, count] of Object.entries(picks)) {
        const field = picker.getByLabelText(`Number of ${name}`)
        await user.clear(field)
        await user.type(field, String(count))
    }
    await user.click(picker.getByRole('button', { name: 'Start the combat' }))
}

const attack = async (user: User, label: string, total: number) => {
    await user.click(enemy(label).getByRole('button', { name: `Attack ${label}` }))
    await user.type(enemy(label).getByLabelText('Attack total'), String(total))
    await user.click(enemy(label).getByRole('button', { name: /^Deal \d+ damage$/ }))
}

describe('enemies', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.restoreAllMocks()
    })

    it('adds, edits and removes an enemy kind, saved with the campaign', async () => {
        const user = await start()
        expect(kindsPanel().getByText(/No enemy kind yet/)).toBeInTheDocument()
        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        const row = within(kindsPanel().getByRole('listitem', { name: 'Draugr' }))
        expect(row.getByText('Health 5 · Attack 3 · Defense 2')).toBeInTheDocument()
        expect(row.getByText('Ability 1: Poison')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.enemyKinds).toHaveLength(1)

        await user.click(row.getByRole('button', { name: 'Edit Draugr' }))
        const form = within(kindsPanel().getByRole('form', { name: 'Edit Draugr' }))
        await user.clear(form.getByLabelText('Health'))
        await user.type(form.getByLabelText('Health'), '7')
        await user.click(form.getByLabelText('Boss'))
        await user.click(form.getByRole('button', { name: 'Save' }))
        const edited = within(kindsPanel().getByRole('listitem', { name: 'Draugr' }))
        expect(edited.getByText('Health 7 · Attack 3 · Defense 2')).toBeInTheDocument()
        expect(edited.getByText('Boss')).toBeInTheDocument()

        await user.click(edited.getByRole('button', { name: 'Remove Draugr' }))
        expect(kindsPanel().queryByRole('listitem', { name: 'Draugr' })).not.toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.enemyKinds).toEqual([])
    })

    it('fights the enemies picked at the start, until the last one falls', async () => {
        const user = await start()
        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        await startCombat(user, { Draugr: 2 })

        expect(enemy('Draugr 1').getByText('Health 5/5')).toBeInTheDocument()
        expect(enemy('Draugr 1').getByText('Attack 3')).toBeInTheDocument()
        expect(enemy('Draugr 1').getByText('Defense 2')).toBeInTheDocument()
        // The region is not free while an enemy stands.
        expect(planning().queryByRole('button', { name: 'Enemies defeated' })).toBeNull()
        // A kind in use cannot go.
        const row = within(kindsPanel().getByRole('listitem', { name: 'Draugr' }))
        expect(row.getByRole('button', { name: 'Remove Draugr' })).toBeDisabled()

        // Attack total 6 against defense 2: 4 damage.
        await user.click(enemy('Draugr 1').getByRole('button', { name: 'Attack Draugr 1' }))
        await user.type(enemy('Draugr 1').getByLabelText('Attack total'), '6')
        expect(enemy('Draugr 1').getByRole('button', { name: 'Deal 4 damage' })).toBeEnabled()
        await user.click(enemy('Draugr 1').getByRole('button', { name: 'Deal 4 damage' }))
        expect(enemy('Draugr 1').getByText('Health 1/5')).toBeInTheDocument()

        await user.click(enemy('Draugr 2').getByRole('button', { name: 'Defeat Draugr 2' }))
        expect(enemy('Draugr 2').getByText('Defeated')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /Undo enemy defeat/ }))
        expect(enemy('Draugr 2').getByText('Health 5/5')).toBeInTheDocument()
        await user.click(enemy('Draugr 2').getByRole('button', { name: 'Defeat Draugr 2' }))

        // 7 against defense 2 is 5, but only 1 health is left: the rest is lost.
        await attack(user, 'Draugr 1', 7)
        expect(enemy('Draugr 1').getByText('Defeated')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.combats[0]?.enemies?.[0]?.damage).toBe(5)

        expect(planning().getByText(/Every enemy is defeated/)).toBeInTheDocument()
        await user.click(planning().getByRole('button', { name: 'Enemies defeated' }))
        const confirm = within(planning().getByRole('group', { name: 'End the combat' }))
        await user.click(confirm.getByRole('button', { name: 'Confirm enemies defeated' }))
        expect(loadAppData().campaigns[0]?.combats).toEqual([])
        expect(loadAppData().campaigns[0]?.characters[0]?.progress.xp).toBe(1)
    })

    it('starts a combat with no enemy when the campaign has no enemy kind', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        const picker = within(screen.getByRole('region', { name: 'Start combat' }))
        expect(picker.getByText(/No enemy kind yet/)).toBeInTheDocument()
        await user.click(picker.getByRole('button', { name: 'Start the combat' }))
        expect(planning().queryByRole('region', { name: 'Enemies' })).toBeNull()
        expect(planning().getByRole('button', { name: 'Enemies defeated' })).toBeInTheDocument()
    })

    it('gives the focus back to the enemy after an attack, a Cancel or Escape', async () => {
        const user = await start()
        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        await startCombat(user, { Draugr: 2 })
        const attackButton = () =>
            enemy('Draugr 1').getByRole('button', { name: 'Attack Draugr 1' })

        await user.click(attackButton())
        expect(enemy('Draugr 1').getByLabelText('Attack total')).toHaveFocus()
        await user.click(enemy('Draugr 1').getByRole('button', { name: 'Cancel' }))
        expect(attackButton()).toHaveFocus()

        await user.click(attackButton())
        await user.keyboard('{Escape}')
        expect(enemy('Draugr 1').queryByLabelText('Attack total')).toBeNull()
        expect(attackButton()).toHaveFocus()

        await user.click(attackButton())
        await user.keyboard('6{Enter}')
        expect(enemy('Draugr 1').getByText('Health 1/5')).toBeInTheDocument()
        expect(attackButton()).toHaveFocus()
    })

    it('gives the focus to the Enemies heading when an enemy falls', async () => {
        const user = await start()
        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        await startCombat(user, { Draugr: 2 })
        const heading = () => enemies().getByRole('heading', { name: /Enemies/ })

        await user.click(enemy('Draugr 2').getByRole('button', { name: 'Defeat Draugr 2' }))
        expect(heading()).toHaveFocus()

        await user.click(enemy('Draugr 1').getByRole('button', { name: 'Attack Draugr 1' }))
        await user.keyboard('9{Enter}')
        expect(enemy('Draugr 1').getByText('Defeated')).toBeInTheDocument()
        expect(heading()).toHaveFocus()
    })

    it('gives the focus back to Edit or New enemy kind when a kind form closes', async () => {
        const user = await start()
        const newButton = () => kindsPanel().getByRole('button', { name: 'New enemy kind' })
        await user.click(newButton())
        await user.keyboard('{Escape}')
        expect(kindsPanel().queryByRole('form', { name: 'New enemy kind' })).toBeNull()
        expect(newButton()).toHaveFocus()

        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        expect(newButton()).toHaveFocus()

        const edit = () => kindsPanel().getByRole('button', { name: 'Edit Draugr' })
        await user.click(edit())
        await user.click(
            within(kindsPanel().getByRole('form', { name: 'Edit Draugr' })).getByRole('button', {
                name: 'Save'
            })
        )
        expect(edit()).toHaveFocus()
        await user.click(edit())
        await user.click(
            within(kindsPanel().getByRole('form', { name: 'Edit Draugr' })).getByRole('button', {
                name: 'Cancel'
            })
        )
        expect(edit()).toHaveFocus()
        await user.click(edit())
        await user.keyboard('{Escape}')
        expect(edit()).toHaveFocus()

        await user.click(kindsPanel().getByRole('button', { name: 'Remove Draugr' }))
        expect(kindsPanel().getByRole('heading', { name: 'Enemy kinds' })).toHaveFocus()
    })

    it('names the enemies that an edit defeats, and defeats them on Save', async () => {
        const user = await start()
        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        await startCombat(user, { Draugr: 2 })
        await attack(user, 'Draugr 1', 6)
        expect(enemy('Draugr 1').getByText('Health 1/5')).toBeInTheDocument()

        await user.click(kindsPanel().getByRole('button', { name: 'Edit Draugr' }))
        const form = within(kindsPanel().getByRole('form', { name: 'Edit Draugr' }))
        const health = form.getByLabelText('Health')
        await user.clear(health)
        await user.type(health, '9')
        expect(form.queryByText(/Saving defeats/)).toBeNull()
        await user.clear(health)
        await user.type(health, '3')
        expect(form.getByText('Saving defeats Draugr 1 (4 damage).')).toBeInTheDocument()
        await user.click(form.getByRole('button', { name: 'Save' }))

        expect(enemy('Draugr 1').getByText('Defeated')).toBeInTheDocument()
        expect(enemy('Draugr 1').getByText('Health 0/3')).toBeInTheDocument()
        expect(enemy('Draugr 2').getByText('Health 3/3')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /Undo enemy kind change/ }))
        expect(enemy('Draugr 1').getByText('Health 1/5')).toBeInTheDocument()
    })
})
