import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { stepperNumber, typeNumber } from './test/steppers'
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
    for (const [name, count] of Object.entries(picks))
        await typeNumber(user, picker, `Number of ${name}`, count)
    await user.click(picker.getByRole('button', { name: 'Start the combat' }))
}

/** "Defeat" waits in the "More" menu of the enemy. */
const defeat = async (user: User, label: string) => {
    await user.click(enemy(label).getByRole('button', { name: `More for ${label}` }))
    await user.click(enemy(label).getByRole('button', { name: `Defeat ${label}` }))
}

const attack = async (user: User, label: string, total: number) => {
    await user.click(enemy(label).getByRole('button', { name: `Attack it: ${label}` }))
    await typeNumber(user, enemy(label), 'Attack total', total)
    await user.click(enemy(label).getByRole('button', { name: /^Deal \d+ damage$/ }))
}

describe('enemies', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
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

    it('asks for the effect of an ability, takes 80 characters and shows them all in the combat', async () => {
        const user = await start()
        await user.click(kindsPanel().getByRole('button', { name: 'New enemy kind' }))
        const form = within(kindsPanel().getByRole('form', { name: 'New enemy kind' }))
        expect(form.getByLabelText('Ability 1')).toHaveAttribute(
            'placeholder',
            'Name and effect, e.g. Fear: 1 hero loses 1 rune draw'
        )
        await user.type(form.getByLabelText('Name'), 'Wight')
        const eighty = 'Chill: the hero hit takes 1 more damage until the end of the round'.padEnd(
            80,
            '.'
        )
        await user.click(form.getByLabelText('Ability 1'))
        await user.paste(`${eighty}EXTRA`)
        await user.click(form.getByRole('button', { name: 'Save' }))
        expect(loadAppData().campaigns[0]?.enemyKinds[0]?.ability1).toBe(eighty)
        await startCombat(user, { Wight: 1 })
        expect(enemy('Wight').getByText(`Ability 1: ${eighty}`)).toBeVisible()
    })

    it('submits the kind form on Enter in an ability field, with no space or line break', async () => {
        const user = await start()
        await user.click(kindsPanel().getByRole('button', { name: 'New enemy kind' }))
        const form = within(kindsPanel().getByRole('form', { name: 'New enemy kind' }))
        await user.type(form.getByLabelText('Name'), 'Wight')
        await user.type(form.getByLabelText('Ability 1'), 'Chill{Enter}')
        expect(loadAppData().campaigns[0]?.enemyKinds[0]?.ability1).toBe('Chill')
        expect(kindsPanel().getByRole('listitem', { name: 'Wight' })).toBeInTheDocument()
    })

    it('says what an ability field takes, once the player has typed', async () => {
        const user = await start()
        await user.click(kindsPanel().getByRole('button', { name: 'New enemy kind' }))
        const form = within(kindsPanel().getByRole('form', { name: 'New enemy kind' }))
        await user.type(form.getByLabelText('Ability 1'), 'Chill')
        expect(form.getByText(/^Name and effect, in your own words\./)).toBeVisible()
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
        await user.click(enemy('Draugr 1').getByRole('button', { name: 'Attack it: Draugr 1' }))
        await typeNumber(user, enemy('Draugr 1'), 'Attack total', 6)
        expect(enemy('Draugr 1').getByRole('button', { name: 'Deal 4 damage' })).toBeEnabled()
        await user.click(enemy('Draugr 1').getByRole('button', { name: 'Deal 4 damage' }))
        expect(enemy('Draugr 1').getByText('Health 1/5')).toBeInTheDocument()

        await defeat(user, 'Draugr 2')
        expect(enemy('Draugr 2').getByText('Defeated')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /Undo enemy defeat/ }))
        expect(enemy('Draugr 2').getByText('Health 5/5')).toBeInTheDocument()
        await defeat(user, 'Draugr 2')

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
            enemy('Draugr 1').getByRole('button', { name: 'Attack it: Draugr 1' })

        await user.click(attackButton())
        // The focus goes to the number, not to a number field: no phone keyboard.
        expect(stepperNumber(enemy('Draugr 1'), 'Attack total')).toHaveFocus()
        expect(enemy('Draugr 1').queryByRole('spinbutton')).toBeNull()
        await user.click(enemy('Draugr 1').getByRole('button', { name: 'Cancel' }))
        expect(attackButton()).toHaveFocus()

        await user.click(attackButton())
        await user.keyboard('{Escape}')
        expect(enemy('Draugr 1').queryByRole('group', { name: 'Attack total' })).toBeNull()
        expect(attackButton()).toHaveFocus()

        await user.click(attackButton())
        // Enter on the number opens its field; Enter in the field deals the damage.
        await user.keyboard('{Enter}6{Enter}')
        expect(enemy('Draugr 1').getByText('Health 1/5')).toBeInTheDocument()
        expect(attackButton()).toHaveFocus()
    })

    it('sets the attack total with − and +, or by a tap on the number', async () => {
        const user = await start()
        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        await startCombat(user, { Draugr: 1 })
        await user.click(enemy('Draugr').getByRole('button', { name: 'Attack it: Draugr' }))
        const total = within(enemy('Draugr').getByRole('group', { name: 'Attack total' }))
        expect(stepperNumber(total, 'Attack total')).toHaveTextContent('0')
        expect(total.getByRole('button', { name: 'One less attack point' })).toBeDisabled()
        expect(enemy('Draugr').getByText(/Set the attack total of Lydana/)).toBeVisible()
        for (let step = 0; step < 4; step++)
            await user.click(total.getByRole('button', { name: 'One more attack point' }))
        expect(stepperNumber(total, 'Attack total')).toHaveTextContent('4')
        expect(enemy('Draugr').getByText('4 minus defense 2: 2 damage.')).toBeVisible()
        expect(smallControls(enemy('Draugr').getAllByRole('button'))).toEqual([])
        await typeNumber(user, enemy('Draugr'), 'Attack total', 12)
        expect(
            enemy('Draugr').getByText(/12 minus defense 2: 5 damage, the rest is lost/)
        ).toBeVisible()
    })

    it('keeps Defeat and Remove in the More menu of an enemy, away from Attack', async () => {
        const user = await start()
        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        await startCombat(user, { Draugr: 2 })
        const more = () => enemy('Draugr 2').getByRole('button', { name: 'More for Draugr 2' })
        expect(enemy('Draugr 2').queryByRole('button', { name: 'Defeat Draugr 2' })).toBeNull()
        expect(more()).toHaveAttribute('aria-expanded', 'false')
        await user.click(more())
        expect(more()).toHaveAttribute('aria-expanded', 'true')
        const menu = within(enemy('Draugr 2').getByRole('group', { name: 'More for Draugr 2' }))
        // Every control of the enemies, the menu included, is a tap target of 44 px at least.
        expect(smallControls(enemies().getAllByRole('button'))).toEqual([])
        // The menu opens on its first choice; Escape closes it, back on More.
        expect(menu.getByRole('button', { name: 'Defeat Draugr 2' })).toHaveFocus()
        await user.keyboard('{Escape}')
        expect(enemy('Draugr 2').queryByRole('group', { name: 'More for Draugr 2' })).toBeNull()
        expect(more()).toHaveFocus()

        // Remove: no confirmation, the enemy leaves the combat, not defeated; undo brings it back.
        await user.click(more())
        await user.click(
            enemy('Draugr 2').getByRole('button', { name: 'Remove Draugr 2 from this combat' })
        )
        expect(enemies().queryByRole('listitem', { name: 'Draugr 2' })).toBeNull()
        expect(enemies().getByRole('listitem', { name: 'Draugr' })).toBeInTheDocument()
        expect(enemies().getByText('1 of 1 left')).toBeInTheDocument()
        expect(enemies().getByRole('heading', { name: /Enemies/ })).toHaveFocus()
        await user.click(screen.getByRole('button', { name: /Undo enemy removal/ }))
        expect(enemies().getByText('2 of 2 left')).toBeInTheDocument()
        expect(enemy('Draugr 2').getByText('Health 5/5')).toBeInTheDocument()
    })

    it('gives the focus to the Enemies heading when an enemy falls', async () => {
        const user = await start()
        await addKind(user, { name: 'Draugr', health: 5, attack: 3, defense: 2 })
        await startCombat(user, { Draugr: 2 })
        const heading = () => enemies().getByRole('heading', { name: /Enemies/ })

        await defeat(user, 'Draugr 2')
        expect(heading()).toHaveFocus()

        await user.click(enemy('Draugr 1').getByRole('button', { name: 'Attack it: Draugr 1' }))
        await user.keyboard('{Enter}9{Enter}')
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
