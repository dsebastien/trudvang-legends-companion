import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import App from './App'
import { FEATS_OPEN_KEY } from './components/progress-panel'

type User = ReturnType<typeof userEvent.setup>

/** A campaign with Volgr, in a combat where the app draws his feat cards. */
const start = async (rename?: { feat: string; name: string }) => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    await user.click(screen.getByRole('button', { name: /Volgr/ }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    if (rename) {
        const progress = screen.getByRole('region', { name: 'Experience and feats' })
        await user.click(within(progress).getByRole('button', { name: 'Edit names' }))
        const field = within(progress).getByRole('textbox', { name: rename.feat })
        await user.clear(field)
        await user.type(field, rename.name)
        await user.click(within(progress).getByRole('button', { name: 'Done' }))
    }
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    await user.selectOptions(screen.getByLabelText('Feat cards of Volgr'), 'draw')
    await user.click(screen.getByRole('button', { name: 'Start the combat' }))
    return user
}

const planning = () => screen.getByRole('region', { name: /^Combat (planning|resolution)$/ })
const toPlace = () => within(planning()).queryByRole('group', { name: 'Runes to place' })
const missTrack = () => within(planning()).getByRole('region', { name: 'Miss track' })
const onFeats = () => within(planning()).getByRole('region', { name: 'On feats' })
const button = (name: string | RegExp) => within(planning()).getByRole('button', { name })
/** The line of a feat card in hand, by its name. */
const feat = (name: string) => {
    const item = within(within(planning()).getByRole('region', { name: 'Feat cards' }))
        .getAllByRole('listitem')
        .find((line) => line.querySelector('.feat-name')?.textContent === name)
    if (!item) throw new Error(`No feat card ${name}`)
    return item
}
const odds = (label: string) =>
    within(planning()).getByText(label).closest('div')?.querySelector('strong')?.textContent

/** Draws 3 runes with the random numbers given, one per rune. */
const draw = async (user: User, random: MockInstance<() => number>, ...values: number[]) => {
    for (const value of values) random.mockReturnValueOnce(value)
    await user.click(button('Draw 3'))
}

describe('rune slots in planning', () => {
    // Volgr's bag, in the order of the bag: 3 Earth, 4 Fire, 1 Water, 2 Wind, 5 Dark.
    // A random number r draws the rune at floor(r × the runes left).
    let random: MockInstance<() => number>

    beforeEach(() => {
        localStorage.clear()
        // The feats panel open, as a player who opened it once on this device.
        localStorage.setItem(FEATS_OPEN_KEY, 'true')
        // 0 draws the first cards of the feat deck: Shield Bash, Sacrifice, Parry, Shieldwall.
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('places the runes of Volgr on the slots of his feats, with the odds of each feat', async () => {
        const user = await start()
        // Sacrifice needs the 1 Water rune and 1 of the 3 Earth runes: (91 - 55) / 455.
        expect(within(feat('Sacrifice')).getByText('Next Draw 3 fills it: 8%')).toBeInTheDocument()
        // Parry needs a Wind rune and an Earth rune: (455 - 286 - 220 + 120) / 455.
        expect(within(feat('Parry')).getByText(/15%/)).toBeInTheDocument()

        // Fire, Fire, Wind: each fits a free slot, so each waits to be placed.
        await draw(user, random, 0.21, 0.22, 0.5)
        expect(within(toPlace() ?? planning()).getAllByRole('button')).toHaveLength(3)
        expect(button('Draw 3')).toBeDisabled()
        expect(button('Stop drawing')).toBeDisabled()
        // The first rune to place is chosen: its free slots are offered, a Wind slot is not.
        expect(
            within(planning()).queryByRole('button', { name: /Place the fire rune on Parry/ })
        ).not.toBeInTheDocument()
        await user.click(button('Place the fire rune on Shield Bash, slot 1'))
        await user.click(button('Place the fire rune on Shield Bash, slot 2'))
        expect(within(feat('Shield Bash')).getByText('Active')).toBeInTheDocument()

        // A keyboard places the Wind rune too.
        button('Wind rune to place').focus()
        await user.keyboard('{Enter}')
        button('Place the wind rune on Parry, slot 1').focus()
        await user.keyboard('{Enter}')
        expect(toPlace()).not.toBeInTheDocument()
        expect(button('Draw 3')).toBeEnabled()

        // One undo takes the 3 taps back; the runes wait again.
        await user.click(screen.getByRole('button', { name: 'Undo Volgr: rune placement' }))
        expect(within(toPlace() ?? planning()).getAllByRole('button')).toHaveLength(3)
        await user.click(button('Place the fire rune on Shieldwall, slot 1'))
        await user.click(button('Place the fire rune on Shield Bash, slot 1'))
        await user.click(button('Place the wind rune on Parry, slot 1'))
        // A rune of the last group moves to another free slot it fits.
        await user.click(button('Move the fire rune on Shieldwall, slot 1'))
        await user.click(button('Place the fire rune on Shield Bash, slot 2'))
        expect(within(feat('Shield Bash')).getByText('Active')).toBeInTheDocument()
        expect(within(feat('Shieldwall')).queryByText('Active')).not.toBeInTheDocument()

        // Wind, Dark, Earth: the Wind rune fits no free slot and goes to the Miss track by itself.
        await draw(user, random, 0.55, 0.99, 0)
        expect(within(missTrack()).getByText('2 / 5')).toBeInTheDocument()
        expect(within(toPlace() ?? planning()).getAllByRole('button')).toHaveLength(1)
        expect(within(missTrack()).queryByRole('button')).not.toBeInTheDocument()
        // The runes of the first group stay where they are.
        expect(
            within(planning()).queryByRole('button', { name: /Move the fire rune/ })
        ).not.toBeInTheDocument()
        expect(onFeats()).toHaveTextContent(/on the feat cards/)
        // The odds of a full Miss track wait for the Earth rune: it takes one of the free slots.
        expect(
            within(planning()).queryByText('Next Draw 3 fills the Miss track')
        ).not.toBeInTheDocument()
        expect(odds('Dark rune in the next Draw 3')).toMatch(/%$/)

        // Exhaust hero card takes the whole last group back, the rune to place included.
        await user.click(button('Exhaust hero card'))
        expect(toPlace()).not.toBeInTheDocument()
        expect(within(missTrack()).getByText('0 / 5')).toBeInTheDocument()
    })

    it('lets the player choose for a typed feat with no slot data', async () => {
        const user = await start({ feat: 'Name of hero feat 2', name: 'Kick' })
        expect(within(feat('Kick')).queryAllByRole('img')).toHaveLength(0)
        // Wind, Wind, Dark: the first Wind rune fits Parry; the second fits no known slot, so it
        // goes on a feat, the typed one. Only the Dark rune goes to the Miss track by itself.
        await draw(user, random, 0.54, 0.6, 0.99)
        expect(within(toPlace() ?? planning()).getAllByRole('button')).toHaveLength(2)
        expect(within(missTrack()).getByText('1 / 5')).toBeInTheDocument()
        await user.click(
            within(onFeats()).getByRole('button', { name: 'Move the wind rune to the Miss track' })
        )
        expect(within(missTrack()).getByText('2 / 5')).toBeInTheDocument()
        await user.click(
            within(missTrack()).getByRole('button', {
                name: 'Move the wind rune back to the feats'
            })
        )
        // The Wind rune to place may go on Parry or on the typed feat.
        expect(button('Place the wind rune on Parry, slot 1')).toBeInTheDocument()
        await user.click(button('Put the wind rune on a feat with no slot data'))
        expect(toPlace()).not.toBeInTheDocument()
        expect(within(onFeats()).getAllByRole('img')).toHaveLength(2)
        // With a feat with no slot data, only Dark runes count in the Miss track odds.
        expect(odds('Next Draw 3 fills the Miss track')).toBe('0%')
    })

    it('keeps a rune put on a typed feat on it, with Parry free (R p.19)', async () => {
        const user = await start({ feat: 'Name of hero feat 2', name: 'Kick' })
        // Wind, Wind, Dark: the first Wind rune waits for Parry; the second goes on Kick.
        await draw(user, random, 0.54, 0.6, 0.99)
        await user.click(button('Put the wind rune on a feat with no slot data'))
        expect(toPlace()).not.toBeInTheDocument()
        expect(within(onFeats()).getAllByRole('img')).toHaveLength(2)
        // The Wind slot of Parry is free, but no rune on Kick may move to it.
        expect(within(feat('Parry')).queryByText('Active')).not.toBeInTheDocument()
        expect(
            within(onFeats()).queryByRole('button', { name: /Choose the wind rune/ })
        ).not.toBeInTheDocument()
        // A tap on either rune only moves it to the Miss track.
        expect(
            within(onFeats())
                .getAllByRole('button')
                .map((rune) => rune.getAttribute('aria-label'))
        ).toEqual(Array(2).fill('Move the wind rune to the Miss track'))
        expect(
            within(planning()).queryByRole('button', { name: /Place the wind rune on/ })
        ).not.toBeInTheDocument()
    })

    it('lets the runes drawn before the cards are picked take a slot later', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={['/new']}>
                <App />
            </MemoryRouter>
        )
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        await user.click(screen.getByRole('button', { name: /Maelling/ }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        await user.click(screen.getByRole('button', { name: 'Start the combat' }))
        // Maelling's bag: 4 Earth, 2 Fire, 2 Water, 2 Wind, 5 Dark. 0 draws Earth, Earth, Earth
        // before any card is picked: they go on a feat with no slot.
        await user.click(button('Draw 3'))
        expect(within(onFeats()).getAllByRole('img')).toHaveLength(3)
        const choices = within(planning()).getByRole('group', { name: 'Pick your feat cards' })
        await user.click(within(choices).getByRole('button', { name: 'Mighty Shot' }))
        await user.click(within(choices).getByRole('button', { name: 'Focus' }))

        /** The first Earth rune on a feat with no slot. */
        const loose = () => {
            const [first] = within(onFeats()).getAllByRole('button', {
                name: 'Choose the earth rune to place it on a slot'
            })
            if (!first) throw new Error('No Earth rune on a feat')
            return first
        }
        await user.click(loose())
        // A chosen rune may still go to the Miss track.
        expect(button('Move the earth rune to the Miss track')).toBeInTheDocument()
        await user.click(button('Place the earth rune on Mighty Shot, slot 1'))
        await user.click(loose())
        await user.click(button('Place the earth rune on Mighty Shot, slot 2'))
        await user.click(loose())
        await user.click(button('Place the earth rune on Focus, slot 2'))
        expect(within(onFeats()).queryAllByRole('img')).toHaveLength(0)
        expect(within(feat('Mighty Shot')).getByText('Active')).toBeInTheDocument()
        // Focus needs a Water rune: 1 - C(10, 3) / C(12, 3) = 45%.
        expect(within(feat('Focus')).getByText('Next Draw 3 fills it: 45%')).toBeInTheDocument()
        expect(odds('Next Draw 3 fills the Miss track')).toBe('0%')
    })
})
