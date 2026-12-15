import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { RuneType } from './enums'
import { loadAppData } from './store/storage'
import { smallControls } from './test/tap-targets'

type User = ReturnType<typeof userEvent.setup>

/** Clicks the roster card of a hero, after opening the box of the hero when it is closed. */
const pickHero = async (user: User, name: string) => {
    const card = screen.getByRole('button', { name: new RegExp(name) })
    const box = card.closest('details')
    const summary = box?.querySelector('summary')
    if (box && !box.open && summary) await user.click(summary)
    await user.click(card)
}

const start = async (hero: string | { custom: string }) => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    if (typeof hero === 'string') {
        await pickHero(user, hero)
    } else {
        await user.type(screen.getByLabelText('Custom character'), hero.custom)
        await user.click(screen.getByRole('button', { name: 'Add' }))
    }
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const card = () => screen.queryByRole('region', { name: 'Hero setup' })
const inCard = () => {
    const region = card()
    if (!region) throw new Error('No setup card')
    return within(region)
}
const bagRegion = () => within(screen.getByRole('region', { name: 'In the bag' }))
const inBag = () => bagRegion().queryAllByRole('img').length
const tap = async (user: User, name: string, times = 1) => {
    for (let index = 0; index < times; index++)
        await user.click(inCard().getByRole('button', { name }))
}

/** Fills the card as the hero card of the test reads: 13 runes, max health 9. */
const fillCard = async (user: User) => {
    await tap(user, 'One more Fire rune', 3)
    await tap(user, 'One more Water rune', 2)
    await tap(user, 'One more Earth rune', 2)
    await tap(user, 'One more Wind rune')
    // The max health starts at 10.
    await tap(user, 'One less max health')
}

describe('hero setup card', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    afterEach(() => {
        cleanup()
        vi.restoreAllMocks()
    })

    it('sets up a new custom hero in one undo step that End adventure keeps', async () => {
        const user = await start({ custom: 'Astrid' })
        expect(card()).toBeInTheDocument()
        expect(bagRegion().getByText('No starting runes yet: set them up above.')).toBeVisible()
        // Dark preset to 5.
        expect(inCard().getByRole('group', { name: 'Starting Dark runes' })).toHaveTextContent('5')
        expect(inCard().getByText('5 runes')).toBeInTheDocument()

        await fillCard(user)
        expect(inCard().getByText('13 runes')).toBeInTheDocument()
        expect(inCard().getByRole('group', { name: 'Max health' })).toHaveTextContent('9')
        await user.click(inCard().getByRole('button', { name: 'Save' }))

        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(13)
        const astrid = loadAppData().campaigns[0]?.characters[0]
        expect(astrid?.runes.reduce((sum, rune) => sum + rune.count, 0)).toBe(13)
        expect(astrid?.gained.every((rune) => rune.count === 0)).toBe(true)
        expect(astrid?.maxHealth).toBe(9)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()

        // A free draw, then the end of the adventure: the starting runes stay.
        await user.keyboard('f')
        expect(inBag()).toBe(12)
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(inBag()).toBe(13)
        expect(card()).not.toBeInTheDocument()

        // Undo the end of the adventure and the free draw, then the setup: the card is back.
        await user.click(screen.getByRole('button', { name: 'Undo end adventure' }))
        await user.click(screen.getByRole('button', { name: 'Undo Astrid: free draw' }))
        await user.click(screen.getByRole('button', { name: 'Undo Astrid: hero setup' }))
        expect(card()).toBeInTheDocument()
        expect(inBag()).toBe(0)
        expect(loadAppData().campaigns[0]?.characters[0]?.maxHealth).toBeNull()
    })

    it('shows for a new custom hero, and tells a drawn-out bag apart', async () => {
        const user = await start({ custom: 'Ulf' })
        expect(card()).toBeInTheDocument()
        await user.click(inCard().getByRole('button', { name: 'Save' }))
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(5)

        // Draw every rune: the bag is empty after draws, not for want of starting runes.
        await user.click(screen.getByRole('button', { name: 'More runes' }))
        await user.click(screen.getByRole('button', { name: 'More runes' }))
        await user.click(screen.getByRole('button', { name: 'More runes' }))
        await user.click(screen.getByRole('button', { name: 'More runes' }))
        await user.keyboard('f')
        expect(inBag()).toBe(0)
        expect(
            bagRegion().getByText('The bag is empty. Put runes back to draw again.')
        ).toBeVisible()
    })

    it('asks a custom hero for the max health on the setup card', async () => {
        const user = await start({ custom: 'Astrid' })
        expect(inCard().getByText('Hero card')).toBeInTheDocument()
        // The card opens with the Dark preset: 5 runes.
        expect(inCard().getByRole('group', { name: 'Starting Dark runes' })).toHaveTextContent('5')
        expect(inCard().getByText('5 runes')).toBeInTheDocument()
        // The card asks for the max health: the health panel does not.
        const health = within(screen.getByRole('region', { name: 'Health and Chronicle points' }))
        expect(health.queryByRole('button', { name: /max health/ })).toBeNull()

        // Save keeps the preset runes as the starting runes.
        await user.click(inCard().getByRole('button', { name: 'Save' }))
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(5)
        expect(loadAppData().campaigns[0]?.characters[0]?.runes).toHaveLength(6)
        expect(health.getByRole('button', { name: 'Change max health' })).toBeInTheDocument()
    })

    it('reloads the form when the starting runes change elsewhere', async () => {
        const user = await start({ custom: 'Ulf' })
        await user.click(screen.getByText('Bag contents'))
        await user.click(screen.getByRole('button', { name: 'Edit starting runes' }))
        await user.click(screen.getByRole('button', { name: 'Add starting Fire rune' }))
        expect(inCard().getByRole('group', { name: 'Starting Fire runes' })).toHaveTextContent('1')
        expect(inCard().getByRole('group', { name: 'Starting Dark runes' })).toHaveTextContent('0')
        await user.click(inCard().getByRole('button', { name: 'Save' }))
        const ulf = loadAppData().campaigns[0]?.characters[0]
        expect(ulf?.runes.find((rune) => rune.type === RuneType.Fire)?.count).toBe(1)
        expect(ulf?.runes.reduce((sum, rune) => sum + rune.count, 0)).toBe(1)
    })

    it('says the bag is empty after draws when the hero drew its gained runes', async () => {
        const user = await start({ custom: 'Ulf' })
        await user.click(screen.getByRole('button', { name: 'Gain Wild rune' }))
        await user.keyboard('f')
        expect(inBag()).toBe(0)
        expect(
            bagRegion().getByText('The bag is empty. Put runes back to draw again.')
        ).toBeVisible()
        expect(card()).toBeInTheDocument()
    })

    it('never shows for a hero with starting runes and a max health', async () => {
        await start('Lydana')
        expect(card()).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Gain Dark rune' })).toBeInTheDocument()
    })

    it('never shows for Ivor: his bag and his max health come from his hero card', async () => {
        await start('Ivor')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('10 / 10')
        ).toBeInTheDocument()
    })

    it('never shows for Snorri: his bag and his max health come from his hero card', async () => {
        await start('Snorri')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Ketil: his bag and his max health come from his hero card', async () => {
        await start('Ketil')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('8 / 8')
        ).toBeInTheDocument()
    })

    it('never shows for Iona: her bag and her max health come from her hero card', async () => {
        await start('Iona')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Dora: her bag and her max health come from her hero card', async () => {
        await start('Dora')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Tolgjar: his bag and his max health come from his hero card', async () => {
        await start('Tolgjar')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('8 / 8')
        ).toBeInTheDocument()
    })

    it('never shows for Mell: her bag and her max health come from her hero card', async () => {
        await start('Mell')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Mordhan: his bag and his max health come from his hero card', async () => {
        await start('Mordhan')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Agnarbork: his bag and his max health come from his hero card', async () => {
        await start('Agnarbork')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Hjalmar: his bag and his max health come from his hero card', async () => {
        await start('Hjalmar')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('11 / 11')
        ).toBeInTheDocument()
    })

    it('never shows for Waldkarl: his bag and his max health come from his hero card', async () => {
        await start('Waldkarl')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('10 / 10')
        ).toBeInTheDocument()
    })

    it('never shows for Yrvvi: her bag and her max health come from her hero card', async () => {
        await start('Yrvvi')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('10 / 10')
        ).toBeInTheDocument()
    })

    it('never shows for Valvoja: her bag and her max health come from her hero card', async () => {
        await start('Valvoja')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Alteric: his bag and his max health come from his hero card', async () => {
        await start('Alteric')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Johrus: his bag and his max health come from his hero card', async () => {
        await start('Johrus')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('10 / 10')
        ).toBeInTheDocument()
    })

    it('never shows for Dorvid: his bag and his max health come from his hero card', async () => {
        await start('Dorvid')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('8 / 8')
        ).toBeInTheDocument()
    })

    it('never shows for Jharuk: his bag and his max health come from his hero card', async () => {
        await start('Jharuk')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('10 / 10')
        ).toBeInTheDocument()
    })

    it('never shows for Morkka: his bag, with 2 Wild runes, and his max health come from his hero card', async () => {
        await start('Morkka')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
        const wild = within(screen.getByRole('group', { name: 'Wild runes' }))
        expect(wild.getByText('2 starting')).toBeInTheDocument()
    })

    it('never shows for Yollannii: her bag and max health come from her hero card', async () => {
        await start('Yollannii')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Vorkal: his bag and his max health come from his hero card', async () => {
        await start('Vorkal')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('8 / 8')
        ).toBeInTheDocument()
        expect(
            within(screen.getByRole('group', { name: 'Hum tokens' })).getByText('0 / 6')
        ).toBeInTheDocument()
    })

    it('never shows for Didre: her bag and her max health come from her hero card', async () => {
        await start('Didre')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('11 / 11')
        ).toBeInTheDocument()
    })

    it('never shows for Einar: his bag and his max health come from his hero card', async () => {
        await start('Einar')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Hjordis: her bag and her max health come from her hero card', async () => {
        await start('Hjordis')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('8 / 8')
        ).toBeInTheDocument()
    })

    it('never shows for Nanna: her bag and her max health come from her hero card', async () => {
        await start('Nanna')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Sigge: his bag and his max health come from his hero card', async () => {
        await start('Sigge')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Ulf: his bag and his max health come from his hero card', async () => {
        await start('Ulf')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Lagertha: her bag and her max health come from her hero card', async () => {
        await start('Lagertha')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Njord: his bag and his max health come from his hero card', async () => {
        await start('Njord')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('never shows for Luriele: her bag and her max health come from her hero card', async () => {
        await start('Luriele')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('10 / 10')
        ).toBeInTheDocument()
    })

    it('never shows for Omenspeaker: his bag and his max health come from his hero card', async () => {
        await start('Omenspeaker')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('10 / 10')
        ).toBeInTheDocument()
    })

    it('never shows for Ymir: his bag and his max health come from his hero card', async () => {
        await start('Ymir')
        expect(card()).not.toBeInTheDocument()
        expect(inBag()).toBe(15)
        expect(
            within(screen.getByRole('group', { name: 'Health' })).getByText('9 / 9')
        ).toBeInTheDocument()
    })

    it('stops the steppers at their limits, with controls at least 44 px high', async () => {
        const user = await start({ custom: 'Ulf' })
        await tap(user, 'One less Dark rune', 5)
        expect(inCard().getByRole('button', { name: 'One less Dark rune' })).toBeDisabled()
        expect(inCard().getByText('0 runes')).toBeInTheDocument()
        // No rune: nothing to save.
        expect(inCard().getByRole('button', { name: 'Save' })).toBeDisabled()
        expect(smallControls(inCard().getAllByRole('button'))).toEqual([])
    })
})
