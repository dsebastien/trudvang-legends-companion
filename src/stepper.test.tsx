import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import Stepper from './components/stepper'

/** A stepper that keeps its value, as a panel does. */
const Kept = ({ start = 2, max = 9 }: { start?: number; max?: number }) => {
    const [value, setValue] = useState(start)
    return (
        <Stepper
            label='Attack total'
            unit='attack point'
            value={value}
            min={0}
            max={max}
            typeable
            onChange={setValue}
        />
    )
}

const group = () => screen.getByRole('group', { name: 'Attack total' })
const number = (value: number) => screen.getByRole('button', { name: `Attack total: ${value}` })

describe('a stepper whose number the player can type', () => {
    it('shows the number between − and +, with no number field', async () => {
        const user = userEvent.setup()
        render(<Kept />)
        expect(group()).toBeInTheDocument()
        expect(number(2)).toHaveTextContent('2')
        // No field until the player taps the number: no phone keyboard.
        expect(screen.queryByRole('spinbutton')).toBeNull()
        await user.click(screen.getByRole('button', { name: 'One more attack point' }))
        expect(number(3)).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'One less attack point' }))
        await user.click(screen.getByRole('button', { name: 'One less attack point' }))
        await user.click(screen.getByRole('button', { name: 'One less attack point' }))
        expect(number(0)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'One less attack point' })).toBeDisabled()
    })

    it('stops + at the top', async () => {
        const user = userEvent.setup()
        render(<Kept start={8} max={9} />)
        await user.click(screen.getByRole('button', { name: 'One more attack point' }))
        expect(number(9)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'One more attack point' })).toBeDisabled()
    })

    it('opens a number field on a tap on the number, for a big value', async () => {
        const user = userEvent.setup()
        render(<Kept start={2} max={99} />)
        await user.click(number(2))
        const field = screen.getByRole('spinbutton', { name: 'Attack total' })
        expect(field).toHaveFocus()
        expect(field).toHaveValue(2)
        await user.clear(field)
        await user.type(field, '14')
        // Out of the field: the number shows again, with the typed value.
        await user.tab()
        expect(screen.queryByRole('spinbutton')).toBeNull()
        expect(number(14)).toBeInTheDocument()
    })

    it('keeps a typed number within the limits', async () => {
        const user = userEvent.setup()
        render(<Kept start={2} max={9} />)
        await user.click(number(2))
        const field = screen.getByRole('spinbutton', { name: 'Attack total' })
        await user.type(field, '5')
        // "25" is past the top: the field shows 9 at once.
        expect(field).toHaveValue(9)
        expect(screen.getByRole('group', { name: 'Attack total' })).toBeInTheDocument()
        await user.tab()
        expect(number(9)).toBeInTheDocument()
    })

    it('closes the field with Enter, back on the number, and with Escape, with the old value', async () => {
        const user = userEvent.setup()
        render(<Kept start={2} max={99} />)
        await user.click(number(2))
        await user.type(screen.getByRole('spinbutton', { name: 'Attack total' }), '0{Enter}')
        expect(number(20)).toHaveFocus()
        await user.keyboard('{Enter}')
        await user.type(screen.getByRole('spinbutton', { name: 'Attack total' }), '7{Escape}')
        expect(number(20)).toHaveFocus()
    })
})
