import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { smallControls } from './test/tap-targets'
import { openFoldedPanels } from './test/folds'

const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    await user.click(screen.getByRole('button', { name: /Volgr/ }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const panel = () => screen.getByRole('region', { name: 'Test' })
const button = (name: string) => within(panel()).getByRole('button', { name })
const chance = () =>
    within(panel())
        .getByText(/Chance of success/)
        .querySelector('strong')
const result = () => within(panel()).getByRole('status')
const drawn = () => within(panel()).queryAllByRole('img')
const successes = () => within(panel()).queryAllByText('Success', { selector: '.rune-mark' })
const inBag = () =>
    within(screen.getByRole('region', { name: 'In the bag' })).queryAllByRole('img').length
const heroCard = () => screen.getByRole('region', { name: 'Hero card' })

describe('tests', () => {
    // Volgr's bag, in the order of the bag: 3 Earth, 4 Fire, 1 Water, 2 Wind, 5 Dark.
    // A random source of 0 draws the first rune of the bag each time.
    let random: MockInstance<() => number>

    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    /** Opens a Strength 3 test for Volgr and draws: Earth x 3 and Fire x 4, 4 successes. */
    const drawStrength3 = async (user: Awaited<ReturnType<typeof start>>) => {
        await user.click(screen.getByRole('button', { name: 'Test' }))
        await user.click(button('Strength'))
        await user.click(button('Raise the difficulty'))
        await user.click(button('Raise the difficulty'))
        await user.click(button('Draw 7'))
    }

    it('picks the type and the difficulty of a test, shows the chance, and draws 7', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Test' }))
        expect(within(panel()).getByText('Pick the test type.')).toBeInTheDocument()
        expect(button('Draw 7')).toBeDisabled()
        // Each test type shows its rune.
        expect(within(button('Strength')).getByRole('img', { name: 'fire rune' })).toBeVisible()
        expect(within(button('Charisma')).getByRole('img', { name: 'wind rune' })).toBeVisible()
        expect(within(button('Agility')).getByRole('img', { name: 'earth rune' })).toBeVisible()
        expect(
            within(button('Intelligence')).getByRole('img', { name: 'water rune' })
        ).toBeVisible()

        await user.click(button('Strength'))
        expect(button('Strength')).toHaveAttribute('aria-pressed', 'true')
        // Every control of the panel is a tap target of 44 px at least.
        expect(smallControls(within(panel()).getAllByRole('button'))).toEqual([])
        // Difficulty 1: at least 1 Fire rune of 4 in 15, 7 drawn: 1 - C(11,7) / C(15,7) = 95%.
        expect(chance()?.textContent).toBe('95%')
        expect(button('Lower the difficulty')).toBeDisabled()
        await user.click(button('Raise the difficulty'))
        await user.click(button('Raise the difficulty'))
        // Difficulty 3: (C(4,3) x C(11,4) + C(11,3)) / C(15,7) = 1485 / 6435 = 23%.
        expect(chance()?.textContent).toBe('23%')

        // Earth, Earth, Earth, Fire, Fire, Fire, Fire: 4 successes, Strength 3 succeeds.
        await user.click(button('Draw 7'))
        expect(within(panel()).getByRole('heading', { name: 'Strength 3' })).toBeInTheDocument()
        expect(drawn()).toHaveLength(7)
        expect(successes()).toHaveLength(4)
        expect(result()).toHaveTextContent('4 successes, 3 needed: Success')
        expect(inBag()).toBe(8)
        const log = screen.getByRole('region', { name: 'Recent draws' })
        expect(within(log).getAllByText('Tested')).toHaveLength(1)
        const luck = screen.getByRole('region', { name: 'Luck' })
        expect(within(luck).getByText('7 drawn')).toBeInTheDocument()
        // The free draw waits for the end of the test.
        expect(screen.queryByRole('region', { name: 'Free draw' })).not.toBeInTheDocument()
        // The runes on the table belong to the test: only a rune in the bag can be removed.
        expect(screen.getByText(/In a test, only a rune in the bag/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Remove Earth rune' })).toBeDisabled()
        expect(screen.getByRole('button', { name: 'Remove Fire rune' })).toBeDisabled()
        expect(screen.getByRole('button', { name: 'Remove Dark rune' })).toBeEnabled()
    })

    it('exhausts and draws again once, ends the test, and undoes each step', async () => {
        const user = await start()
        await drawStrength3(user)
        const log = screen.getByRole('region', { name: 'Recent draws' })
        const luck = screen.getByRole('region', { name: 'Luck' })

        // The 7 runes go back and 7 more come out: 5 Dark, 1 Earth, 1 Wind. No success.
        random.mockReturnValue(0.3)
        await user.click(button('Exhaust and draw again'))
        expect(successes()).toHaveLength(0)
        expect(result()).toHaveTextContent('0 successes, 3 needed: Failure')
        expect(within(heroCard()).getByText('Exhausted')).toBeInTheDocument()
        expect(button('Exhaust and draw again')).toBeDisabled()
        expect(within(log).getAllByText('Tested')).toHaveLength(2)
        expect(within(log).getByText('Exhausted')).toBeInTheDocument()
        expect(within(luck).getByText('14 drawn')).toBeInTheDocument()

        // End test: every rune back in the bag.
        await user.click(button('End test'))
        expect(screen.queryByRole('region', { name: 'Test' })).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(screen.getByRole('region', { name: 'Free draw' })).toBeInTheDocument()
        expect(screen.queryByText(/In a test, only a rune in the bag/)).not.toBeInTheDocument()

        // Undo each step.
        await user.click(screen.getByRole('button', { name: 'Undo Volgr: end of test' }))
        expect(result()).toHaveTextContent('Failure')
        expect(inBag()).toBe(8)
        await user.click(screen.getByRole('button', { name: 'Undo Volgr: exhaust and draw again' }))
        expect(result()).toHaveTextContent('4 successes, 3 needed: Success')
        expect(within(heroCard()).getByText('Ready')).toBeInTheDocument()
        expect(button('Exhaust and draw again')).toBeEnabled()
        await user.click(screen.getByRole('button', { name: 'Undo Volgr: test draw' }))
        expect(inBag()).toBe(15)
        expect(within(luck).getByText(/No draw yet/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /Undo/ })).toBeDisabled()
    })

    it('shows the Event draw rule of the Engage phase out of combat only', async () => {
        const user = await start()
        const turn = screen.getByRole('region', { name: 'Rune actions' })
        expect(
            within(turn).getByText(/draws 1 Event card, none on a Ship or an Adventure Map/)
        ).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(screen.queryByText(/draws 1 Event card/)).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Combat over' }))
        await user.click(screen.getByRole('button', { name: 'Confirm combat over' }))
        expect(screen.getByText(/draws 1 Event card/)).toBeVisible()
        // A test hides the whole Take your turn block, the line with it.
        await user.click(screen.getByRole('button', { name: 'Test' }))
        expect(screen.queryByText(/draws 1 Event card/)).not.toBeInTheDocument()
    })

    it('keeps a test through a reload, and waits for the end of a combat', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        // No test row in a combat: no disabled button, no lock note.
        expect(screen.queryByRole('button', { name: 'Test' })).not.toBeInTheDocument()
        expect(screen.queryByText('No test during a combat')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Combat over' }))
        await user.click(screen.getByRole('button', { name: 'Confirm combat over' }))

        await user.click(screen.getByRole('button', { name: 'Test' }))
        await user.click(button('Agility'))
        // Earth, Earth, Earth, Fire, Fire, Fire, Fire: 3 successes.
        await user.click(button('Draw 7'))
        const id = loadAppData().campaigns[0]?.id ?? ''

        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${id}`]}>
                <App />
            </MemoryRouter>
        )
        expect(within(panel()).getByRole('heading', { name: 'Agility 1' })).toBeInTheDocument()
        expect(result()).toHaveTextContent('3 successes, 1 needed: Success')
        // No combat during a test.
        expect(screen.queryByRole('button', { name: 'Start combat' })).not.toBeInTheDocument()
        await user.click(button('End test'))
        expect(inBag()).toBe(15)
    })
})
