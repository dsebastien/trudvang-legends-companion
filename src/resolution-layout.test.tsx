import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { openFoldedPanels } from './test/folds'

type User = ReturnType<typeof userEvent.setup>

/** A campaign with Lydana. */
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

const panel = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const planning = () => within(panel())
const hand = () => planning().getByRole('region', { name: 'Feat cards' })
const chip = () =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: /Lydana/
    })
const kindsPanel = () => within(screen.getByRole('region', { name: 'Enemy kinds' }))

/** A Draugr kind: health 5, attack 3, defense 2. */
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

/** A combat of Lydana against 1 Draugr, with 4 feat cards drawn in the app, then a stop. */
const stopAgainstDraugr = async (user: User) => {
    await addDraugr(user)
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    const picker = within(screen.getByRole('region', { name: 'Start combat' }))
    await user.selectOptions(picker.getByLabelText('Feat cards of Lydana'), 'draw')
    await user.click(picker.getByRole('button', { name: 'One more Draugr' }))
    await user.click(picker.getByRole('button', { name: 'Start the combat' }))
    await user.click(planning().getByRole('button', { name: 'Stop drawing' }))
}

/** True when `first` comes before `second` in the page. */
const isBefore = (first: HTMLElement, second: HTMLElement) =>
    (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

const effectLines = () =>
    Array.from(hand().querySelectorAll('.feat-effect')).map((line) => line.textContent)

describe('the layout of the combat panel in resolution', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('shows the planning controls until Start resolution', async () => {
        const user = await start()
        await stopAgainstDraugr(user)

        expect(planning().getByRole('heading', { level: 2, name: 'Planning' })).toBeVisible()
        expect(planning().getByText('Planning over')).toBeVisible()
        expect(planning().getByRole('button', { name: /Draw 3/ })).toBeDisabled()
        expect(planning().getByRole('button', { name: 'Stop drawing' })).toBeDisabled()
        expect(planning().getByRole('button', { name: /Exhaust hero card/ })).toBeVisible()
        expect(planning().getByRole('button', { name: 'Draw 1 more feat' })).toBeVisible()
        expect(within(hand()).getAllByRole('button', { name: /^Discard / })).toHaveLength(4)
        expect(screen.getByRole('region', { name: 'Odds' })).toBeVisible()
        expect(screen.getByText('What do you need?')).toBeVisible()
        expect(chip()).toHaveAccessibleName(/, combat 1, stopped, Miss 0 of 5/)
    })

    it('hides the planning controls in resolution and keeps the order of the table', async () => {
        const user = await start()
        await stopAgainstDraugr(user)
        const planned = effectLines()
        expect(planned.length).toBeGreaterThan(0)
        await user.click(planning().getByRole('button', { name: 'Start resolution' }))

        // The heading and the hero tab say "Resolution".
        expect(screen.getByRole('region', { name: 'Combat resolution' })).toBe(panel())
        expect(planning().getByRole('heading', { level: 2, name: 'Resolution' })).toBeVisible()
        expect(planning().queryByRole('heading', { level: 2, name: 'Planning' })).toBeNull()
        expect(planning().queryByText('Planning over')).toBeNull()
        expect(chip()).toHaveAccessibleName(/, combat 1, resolution, Miss 0 of 5/)

        // The planning-only controls are gone.
        for (const name of [
            /Draw 3/,
            'Stop drawing',
            /Exhaust hero card/,
            /^Discard /,
            'Draw 1 more feat'
        ])
            expect(planning().queryByRole('button', { name })).toBeNull()
        expect(planning().queryByRole('region', { name: 'Combat odds' })).toBeNull()
        expect(screen.queryByRole('region', { name: 'Odds' })).toBeNull()
        expect(screen.queryByText('What do you need?')).toBeNull()

        // The feat cards stay, folded to their name, "Active" and their effect lines.
        expect(within(hand()).getAllByRole('listitem')).toHaveLength(4)
        expect(effectLines()).toEqual(planned)
        expect(hand().querySelectorAll('.feat-source, .rune-slots')).toHaveLength(0)

        // The runes on rune slots no longer show: "On feats" shows only runes with no slot.
        expect(planning().queryByRole('region', { name: 'On feats' })).toBeNull()
        expect(planning().getByRole('region', { name: 'Miss track' })).toBeVisible()

        // The 5 steps fold to one line that opens on a tap.
        const steps = planning().getByRole('list', { name: 'Steps of resolution' })
        expect(steps).not.toBeVisible()
        await user.click(planning().getByText('Resolution steps (R p.27)'))
        expect(steps).toBeVisible()
        expect(within(steps).getAllByRole('listitem')).toHaveLength(5)

        // The order: the Miss track effects, the enemies, the feat cards, the items, the end.
        const order = [
            planning().getByRole('region', { name: 'Miss track effects' }),
            planning().getByRole('region', { name: 'Enemies' }),
            hand(),
            planning().getByRole('region', { name: 'Items' }),
            planning().getByRole('group', { name: 'End of the combat' })
        ]
        for (let index = 1; index < order.length; index++) {
            const [before, after] = [order[index - 1], order[index]]
            if (!before || !after) throw new Error('Missing part')
            expect(isBefore(before, after)).toBe(true)
        }
        expect(
            within(order[1] ?? panel()).getByRole('button', { name: 'It attacks: Draugr' })
        ).toBeVisible()
    })

    it('says that no feat card is in hand, with no card picked before resolution', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(within(hand()).getByText(/Tap the feat cards you drew/)).toBeVisible()
        await user.click(planning().getByRole('button', { name: 'Stop drawing' }))
        await user.click(planning().getByRole('button', { name: 'Start resolution' }))
        expect(within(hand()).getByText('No feat card in hand.')).toBeVisible()
        expect(within(hand()).queryByText(/Tap the feat cards you drew/)).toBeNull()
        expect(planning().queryByRole('group', { name: 'Pick your feat cards' })).toBeNull()
    })

    it('brings the planning view back with the undo of Start resolution', async () => {
        const user = await start()
        await stopAgainstDraugr(user)
        await user.click(planning().getByRole('button', { name: 'Start resolution' }))
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: start of resolution' }))

        expect(screen.getByRole('region', { name: 'Combat planning' })).toBe(panel())
        expect(planning().getByRole('heading', { level: 2, name: 'Planning' })).toBeVisible()
        expect(planning().queryByRole('region', { name: 'Miss track effects' })).toBeNull()
        expect(planning().getByRole('button', { name: 'Start resolution' })).toBeVisible()
        expect(planning().getByRole('button', { name: /Exhaust hero card/ })).toBeVisible()
        expect(planning().getByRole('button', { name: 'Draw 1 more feat' })).toBeVisible()
        expect(within(hand()).getAllByRole('button', { name: /^Discard / })).toHaveLength(4)
        expect(hand().querySelectorAll('.rune-slots').length).toBeGreaterThan(0)
        expect(screen.getByRole('region', { name: 'Odds' })).toBeVisible()
        expect(chip()).toHaveAccessibleName(/, combat 1, stopped, Miss 0 of 5/)
    })
})
