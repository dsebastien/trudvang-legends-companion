import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { characterFromTemplate, createCampaign } from './domain/campaign'
import { DEFAULT_CHARACTERS } from './k'
import { loadAppData, STORAGE_KEY } from './store/storage'
import { smallControls } from './test/tap-targets'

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

const freeDraw = () => screen.getByRole('region', { name: 'Free draw' })
const freeButton = (name: string | RegExp) => within(freeDraw()).getByRole('button', { name })
const drawn = () => within(freeDraw()).queryAllByRole('img').length
const inBag = () =>
    within(screen.getByRole('region', { name: 'In the bag' })).queryAllByRole('img').length
const runesToDraw = () => within(freeDraw()).getByRole('group', { name: 'Runes to draw' })

describe('free draw', () => {
    // Lydana's bag, in the order of the bag: 2 Earth, 2 Fire, 3 Water, 3 Wind, 5 Dark.
    // A random source of 0 draws the first rune of the bag each time.
    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('has no Draw 3, Test 7 nor Exhaust 3 of the old free mode', async () => {
        await start()
        for (const name of [/Test 7/, /Exhaust 3/]) {
            expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
        }
        // The actions of a turn are the flows: a combat, a test, a party test. The free draw has
        // its own panel.
        const actions = screen.getByRole('region', { name: 'Rune actions' })
        expect(within(actions).getAllByRole('button')).toEqual([
            within(actions).getByRole('button', { name: 'Start combat' }),
            within(actions).getByRole('button', { name: 'Test' }),
            within(actions).getByRole('button', { name: 'Party test' })
        ])
        expect(freeButton('Draw 1')).toBeEnabled()
    })

    it('draws any number of runes, with no 7-rune limit, and logs the draw', async () => {
        const user = await start()
        expect(within(runesToDraw()).getByRole('button', { name: 'Fewer runes' })).toBeDisabled()
        // Every control of the panel is a tap target of 44 px at least.
        expect(
            smallControls([
                ...within(freeDraw()).getAllByRole('button'),
                within(freeDraw()).getByRole('spinbutton')
            ])
        ).toEqual([])
        for (let i = 0; i < 8; i++)
            await user.click(within(runesToDraw()).getByRole('button', { name: 'More runes' }))
        await user.click(freeButton('Draw 9'))
        expect(drawn()).toBe(9)
        expect(inBag()).toBe(6)
        const log = screen.getByRole('region', { name: 'Recent draws' })
        expect(within(log).getByText('Free draw')).toBeInTheDocument()
        const luck = screen.getByRole('region', { name: 'Luck' })
        expect(within(luck).getByText('9 drawn')).toBeInTheDocument()

        // The number of runes stops at the runes left in the bag.
        for (let i = 0; i < 8; i++)
            await user.click(within(runesToDraw()).getByRole('button', { name: 'More runes' }))
        expect(freeButton('Draw 6')).toBeEnabled()
        expect(within(runesToDraw()).getByRole('button', { name: 'More runes' })).toBeDisabled()
        await user.click(freeButton('Draw 6'))
        expect(drawn()).toBe(15)
        expect(inBag()).toBe(0)
        expect(freeButton(/^Draw/)).toBeDisabled()
    })

    it('takes a typed number of runes, kept within 1 and the runes in the bag', async () => {
        const user = await start()
        const field = within(runesToDraw()).getByRole('spinbutton', {
            name: 'Number of runes to draw'
        })
        expect(field).toHaveValue(1)
        await user.tripleClick(field)
        await user.keyboard('12')
        expect(field).toHaveValue(12)
        expect(freeButton('Draw 12')).toBeEnabled()
        // F goes to the field, not to the app.
        await user.keyboard('f')
        expect(drawn()).toBe(0)
        await user.tripleClick(field)
        await user.keyboard('40')
        // The draw takes at most the runes in the bag; the field shows it once left.
        expect(freeButton('Draw 15')).toBeEnabled()
        await user.tab()
        expect(field).toHaveValue(15)
        await user.click(freeButton('Draw 15'))
        expect(inBag()).toBe(0)
    })

    it('lets the player clear the number field and type a new number', async () => {
        const user = await start()
        const field = within(runesToDraw()).getByRole('spinbutton', {
            name: 'Number of runes to draw'
        })
        await user.click(field)
        await user.keyboard('{End}{Backspace}')
        expect(field).toHaveValue(null)
        await user.keyboard('5')
        expect(field).toHaveValue(5)
        expect(freeButton('Draw 5')).toBeEnabled()
        // An empty field keeps the last number, and shows it again once left.
        await user.keyboard('{Backspace}')
        await user.tab()
        expect(field).toHaveValue(5)
        await user.click(freeButton('Draw 5'))
        expect(drawn()).toBe(5)
    })

    it('draws once for a held F key, and shows the odds of the chosen number', async () => {
        const user = await start()
        const odds = screen.getByRole('region', { name: 'Odds' })
        expect(within(odds).getByText(/If you draw 1 rune from the 15/)).toBeInTheDocument()
        for (let i = 0; i < 4; i++)
            await user.click(within(runesToDraw()).getByRole('button', { name: 'More runes' }))
        expect(within(odds).getByText(/If you draw 5 runes from the 15/)).toBeInTheDocument()
        // A held key repeats its keydown: only the first one draws.
        await user.keyboard('{f>4/}')
        expect(drawn()).toBe(5)
    })

    it('puts the runes back one by one or all at once, and undoes each step', async () => {
        const user = await start()
        await user.click(within(runesToDraw()).getByRole('button', { name: 'More runes' }))
        await user.click(within(runesToDraw()).getByRole('button', { name: 'More runes' }))
        // Earth, Earth, Fire.
        await user.click(freeButton('Draw 3'))
        expect(drawn()).toBe(3)

        await user.click(freeButton('Put the fire rune back in the bag'))
        expect(drawn()).toBe(2)
        expect(inBag()).toBe(13)
        await user.click(freeButton('Put all back'))
        expect(drawn()).toBe(0)
        expect(inBag()).toBe(15)
        expect(freeButton('Put all back')).toBeDisabled()

        await user.click(screen.getByRole('button', { name: 'Undo Lydana: put all back' }))
        expect(drawn()).toBe(2)
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: put back' }))
        expect(drawn()).toBe(3)
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: free draw' }))
        expect(drawn()).toBe(0)
        expect(screen.getByRole('button', { name: /Undo/ })).toBeDisabled()
    })

    it('waits for the end of a combat or a test', async () => {
        const user = await start()
        await user.click(freeButton('Draw 1'))
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(screen.queryByRole('region', { name: 'Free draw' })).not.toBeInTheDocument()
        await user.keyboard('f')
        expect(inBag()).toBe(15)
        await user.click(screen.getByRole('button', { name: 'Combat over' }))
        await user.click(screen.getByRole('button', { name: 'Confirm combat over' }))

        await user.click(screen.getByRole('button', { name: 'Test' }))
        expect(screen.queryByRole('region', { name: 'Free draw' })).not.toBeInTheDocument()
        await user.keyboard('f')
        expect(inBag()).toBe(15)
        await user.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(freeButton('Draw 1')).toBeEnabled()
    })

    it('loads an old save with the runes of the old free mode back in the bag', () => {
        const [lydana] = DEFAULT_CHARACTERS
        if (!lydana) throw new Error('The roster is empty')
        const hero = characterFromTemplate(lydana)
        // An old Draw 3: 3 runes on the table, with no combat and no test.
        hero.bag = {
            inBag: hero.bag.inBag.slice(3),
            drawn: hero.bag.inBag.slice(0, 3),
            mode: 'draw'
        }
        const old = createCampaign('Old', [hero])
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ campaigns: [old] }))
        render(
            <MemoryRouter initialEntries={[`/c/${old.id}`]}>
                <App />
            </MemoryRouter>
        )
        expect(inBag()).toBe(15)
        expect(drawn()).toBe(0)
        expect(loadAppData().campaigns[0]?.characters[0]?.bag.drawn).toEqual([])
    })
})
