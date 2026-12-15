import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

const start = async (heroes: string[]) => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    for (const hero of heroes)
        await user.click(screen.getByRole('button', { name: new RegExp(hero) }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const runeCard = (type: string) => screen.getByRole('group', { name: `${type} runes` })

const inBag = () =>
    within(screen.getByRole('region', { name: 'In the bag' })).queryAllByRole('img').length

const drawn = () =>
    within(screen.getByRole('region', { name: 'Free draw' })).queryAllByRole('img').length

describe('starting runes, gained runes and the end of an adventure', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('shows the starting and gained runes, and gains and removes runes with undo', async () => {
        const user = await start(['Lydana'])
        // Lydana: 15 starting runes, 5 of them Dark.
        expect(within(runeCard('Dark')).getByText('5 starting')).toBeInTheDocument()
        expect(within(runeCard('Dark')).getByText('0 gained')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'Gain Wild rune' }))
        expect(within(runeCard('Wild')).getByText('1 gained')).toBeInTheDocument()
        expect(inBag()).toBe(16)

        await user.click(screen.getByRole('button', { name: 'Gain Dark rune' }))
        await user.click(screen.getByRole('button', { name: 'Remove Dark rune' }))
        expect(within(runeCard('Dark')).getByText('0 gained')).toBeInTheDocument()
        expect(within(runeCard('Dark')).getByText('5 starting')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Remove Dark rune' }))
        expect(within(runeCard('Dark')).getByText('4 starting')).toBeInTheDocument()
        expect(inBag()).toBe(15)

        await user.click(screen.getByRole('button', { name: 'Undo Lydana: bag change' }))
        expect(within(runeCard('Wild')).getByText('0 gained')).toBeInTheDocument()
        expect(within(runeCard('Dark')).getByText('5 starting')).toBeInTheDocument()
        expect(inBag()).toBe(15)
    })

    it('edits the starting runes of the hero card', async () => {
        const user = await start(['Lydana'])
        await user.click(screen.getByRole('button', { name: 'Edit starting runes' }))
        await user.click(screen.getByRole('button', { name: 'Add starting Earth rune' }))
        expect(within(runeCard('Earth')).getByText('0 gained')).toBeInTheDocument()
        const saved = loadAppData().campaigns[0]?.characters[0]
        expect(saved?.gained.every((rune) => rune.count === 0)).toBe(true)
        expect(inBag()).toBe(16)
    })

    it('counts the 2 starting Wild runes of Morkka, and keeps them at the end of an adventure', async () => {
        const user = await start(['Morkka'])
        expect(within(runeCard('Wild')).getByText('2 starting')).toBeInTheDocument()
        expect(inBag()).toBe(15)
        await user.click(screen.getByRole('button', { name: 'Gain Wild rune' }))
        expect(within(runeCard('Wild')).getByText('1 gained')).toBeInTheDocument()
        expect(inBag()).toBe(16)
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(within(runeCard('Wild')).getByText('2 starting')).toBeInTheDocument()
        expect(within(runeCard('Wild')).getByText('0 gained')).toBeInTheDocument()
        expect(inBag()).toBe(15)
    })

    it('ends the adventure after a confirmation and undoes it in one step', async () => {
        const user = await start(['Lydana', 'Volgr'])
        await user.click(screen.getByRole('button', { name: 'Gain Wild rune' }))
        // A free draw of 3 runes.
        await user.keyboard('fff')
        expect(drawn()).toBe(3)
        await user.keyboard('2')
        await user.click(screen.getByRole('button', { name: 'Gain Fire rune' }))
        await user.keyboard('1')

        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        expect(screen.getByText(/Every gained rune leaves the bags/)).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Keep playing' }))
        expect(drawn()).toBe(3)
        expect(within(runeCard('Wild')).getByText('1 gained')).toBeInTheDocument()

        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(drawn()).toBe(0)
        expect(inBag()).toBe(15)
        expect(within(runeCard('Wild')).getByText('0 gained')).toBeInTheDocument()
        const heroes = loadAppData().campaigns[0]?.characters ?? []
        expect(heroes.flatMap((hero) => hero.gained).every((rune) => rune.count === 0)).toBe(true)
        expect(screen.getByRole('button', { name: 'End adventure' })).toBeDisabled()

        await user.click(screen.getByRole('button', { name: 'Undo end adventure' }))
        expect(drawn()).toBe(3)
        expect(within(runeCard('Wild')).getByText('1 gained')).toBeInTheDocument()
        await user.keyboard('2')
        expect(within(runeCard('Fire')).getByText('1 gained')).toBeInTheDocument()
    })
})
