import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'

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

const planning = () => screen.getByRole('region', { name: 'Combat planning' })
const missTrack = () => within(planning()).getByRole('region', { name: 'Miss track' })
const onFeats = () => within(planning()).getByRole('region', { name: 'On feats' })
const runesIn = (region: HTMLElement) => within(region).queryAllByRole('img').length
const inBag = () =>
    within(screen.getByRole('region', { name: 'In the bag' })).queryAllByRole('img').length
const odds = (label: string) =>
    within(planning()).getByText(label).closest('div')?.querySelector('strong')?.textContent

describe('combat planning', () => {
    // Lydana's bag, in the order of the bag: 2 Earth, 2 Fire, 3 Water, 3 Wind, 5 Dark.
    // A random source of 0 draws the first rune of the bag, 0.99 the last one.
    let random: MockInstance<() => number>

    beforeEach(() => {
        localStorage.clear()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('plans a combat until the Miss track is full', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        expect(within(missTrack()).getByText('0 / 5')).toBeInTheDocument()
        expect(within(missTrack()).getByText(/Positive statuses trigger/)).toBeInTheDocument()
        // 5 Dark runes of 15: 1 - C(10,3) / C(15,3) = 74%. 5 free slots: 3 runes cannot fill them.
        expect(odds('Dark rune in the next 3')).toBe('74%')
        expect(odds('Next draw fills the Miss track')).toBe('0%')

        // Earth, Earth, Fire go on the feats. A tap moves one Earth rune to the Miss track.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(runesIn(onFeats())).toBe(3)
        const [earth] = within(onFeats()).getAllByRole('button', {
            name: 'Move the earth rune to the Miss track'
        })
        if (!earth) throw new Error('No Earth rune on the feats')
        await user.click(earth)
        expect(within(missTrack()).getByText('1 / 5')).toBeInTheDocument()

        // Dark runes go to the Miss track by themselves.
        random.mockReturnValue(0.99)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(within(missTrack()).getByText('4 / 5')).toBeInTheDocument()
        expect(within(missTrack()).getByText(/Nothing happens/)).toBeInTheDocument()
        expect(
            within(missTrack()).queryByRole('button', { name: /dark rune/ })
        ).not.toBeInTheDocument()
        // 9 runes left with 2 Dark runes, 1 free slot: 1 - C(7,3) / C(9,3) = 58% for both.
        expect(odds('Dark rune in the next 3')).toBe('58%')
        expect(odds('Next draw fills the Miss track')).toBe('58%')

        // Dark, Dark, Wind: the first Dark rune fills the track, the second one fits nowhere.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(within(missTrack()).getByText('5 / 5')).toBeInTheDocument()
        expect(within(missTrack()).getByText(/Negative statuses trigger/)).toBeInTheDocument()
        expect(within(planning()).getByText(/1 rune fit nowhere/)).toBeInTheDocument()
        expect(within(planning()).getByText(/The Miss track is full/)).toBeInTheDocument()
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeDisabled()
        // 9 runes drawn, more than 7; 8 on the table, 1 back in the bag.
        expect(inBag()).toBe(7)
        expect(
            within(screen.getByRole('region', { name: 'Luck' })).getByText('9 drawn')
        ).toBeInTheDocument()
        const log = screen.getByRole('region', { name: 'Recent draws' })
        expect(within(log).getAllByText('Drew')).toHaveLength(3)

        // The Wind rune of that draw fits no feat: a tap sends it back to the bag.
        await user.click(
            within(onFeats()).getByRole('button', { name: 'Put the wind rune back in the bag' })
        )
        expect(within(planning()).getByText(/2 runes fit nowhere/)).toBeInTheDocument()
        expect(inBag()).toBe(8)
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: rune back to the bag' }))
        expect(inBag()).toBe(7)

        // Undo takes the last draw back.
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: combat draw' }))
        expect(within(missTrack()).getByText('4 / 5')).toBeInTheDocument()
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeEnabled()
    })

    it('keeps the combat through a reload and stops drawing on demand', async () => {
        const user = await start()
        // A free draw first: the combat puts these runes back in the bag.
        await user.keyboard('d')
        expect(inBag()).toBe(12)
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        expect(inBag()).toBe(15)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        const id = loadAppData().campaigns[0]?.id ?? ''

        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${id}`]}>
                <App />
            </MemoryRouter>
        )
        expect(runesIn(onFeats())).toBe(3)
        await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
        expect(within(planning()).getByText(/You stopped drawing/)).toBeInTheDocument()
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeDisabled()

        // Combat over: every rune back in the bag, no more combat.
        await user.click(within(planning()).getByRole('button', { name: 'Combat over' }))
        expect(screen.queryByRole('region', { name: 'Combat planning' })).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(loadAppData().campaigns[0]?.combat).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Undo combat over' }))
        expect(runesIn(onFeats())).toBe(3)

        await user.click(screen.getByRole('button', { name: 'Undo Lydana: stop drawing' }))
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: combat draw' }))
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: start of combat' }))
        expect(screen.queryByRole('region', { name: 'Combat planning' })).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Start combat' })).toBeInTheDocument()
    })

    it('locks End adventure and the bag edits that would break a combat', async () => {
        const user = await start()
        const reset = screen.getByRole('button', { name: 'Reset to the default bag' })
        expect(reset).toBeEnabled()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        // Earth, Earth, Fire: no Earth rune is left in the bag, 1 Fire rune is.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))

        expect(screen.getByRole('button', { name: 'End adventure' })).toBeDisabled()
        expect(screen.getByText('End the combat first')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Reset to the default bag' })).toBeDisabled()
        expect(screen.getByRole('button', { name: 'Remove Earth rune' })).toBeDisabled()
        expect(screen.getByRole('button', { name: 'Remove Fire rune' })).toBeEnabled()
        expect(screen.getByText(/In a combat, only a rune in the bag/)).toBeInTheDocument()

        await user.click(within(planning()).getByRole('button', { name: 'Combat over' }))
        // No rune on the table and no gained rune: End adventure has nothing to do, but no lock.
        expect(screen.queryByText('End the combat first')).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Remove Earth rune' })).toBeEnabled()
        expect(screen.getByRole('button', { name: 'Reset to the default bag' })).toBeEnabled()
    })
})

describe('hero card', () => {
    // Lydana's bag, in the order of the bag: 2 Earth, 2 Fire, 3 Water, 3 Wind, 5 Dark.
    let random: MockInstance<() => number>
    const switcher = () => screen.getByRole('navigation', { name: 'Characters' })
    const heroCard = () => screen.getByRole('region', { name: 'Hero card' })
    const exhaustButton = () =>
        within(planning()).getByRole('button', { name: 'Exhaust hero card' })

    beforeEach(() => {
        localStorage.clear()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('exhausts the hero card in planning, keeps the mark until a refresh', async () => {
        const user = await start()
        expect(within(heroCard()).getByText('Ready')).toBeInTheDocument()
        expect(within(switcher()).queryByText('Exhausted')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        // No rune drawn yet: nothing to return.
        expect(exhaustButton()).toBeDisabled()
        // Earth, Earth, Fire on the feats, then 3 Dark runes on the Miss track.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        random.mockReturnValue(0.99)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
        expect(inBag()).toBe(9)

        // The last group goes back to the bag, the first one stays on the feats.
        await user.click(exhaustButton())
        expect(within(missTrack()).getByText('0 / 5')).toBeInTheDocument()
        expect(runesIn(onFeats())).toBe(3)
        expect(inBag()).toBe(12)
        const log = screen.getByRole('region', { name: 'Recent draws' })
        expect(within(log).getByText('Exhausted')).toBeInTheDocument()
        expect(within(heroCard()).getByText('Exhausted')).toBeInTheDocument()
        expect(within(switcher()).getByText('Exhausted')).toBeInTheDocument()
        // Not twice; the hero may draw again.
        expect(exhaustButton()).toBeDisabled()
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeEnabled()

        // Undo puts the runes and the ready card back.
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: exhaust hero card' }))
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
        expect(inBag()).toBe(9)
        expect(within(switcher()).queryByText('Exhausted')).not.toBeInTheDocument()
        await user.keyboard('e')
        expect(within(missTrack()).getByText('0 / 5')).toBeInTheDocument()

        // The mark stays through a reload and the end of the combat.
        const id = loadAppData().campaigns[0]?.id ?? ''
        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${id}`]}>
                <App />
            </MemoryRouter>
        )
        expect(within(switcher()).getByText('Exhausted')).toBeInTheDocument()
        expect(exhaustButton()).toBeDisabled()
        await user.click(within(planning()).getByRole('button', { name: 'Combat over' }))
        expect(within(heroCard()).getByText('Exhausted')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(exhaustButton()).toBeDisabled()

        // Refresh flips the card back, in a combat too.
        await user.click(within(heroCard()).getByRole('button', { name: 'Refresh' }))
        expect(within(heroCard()).getByText('Ready')).toBeInTheDocument()
        expect(within(switcher()).queryByText('Exhausted')).not.toBeInTheDocument()
        expect(exhaustButton()).toBeEnabled()
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: refresh' }))
        expect(within(switcher()).getByText('Exhausted')).toBeInTheDocument()
    })

    it('exhausts after Stop drawing and opens planning again', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        // 3 Dark runes, then Earth, Earth, Fire: a tap puts 1 Earth rune on the Miss track too.
        random.mockReturnValue(0.99)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        random.mockReturnValue(0)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        const [earth] = within(onFeats()).getAllByRole('button', {
            name: 'Move the earth rune to the Miss track'
        })
        if (!earth) throw new Error('No Earth rune on the feats')
        await user.click(earth)
        expect(within(missTrack()).getByText('4 / 5')).toBeInTheDocument()
        await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeDisabled()

        await user.click(exhaustButton())
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
        expect(runesIn(onFeats())).toBe(0)
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeEnabled()
        expect(within(planning()).getByRole('button', { name: 'Stop drawing' })).toBeEnabled()
    })

    it('flips the hero card on a forced exhaust, with no rune back to the bag', async () => {
        const user = await start()
        await user.keyboard('d')
        expect(inBag()).toBe(12)
        await user.click(within(heroCard()).getByRole('button', { name: 'Forced exhaust' }))
        expect(within(heroCard()).getByText('Exhausted')).toBeInTheDocument()
        expect(within(switcher()).getByText('Exhausted')).toBeInTheDocument()
        expect(inBag()).toBe(12)
        expect(
            within(heroCard()).queryByRole('button', { name: 'Forced exhaust' })
        ).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: forced exhaust' }))
        expect(within(heroCard()).getByText('Ready')).toBeInTheDocument()
    })
})
