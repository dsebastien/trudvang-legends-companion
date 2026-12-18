import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import App from './App'

/** A campaign with Lydana, the active hero. */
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

const region = (name: string | RegExp) => screen.getByRole('region', { name })
const health = () => region('Health and Chronicle points')
const statuses = () => region('Statuses')

/** True when the elements come in this order in the page. */
const inOrder = (...elements: HTMLElement[]) =>
    elements.every((element, index) => {
        const before = elements[index - 1]
        return (
            !before ||
            (before.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        )
    })

describe('the order of the panels of the play page', () => {
    let scrolled: MockInstance<Element['scrollIntoView']>

    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
        scrolled = vi.spyOn(Element.prototype, 'scrollIntoView')
    })

    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('shows Health, Guards and Statuses before the draw panel outside a combat', async () => {
        await start()
        expect(inOrder(region('Hero card'), health(), statuses(), region('Free draw'))).toBe(true)
    })

    it('shows the combat panel, with the hero card inside it, before the panels in a combat, and scrolls to it', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        expect(scrolled).not.toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        const combat = region('Combat planning')
        expect(within(combat).getByRole('region', { name: 'Hero card' })).toBeInTheDocument()
        expect(inOrder(combat, health(), statuses())).toBe(true)
        expect(scrolled).toHaveBeenCalledTimes(1)
        const [panel] = scrolled.mock.contexts as Element[]
        expect(panel?.contains(combat)).toBe(true)
        expect(scrolled).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
        // The heading of the panel takes the focus, for a keyboard or a screen reader.
        expect(within(combat).getByRole('heading', { name: 'Planning' })).toHaveFocus()

        // Back out of the combat, Health comes first again.
        await user.click(screen.getByRole('button', { name: 'Combat over' }))
        await user.click(screen.getByRole('button', { name: 'Confirm combat over' }))
        expect(inOrder(health(), statuses(), region('Free draw'))).toBe(true)
        expect(scrolled).toHaveBeenCalledTimes(1)
    })

    it('scrolls with no animation when the device asks for reduced motion', async () => {
        vi.spyOn(window, 'matchMedia').mockImplementation(
            (query: string) =>
                ({
                    matches: query === '(prefers-reduced-motion: reduce)',
                    media: query
                }) as MediaQueryList
        )
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(scrolled).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
    })
})
