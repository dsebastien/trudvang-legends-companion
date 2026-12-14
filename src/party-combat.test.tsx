import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import App from './App'

type User = ReturnType<typeof userEvent.setup>

/** A campaign with Lydana, Maelling and Kattly. Lydana is the active hero. */
const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    for (const name of ['Lydana', 'Maelling', 'Kattly'])
        await user.click(screen.getByRole('button', { name: new RegExp(name) }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const switcher = () => screen.getByRole('navigation', { name: 'Characters' })
const chip = (name: string) => within(switcher()).getByRole('button', { name: new RegExp(name) })
const planning = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const missTrack = () => within(planning()).getByRole('region', { name: 'Miss track' })
const resolution = () => within(planning()).queryByRole('region', { name: 'Miss track effects' })
const picker = () => screen.getByRole('group', { name: 'Heroes in the combat' })
const xpShown = () =>
    within(screen.getByLabelText('Rune bag status'))
        .getByText('XP')
        .closest('div')
        ?.querySelector('strong')?.textContent

/** Starts a combat for the active hero and the heroes named, through the picker. */
const startCombat = async (user: User, others: string[]) => {
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    for (const name of others) await user.click(within(picker()).getByLabelText(name))
    await user.click(screen.getByRole('button', { name: 'Start the combat' }))
}

const draw = async (user: User) => {
    await user.click(within(planning()).getByRole('button', { name: 'Draw 3' }))
}

const stop = async (user: User) => {
    await user.click(within(planning()).getByRole('button', { name: 'Stop drawing' }))
}

const startResolution = async (user: User) => {
    await user.click(within(planning()).getByRole('button', { name: 'Start resolution' }))
}

const endCombat = async (user: User, end: 'Enemies defeated' | 'Combat over') => {
    await user.click(within(planning()).getByRole('button', { name: end }))
    const confirm = within(planning()).getByRole('group', { name: 'End the combat' })
    await user.click(within(confirm).getByRole('button', { name: `Confirm ${end.toLowerCase()}` }))
}

describe('party combat', () => {
    // Each bag, in the order of the bag, starts with Earth runes and ends with 5 Dark runes.
    // A random source of 0 draws the first rune of the bag, 0.99 the last one.
    let random: MockInstance<() => number>

    beforeEach(() => {
        localStorage.clear()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('starts a combat with the heroes of a region picked, the active hero first', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        expect(within(picker()).getByLabelText('Lydana')).toBeChecked()
        expect(within(picker()).getByLabelText('Maelling')).not.toBeChecked()
        expect(within(picker()).getByLabelText('Kattly')).not.toBeChecked()
        // Whole party checks every free hero.
        await user.click(within(picker()).getByRole('button', { name: 'Whole party' }))
        expect(within(picker()).getByLabelText('Maelling')).toBeChecked()
        expect(within(picker()).getByLabelText('Kattly')).toBeChecked()
        // Cancel starts nothing.
        await user.click(screen.getByRole('button', { name: 'Cancel' }))
        expect(screen.queryByRole('region', { name: /^Combat (planning|resolution)$/ })).toBeNull()

        await startCombat(user, ['Maelling'])
        expect(within(planning()).getByText('In this combat: Lydana, Maelling')).toBeInTheDocument()
        expect(
            within(chip('Lydana')).getByText('Combat 1 · Planning · Miss 0/5')
        ).toBeInTheDocument()
        expect(
            within(chip('Maelling')).getByText('Combat 1 · Planning · Miss 0/5')
        ).toBeInTheDocument()
        expect(within(chip('Kattly')).queryByText(/Combat/)).toBeNull()

        // One undo step takes the start back for both heroes.
        await user.click(screen.getByRole('button', { name: 'Undo start of combat' }))
        expect(screen.queryByRole('region', { name: /^Combat (planning|resolution)$/ })).toBeNull()
        expect(within(chip('Maelling')).queryByText(/Combat/)).toBeNull()
    })

    it('waits for every hero, locks resolution, and gives XP to both heroes', async () => {
        const user = await start()
        await startCombat(user, ['Maelling'])

        // Lydana: 3 Dark runes on the Miss track, then a stop.
        random.mockReturnValue(0.99)
        await draw(user)
        await stop(user)
        expect(resolution()).toBeNull()
        expect(within(planning()).getByText(/Still planning: Maelling/)).toBeInTheDocument()
        expect(
            within(chip('Lydana')).getByText('Combat 1 · Stopped · Miss 3/5')
        ).toBeInTheDocument()
        // Resolution has not started: an exhaust still opens planning again.
        expect(within(planning()).getByRole('button', { name: 'Exhaust hero card' })).toBeEnabled()

        // Maelling plans on her own: Earth runes on the feats, then a stop.
        await user.click(chip('Maelling'))
        expect(within(missTrack()).getByText('0 / 5')).toBeInTheDocument()
        random.mockReturnValue(0)
        await draw(user)
        expect(
            within(chip('Maelling')).getByText('Combat 1 · Planning · Miss 0/5')
        ).toBeInTheDocument()
        await stop(user)
        // Every hero is done: resolution waits for the tap.
        expect(resolution()).toBeNull()
        await startResolution(user)
        expect(
            within(resolution() ?? planning()).getByText(
                'Positive statuses trigger, the permanent one included'
            )
        ).toBeInTheDocument()
        expect(within(planning()).queryByRole('button', { name: 'Exhaust hero card' })).toBeNull()

        // Lydana kept her planning; her effect stays the same after a forced exhaust.
        await user.click(chip('Lydana'))
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
        expect(resolution()).not.toBeNull()
        await user.click(
            within(screen.getByRole('region', { name: 'Hero card' })).getByRole('button', {
                name: 'Forced exhaust'
            })
        )
        expect(
            within(resolution() ?? planning()).getByText(
                'Positive statuses trigger, the permanent one included'
            )
        ).toBeInTheDocument()
        expect(within(planning()).queryByRole('button', { name: 'Exhaust hero card' })).toBeNull()

        // Enemies defeated: 1 XP for Lydana and Maelling, every rune back in the bag.
        await endCombat(user, 'Enemies defeated')
        expect(screen.queryByRole('region', { name: /^Combat (planning|resolution)$/ })).toBeNull()
        expect(xpShown()).toBe('1 / 3')
        await user.click(chip('Maelling'))
        expect(xpShown()).toBe('1 / 3')
        await user.click(chip('Kattly'))
        expect(xpShown()).toBe('0 / 3')

        // One undo puts the combat and the XP back for both.
        await user.click(screen.getByRole('button', { name: 'Undo enemies defeated' }))
        await user.click(chip('Maelling'))
        expect(xpShown()).toBe('0 / 3')
        expect(resolution()).not.toBeNull()
        await user.click(chip('Lydana'))
        expect(xpShown()).toBe('0 / 3')
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
    })

    it('lets a hero who stopped exhaust while another hero still plans', async () => {
        const user = await start()
        await startCombat(user, ['Maelling'])
        // Lydana: Earth, Earth, Fire, then 3 Dark runes, then a stop.
        await draw(user)
        random.mockReturnValue(0.99)
        await draw(user)
        await stop(user)
        await user.click(within(planning()).getByRole('button', { name: 'Exhaust hero card' }))
        expect(within(missTrack()).getByText('0 / 5')).toBeInTheDocument()
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeEnabled()
        expect(
            within(chip('Lydana')).getByText('Combat 1 · Planning · Miss 0/5')
        ).toBeInTheDocument()
    })

    it('lets the last hero who fills the Miss track still exhaust before resolution', async () => {
        const user = await start()
        await startCombat(user, ['Maelling'])
        await draw(user)
        await stop(user)
        // Maelling: 3 Dark runes, then Dark, Dark, Wind fill the Miss track.
        await user.click(chip('Maelling'))
        random.mockReturnValue(0.99)
        await draw(user)
        await draw(user)
        expect(within(missTrack()).getByText('5 / 5')).toBeInTheDocument()
        expect(within(planning()).getByRole('button', { name: 'Start resolution' })).toBeEnabled()
        await user.click(within(planning()).getByRole('button', { name: 'Exhaust hero card' }))
        expect(within(missTrack()).getByText('3 / 5')).toBeInTheDocument()
        expect(within(planning()).queryByRole('button', { name: 'Start resolution' })).toBeNull()
        expect(within(planning()).getByRole('button', { name: 'Draw 3' })).toBeEnabled()
    })

    it('runs a combat in each region and ends one without the other', async () => {
        const user = await start()
        // Lydana fights alone.
        await startCombat(user, [])
        await draw(user)
        // Maelling and Kattly fight in another region: Lydana is not offered.
        await user.click(chip('Maelling'))
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        expect(within(picker()).queryByLabelText('Lydana')).toBeNull()
        await user.click(within(picker()).getByLabelText('Kattly'))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        expect(
            within(chip('Lydana')).getByText('Combat 1 · Planning · Miss 0/5')
        ).toBeInTheDocument()
        expect(
            within(chip('Kattly')).getByText('Combat 2 · Planning · Miss 0/5')
        ).toBeInTheDocument()
        expect(within(planning()).getByText('In this combat: Maelling, Kattly')).toBeInTheDocument()

        // Combat over for Lydana: Maelling and Kattly keep planning.
        await user.click(chip('Lydana'))
        await endCombat(user, 'Combat over')
        expect(within(chip('Lydana')).queryByText(/Combat/)).toBeNull()
        // The other combat keeps its number.
        expect(
            within(chip('Kattly')).getByText('Combat 2 · Planning · Miss 0/5')
        ).toBeInTheDocument()
        // End adventure waits for the other combat.
        expect(screen.getByRole('button', { name: 'End adventure' })).toBeDisabled()

        // Enemies defeated for Maelling and Kattly: Lydana gains nothing.
        await user.click(chip('Maelling'))
        await stop(user)
        await user.click(chip('Kattly'))
        await stop(user)
        await endCombat(user, 'Enemies defeated')
        expect(xpShown()).toBe('1 / 3')
        await user.click(chip('Lydana'))
        expect(xpShown()).toBe('0 / 3')
    })
})

describe('party combat keys', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    const freeDrawn = () =>
        within(screen.getByRole('region', { name: 'Free draw' })).queryAllByRole('img').length

    it('opens the picker with C, and F, T, R and C do nothing while it is open', async () => {
        const user = await start()
        await user.keyboard('c')
        expect(within(picker()).getByLabelText('Lydana')).toBeChecked()
        await user.keyboard('ftrc')
        expect(screen.getByRole('region', { name: 'Start combat' })).toBeInTheDocument()
        expect(screen.queryByRole('region', { name: 'Test' })).not.toBeInTheDocument()
        expect(freeDrawn()).toBe(0)
        expect(screen.getByRole('button', { name: /Undo/ })).toBeDisabled()

        // Escape closes the picker; then the keys act again.
        await user.keyboard('{Escape}')
        expect(screen.queryByRole('region', { name: 'Start combat' })).not.toBeInTheDocument()
        await user.keyboard('f')
        expect(freeDrawn()).toBe(1)
    })

    it('closes the picker with Escape after a tap on a hero', async () => {
        const user = await start()
        await user.keyboard('c')
        await user.click(within(picker()).getByLabelText('Maelling'))
        expect(within(picker()).getByLabelText('Maelling')).toBeChecked()
        await user.keyboard('{Escape}')
        expect(screen.queryByRole('region', { name: 'Start combat' })).not.toBeInTheDocument()
    })

    it('closes the picker when the player opens a test', async () => {
        const user = await start()
        await user.keyboard('c')
        await user.click(screen.getByRole('button', { name: 'Test' }))
        expect(screen.getByRole('region', { name: 'Test' })).toBeInTheDocument()
        await user.click(
            within(screen.getByRole('region', { name: 'Test' })).getByRole('button', {
                name: 'Cancel'
            })
        )
        expect(screen.queryByRole('region', { name: 'Start combat' })).not.toBeInTheDocument()
    })

    it('starts resolution with V once every hero of the combat is done', async () => {
        const user = await start()
        await startCombat(user, ['Maelling'])
        await user.keyboard('d')
        await user.keyboard('s')
        // Maelling still plans: V does nothing yet.
        await user.keyboard('v')
        expect(resolution()).toBeNull()
        await user.click(chip('Maelling'))
        await user.keyboard('d')
        await user.keyboard('s')
        expect(
            within(planning()).getByRole('button', { name: 'Start resolution' })
        ).toHaveAttribute('title', expect.stringContaining('Shortcut: V'))
        await user.keyboard('v')
        expect(resolution()).not.toBeNull()
        expect(screen.getByRole('button', { name: 'Undo start of resolution' })).toBeEnabled()
    })
})
