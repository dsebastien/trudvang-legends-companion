import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import App from './App'
import { loadAppData } from './store/storage'
import { openFoldedPanels } from './test/folds'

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

const planning = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const missTrack = () => within(planning()).getByRole('region', { name: 'Miss track' })
const onFeats = () => within(planning()).getByRole('region', { name: 'On feats' })
const runesIn = (region: HTMLElement) => within(region).queryAllByRole('img').length
const inBag = () =>
    within(screen.getByRole('region', { name: 'In the bag' })).queryAllByRole('img').length
const odds = (label: string) =>
    within(planning()).getByText(label).closest('div')?.querySelector('strong')?.textContent
const resolution = () => within(planning()).getByRole('region', { name: 'Miss track effects' })
const xpShown = () =>
    within(screen.getByLabelText('Rune bag status'))
        .getByText('XP')
        .closest('div')
        ?.querySelector('strong')?.textContent
/** "Start resolution", once every hero in the combat is done planning. */
const startResolution = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(within(planning()).getByRole('button', { name: 'Start resolution' }))
}
/** Ends the combat with one of the 2 ends, through the confirmation. */
const endCombat = async (
    user: ReturnType<typeof userEvent.setup>,
    end: 'Enemies defeated' | 'Combat over'
) => {
    await user.click(within(planning()).getByRole('button', { name: end }))
    const confirm = within(planning()).getByRole('group', { name: 'End the combat' })
    await user.click(within(confirm).getByRole('button', { name: `Confirm ${end.toLowerCase()}` }))
}

describe('combat planning', () => {
    // Lydana's bag, in the order of the bag: 2 Earth, 2 Fire, 3 Water, 3 Wind, 5 Dark.
    // A random source of 0 draws the first rune of the bag, 0.99 the last one.
    let random: MockInstance<() => number>

    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('plans a combat until the Miss track is full', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(within(missTrack()).getByText('0 / 5')).toBeInTheDocument()
        expect(within(missTrack()).getByText(/Positive statuses trigger/)).toBeInTheDocument()
        // 5 Dark runes of 15: 1 - C(10,3) / C(15,3) = 74%. 5 free slots: 3 runes cannot fill them.
        expect(odds('Dark rune in the next Draw 3')).toBe('74%')
        expect(odds('Next Draw 3 fills the Miss track')).toBe('0%')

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
        expect(odds('Dark rune in the next Draw 3')).toBe('58%')
        expect(odds('Next Draw 3 fills the Miss track')).toBe('58%')

        // Dark, Dark, Wind: the first Dark rune fills the track, the second one fits nowhere.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(within(missTrack()).getByText('5 / 5')).toBeInTheDocument()
        expect(within(missTrack()).getByText(/Negative statuses trigger/)).toBeInTheDocument()
        expect(within(planning()).getByRole('button', { name: 'Start resolution' })).toBeEnabled()
        expect(within(planning()).getByText(/1 rune fit nowhere/)).toBeInTheDocument()
        expect(within(planning()).getByText(/The Miss track is full/)).toBeInTheDocument()
        expect(within(planning()).queryByRole('button', { name: 'Draw 3' })).not.toBeInTheDocument()
        expect(
            within(planning()).queryByRole('button', { name: 'Stop drawing' })
        ).not.toBeInTheDocument()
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
        await user.keyboard('fff')
        expect(inBag()).toBe(12)
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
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
        expect(within(planning()).queryByRole('button', { name: 'Draw 3' })).not.toBeInTheDocument()
        expect(
            within(planning()).queryByRole('button', { name: 'Stop drawing' })
        ).not.toBeInTheDocument()
        expect(within(planning()).getByRole('button', { name: 'Exhaust hero card' })).toBeEnabled()

        // One line under the end buttons says what each does.
        expect(
            within(planning()).getByText(
                'Defeated: each hero gains 1 XP. Over: no XP, the enemies left stay in the region.'
            )
        ).toBeVisible()

        // Both end buttons are described by that line.
        for (const name of ['Enemies defeated', 'Combat over'])
            expect(within(planning()).getByRole('button', { name })).toHaveAccessibleDescription(
                /Defeated: each hero gains 1 XP/
            )

        // Combat over asks first; Keep fighting changes nothing.
        await user.click(within(planning()).getByRole('button', { name: 'Combat over' }))
        await user.click(within(planning()).getByRole('button', { name: 'Keep fighting' }))
        expect(runesIn(onFeats())).toBe(3)
        expect(loadAppData().campaigns[0]?.combats).toHaveLength(1)

        // Combat over: every rune back in the bag, no more combat, no XP.
        await endCombat(user, 'Combat over')
        expect(
            screen.queryByRole('region', { name: /^Combat (planning|resolution)$/ })
        ).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(xpShown()).toBe('0 / 3')
        expect(loadAppData().campaigns[0]?.combats).toEqual([])
        await user.click(screen.getByRole('button', { name: 'Undo combat over' }))
        expect(runesIn(onFeats())).toBe(3)

        await user.click(screen.getByRole('button', { name: 'Undo Lydana: stop drawing' }))
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: combat draw' }))
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: start of combat' }))
        expect(
            screen.queryByRole('region', { name: /^Combat (planning|resolution)$/ })
        ).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Start combat' })).toBeInTheDocument()
    })

    it('locks End adventure and the bag edits that would break a combat', async () => {
        const user = await start()
        const reset = screen.getByRole('button', { name: 'Reset to the default bag' })
        expect(reset).toBeEnabled()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        // Earth, Earth, Fire: no Earth rune is left in the bag, 1 Fire rune is.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))

        expect(screen.getByRole('button', { name: 'End adventure' })).toBeDisabled()
        expect(screen.getByText('End the combat first')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Reset to the default bag' })).toBeDisabled()
        expect(screen.getByRole('button', { name: 'Remove Earth rune' })).toBeDisabled()
        expect(screen.getByRole('button', { name: 'Remove Fire rune' })).toBeEnabled()
        expect(screen.getByText(/In a combat, only a rune in the bag/)).toBeInTheDocument()
        // The free draw sentence does not apply in a combat.
        expect(screen.queryByText(/Gain puts a gained rune/)).not.toBeInTheDocument()

        await endCombat(user, 'Combat over')
        expect(screen.getByText(/Gain puts a gained rune/)).toBeInTheDocument()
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
    const lydanaTab = () => within(switcher()).getByRole('button', { name: /^Lydana,/ })
    const heroCard = () => screen.getByRole('region', { name: 'Hero card' })
    const exhaustButton = () =>
        within(planning()).getByRole('button', { name: 'Exhaust hero card' })

    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('exhausts the hero card in planning, keeps the mark until a refresh', async () => {
        const user = await start()
        expect(within(heroCard()).getByText('Ready')).toBeInTheDocument()
        expect(lydanaTab()).not.toHaveAccessibleName(/, exhausted/)
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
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
        expect(lydanaTab()).toHaveAccessibleName(/, exhausted/)
        // Not twice; the hero may draw again.
        expect(exhaustButton()).toBeDisabled()
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeEnabled()

        // Undo puts the runes and the ready card back.
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: exhaust hero card' }))
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
        expect(inBag()).toBe(9)
        expect(lydanaTab()).not.toHaveAccessibleName(/, exhausted/)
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
        expect(lydanaTab()).toHaveAccessibleName(/, exhausted/)
        expect(exhaustButton()).toBeDisabled()
        await endCombat(user, 'Combat over')
        expect(within(heroCard()).getByText('Exhausted')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(exhaustButton()).toBeDisabled()

        // Refresh flips the card back, in a combat too.
        await user.click(within(heroCard()).getByRole('button', { name: 'Refresh' }))
        expect(within(heroCard()).getByText('Ready')).toBeInTheDocument()
        expect(lydanaTab()).not.toHaveAccessibleName(/, exhausted/)
        expect(exhaustButton()).toBeEnabled()
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: refresh' }))
        expect(lydanaTab()).toHaveAccessibleName(/, exhausted/)
    })

    it('keeps the exhaust after a stop until Start resolution, then locks it', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        // 3 Dark runes, then Earth, Earth, Fire.
        random.mockReturnValue(0.99)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        random.mockReturnValue(0)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
        // Alone in the combat and done: resolution waits for the tap, the exhaust is still there.
        expect(within(planning()).queryByRole('region', { name: 'Miss track effects' })).toBeNull()
        expect(exhaustButton()).toBeEnabled()

        await startResolution(user)
        expect(within(resolution()).getByText(/Positive statuses trigger/)).toBeInTheDocument()
        expect(within(planning()).queryByRole('button', { name: 'Exhaust hero card' })).toBeNull()
        expect(within(planning()).queryByRole('button', { name: 'Start resolution' })).toBeNull()
        await user.keyboard('e')
        expect(within(heroCard()).getByText('Ready')).toBeInTheDocument()

        // Undo takes the start of resolution back; the exhaust opens planning again.
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: start of resolution' }))
        expect(within(planning()).queryByRole('region', { name: 'Miss track effects' })).toBeNull()
        await user.click(exhaustButton())
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
        expect(runesIn(onFeats())).toBe(0)
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeEnabled()
        expect(within(planning()).queryByRole('button', { name: 'Start resolution' })).toBeNull()
    })

    it('puts the hero card row inside the combat panel, each control with its line', async () => {
        const user = await start()
        expect(screen.getByRole('region', { name: 'Hero card' })).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        const row = within(planning()).getByRole('region', { name: 'Hero card' })
        expect(within(row).getByText('Ready')).toBeInTheDocument()
        expect(within(row).getByRole('button', { name: 'Exhaust hero card' })).toBeInTheDocument()
        expect(within(row).getByRole('button', { name: 'Forced exhaust' })).toBeInTheDocument()
        expect(
            within(row).getByText(
                'Exhaust hero card: your choice, the last runes drawn go back to the bag (R p.19).'
            )
        ).toBeInTheDocument()
        expect(
            within(row).getByText(
                'Forced exhaust: when an effect exhausts the hero, no rune goes back.'
            )
        ).toBeInTheDocument()
        // One row only.
        expect(screen.getAllByRole('region', { name: 'Hero card' })).toHaveLength(1)
        await user.click(within(row).getByRole('button', { name: 'Forced exhaust' }))
        expect(within(row).getByRole('button', { name: 'Refresh' })).toBeInTheDocument()
    })

    it('keeps the row in resolution with no Exhaust hero card', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
        await startResolution(user)
        const row = within(planning()).getByRole('region', { name: 'Hero card' })
        expect(within(row).queryByRole('button', { name: 'Exhaust hero card' })).toBeNull()
        expect(within(row).getByRole('button', { name: 'Forced exhaust' })).toBeInTheDocument()
        expect(within(row).queryByText(/^Exhaust hero card:/)).toBeNull()
        expect(within(row).getByText(/^Forced exhaust:/)).toBeInTheDocument()
    })

    it('exhausts from the hero card row: runes back, focus on Draw 3, undo', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(inBag()).toBe(12)
        const row = () => within(planning()).getByRole('region', { name: 'Hero card' })
        await user.click(within(row()).getByRole('button', { name: 'Exhaust hero card' }))
        expect(inBag()).toBe(15)
        expect(within(row()).getByText('Exhausted')).toBeInTheDocument()
        expect(within(row()).getByRole('button', { name: 'Exhaust hero card' })).toBeDisabled()
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toHaveFocus()
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: exhaust hero card' }))
        expect(inBag()).toBe(12)
        expect(within(row()).getByText('Ready')).toBeInTheDocument()
    })

    it('flips the hero card on a forced exhaust, with no rune back to the bag', async () => {
        const user = await start()
        await user.keyboard('fff')
        expect(inBag()).toBe(12)
        await user.click(within(heroCard()).getByRole('button', { name: 'Forced exhaust' }))
        expect(within(heroCard()).getByText('Exhausted')).toBeInTheDocument()
        expect(lydanaTab()).toHaveAccessibleName(/, exhausted/)
        expect(inBag()).toBe(12)
        expect(
            within(heroCard()).queryByRole('button', { name: 'Forced exhaust' })
        ).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Undo Lydana: forced exhaust' }))
        expect(within(heroCard()).getByText('Ready')).toBeInTheDocument()
    })
})

describe('resolution and end of combat', () => {
    // Lydana's bag, in the order of the bag: 2 Earth, 2 Fire, 3 Water, 3 Wind, 5 Dark.
    let random: MockInstance<() => number>

    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('shows the Miss track effect once planning is over and gives 1 XP for enemies defeated', async () => {
        const user = await start()
        // 2 XP before the combat: the XP of the victory forces a level up.
        await user.keyboard('x')
        await user.keyboard('x')
        expect(xpShown()).toBe('2 / 3')
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        // Earth, Earth, Fire on the feats, then 3 Dark runes on the Miss track.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        random.mockReturnValue(0.99)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(within(planning()).queryByRole('region', { name: 'Miss track effects' })).toBeNull()
        expect(within(missTrack()).getByText(/At resolution/)).toBeInTheDocument()

        await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
        await startResolution(user)
        expect(
            within(resolution()).getByText('Positive statuses trigger, the permanent one included')
        ).toBeInTheDocument()
        expect(within(resolution()).queryByText(/Miss effect of the hero card/)).toBeNull()
        // The Miss track effects box shows the effect: the Miss track does not repeat it.
        expect(within(missTrack()).queryByText(/At resolution/)).toBeNull()

        await endCombat(user, 'Enemies defeated')
        expect(
            screen.queryByRole('region', { name: /^Combat (planning|resolution)$/ })
        ).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(xpShown()).toBe('3 / 3')
        // The feats panel is folded: its line offers the level up.
        const progress = screen.getByRole('region', { name: 'Experience and feats' })
        expect(within(progress).getByRole('button', { name: 'Level up' })).toBeInTheDocument()

        // One undo step puts the XP, the runes and the combat back.
        await user.click(screen.getByRole('button', { name: 'Undo enemies defeated' }))
        expect(xpShown()).toBe('2 / 3')
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
        expect(runesIn(onFeats())).toBe(3)
        expect(inBag()).toBe(9)
        expect(within(progress).queryByRole('button', { name: 'Level up' })).toBeNull()
    })

    it('keeps the end of a combat and its undo step through a reload', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
        await startResolution(user)
        await endCombat(user, 'Enemies defeated')
        const id = loadAppData().campaigns[0]?.id ?? ''

        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${id}`]}>
                <App />
            </MemoryRouter>
        )
        expect(xpShown()).toBe('1 / 3')
        await user.click(screen.getByRole('button', { name: 'Undo enemies defeated' }))
        expect(xpShown()).toBe('0 / 3')
        expect(runesIn(onFeats())).toBe(3)
        expect(within(resolution()).getByText(/Positive statuses trigger/)).toBeInTheDocument()
    })

    it('adds the Miss effect of an exhausted hero card to a full Miss track', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        // 3 Dark runes, then an exhaust puts them back and the planning goes on.
        random.mockReturnValue(0.99)
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Exhaust hero card' }))
        // Dark, Dark, Dark, then Dark, Dark, Wind: the Miss track is full.
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
        expect(within(missTrack()).getByText('5 / 5')).toBeInTheDocument()
        await startResolution(user)
        expect(
            within(resolution()).getByText('Negative statuses trigger, the permanent one included')
        ).toBeInTheDocument()
        expect(
            within(resolution()).getByText('The Miss effect of the hero card triggers')
        ).toBeInTheDocument()

        // In resolution, the status line shows only while a rune of the last draw can go back to the bag.
        expect(
            within(planning()).getByText(/Under On feats, tap a rune of the last draw/)
        ).toBeInTheDocument()
        await user.click(
            within(onFeats()).getByRole('button', { name: 'Put the wind rune back in the bag' })
        )
        expect(within(planning()).queryByText(/The Miss track is full/)).toBeNull()
        expect(within(planning()).queryByText(/tap a rune of the last draw/i)).toBeNull()
    })
})
