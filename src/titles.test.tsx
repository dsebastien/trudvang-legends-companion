import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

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

const inBag = () =>
    within(screen.getByRole('region', { name: 'In the bag' })).queryAllByRole('img').length

const addTitle = async (
    user: Awaited<ReturnType<typeof start>>,
    name: string,
    options: { mandatory?: boolean; fromGained?: boolean } = {}
) => {
    const form = screen.getByRole('form', { name: 'Add a Title' })
    await user.type(within(form).getByLabelText('Title name'), name)
    await user.click(within(form).getByRole('button', { name: 'Add Fire rune to the Title' }))
    if (options.mandatory) await user.click(within(form).getByLabelText('Mandatory Title'))
    if (options.fromGained)
        await user.click(
            within(form).getByLabelText('Its rune is already in the bag as a gained rune')
        )
    await user.click(within(form).getByRole('button', { name: 'Add Title' }))
}

describe('Titles', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('adds an active Title whose rune joins the bag, and undoes it', async () => {
        const user = await start()
        expect(inBag()).toBe(15)
        await addTitle(user, 'Oathsworn')
        expect(inBag()).toBe(16)
        expect(screen.getByText('1 of 4 active slots · 1 Title')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Oathsworn active' })).toHaveAttribute(
            'aria-pressed',
            'true'
        )
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: new Title' }))
        expect(inBag()).toBe(15)
    })

    it('turns the Title rune from a gained rune with the checkbox', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Gain Fire rune' }))
        expect(inBag()).toBe(16)
        await addTitle(user, 'Oathsworn', { fromGained: true })
        expect(inBag()).toBe(16)
        const fire = screen.getByRole('group', { name: 'Fire runes' })
        expect(within(fire).getByText('0 gained')).toBeInTheDocument()
        expect(within(fire).getByText('1 Title')).toBeInTheDocument()
    })

    it('turns a Title off and on, never a mandatory one, and asks before removing', async () => {
        const user = await start()
        await addTitle(user, 'Oathsworn')
        await addTitle(user, 'Bound', { mandatory: true })
        expect(inBag()).toBe(17)
        expect(screen.getByRole('button', { name: 'Bound active' })).toBeDisabled()
        // The reason is visible text that the button points to.
        expect(screen.getByRole('button', { name: 'Bound active' })).toHaveAccessibleDescription(
            'A mandatory Title stays active (R p.15).'
        )

        await user.click(screen.getByRole('button', { name: 'Oathsworn active' }))
        expect(inBag()).toBe(16)
        expect(screen.getByRole('button', { name: 'Oathsworn active' })).toHaveAttribute(
            'aria-pressed',
            'false'
        )
        await user.click(screen.getByRole('button', { name: 'Oathsworn active' }))
        expect(inBag()).toBe(17)

        await user.click(screen.getByRole('button', { name: 'Remove Oathsworn' }))
        expect(inBag()).toBe(17)
        await user.click(screen.getByRole('button', { name: 'Confirm remove' }))
        expect(inBag()).toBe(16)
        expect(screen.queryByRole('button', { name: 'Oathsworn active' })).toBeNull()
        expect(screen.getByLabelText('Title name')).toHaveFocus()
    })

    it('adds the fifth Title inactive and offers no toggle with a rune on the table', async () => {
        const user = await start()
        for (const name of ['A', 'B', 'C', 'D', 'E']) await addTitle(user, name)
        expect(inBag()).toBe(19)
        expect(screen.getByText('4 of 4 active slots · 5 Titles')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'E active' })).toHaveAttribute(
            'aria-pressed',
            'false'
        )
        expect(screen.getByRole('button', { name: 'E active' })).toBeDisabled()
        await user.keyboard('f')
        expect(screen.getByRole('button', { name: 'A active' })).toBeDisabled()
    })
})
