import { within, type BoundFunctions, type queries } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

type Scope = Pick<BoundFunctions<typeof queries>, 'getByRole'>

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The number button of a stepper: "Attack total: 5". */
export const stepperNumber = (scope: Scope, label: string): HTMLElement =>
    scope.getByRole('button', { name: new RegExp(`^${escaped(label)}: \\d+$`) })

/**
 * Sets the number of a stepper as a player sets a big value: a tap on the number, then the
 * digits in the number field that opens.
 */
export const typeNumber = async (user: UserEvent, scope: Scope, label: string, value: number) => {
    const group = within(scope.getByRole('group', { name: label }))
    await user.click(stepperNumber(group, label))
    const field = group.getByRole('spinbutton', { name: label })
    await user.clear(field)
    await user.type(field, String(value))
}
