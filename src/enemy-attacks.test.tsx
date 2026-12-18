import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { healthOf } from './domain/health'
import { loadAppData } from './store/storage'
import { stepperNumber, typeNumber } from './test/steppers'
import { smallControls } from './test/tap-targets'
import { openFoldedPanels } from './test/folds'

type User = ReturnType<typeof userEvent.setup>

/** A campaign of the heroes named, the first one active. */
const start = async (heroes: string[]) => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    for (const name of heroes)
        await user.click(screen.getByRole('button', { name: new RegExp(name) }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const kindsPanel = () => within(screen.getByRole('region', { name: 'Enemy kinds' }))
const planning = () =>
    within(screen.getByRole('region', { name: /^Combat (planning|resolution)$/ }))
const enemies = () => within(planning().getByRole('region', { name: 'Enemies' }))
const enemy = (label: string) => within(enemies().getByRole('listitem', { name: label }))
const strike = (label: string) => within(enemies().getByRole('form', { name: `${label} attacks` }))
/** The odds line of the next card in the enemy attack form. */
const odds = (label: string) => strike(label).getByText(/^Next card:/)
const switcher = () => within(screen.getByRole('navigation', { name: 'Characters' }))

/** A Draugr kind: health 5, attack 3, defense 2, Ability 1 "Poison". */
const addDraugr = async (user: User) => {
    await user.click(kindsPanel().getByRole('button', { name: 'New enemy kind' }))
    const form = within(kindsPanel().getByRole('form', { name: 'New enemy kind' }))
    await user.type(form.getByLabelText('Name'), 'Draugr')
    for (const [label, value] of [
        ['Health', 5],
        ['Attack', 3],
        ['Defense', 2]
    ] as const) {
        await user.clear(form.getByLabelText(label))
        await user.type(form.getByLabelText(label), String(value))
    }
    await user.type(form.getByLabelText('Ability 1'), 'Poison')
    await user.click(form.getByRole('button', { name: 'Save' }))
}

/**
 * A combat of the active hero and the heroes named against Draugr, every hero stopped, and
 * resolution started.
 */
const resolveCombat = async (user: User, count: number, others: string[] = []) => {
    await user.click(screen.getByRole('button', { name: 'Start combat' }))
    const picker = within(screen.getByRole('region', { name: 'Start combat' }))
    for (const name of others)
        await user.click(
            within(picker.getByRole('group', { name: 'Heroes in the combat' })).getByLabelText(name)
        )
    await typeNumber(user, picker, 'Number of Draugr', count)
    await user.click(picker.getByRole('button', { name: 'Start the combat' }))
    const first = screen
        .getByRole('navigation', { name: 'Characters' })
        .querySelector('[aria-pressed="true"]')
    for (const name of others) {
        await user.click(planning().getByRole('button', { name: 'Stop drawing' }))
        await user.click(switcher().getByRole('button', { name: new RegExp(name) }))
    }
    await user.click(planning().getByRole('button', { name: 'Stop drawing' }))
    await user.click(planning().getByRole('button', { name: 'Start resolution' }))
    return first
}

const heroHealth = (name: string) => {
    const hero = loadAppData().campaigns[0]?.characters.find((item) => item.name === name)
    if (!hero) throw new Error(`No ${name}`)
    return healthOf(hero)
}

describe('enemy attacks', () => {
    beforeEach(() => {
        localStorage.clear()
        openFoldedPanels()
        vi.restoreAllMocks()
    })

    it('resolves the attack of each enemy once, with a recorded card, as one undo step', async () => {
        const user = await start(['Lydana'])
        await addDraugr(user)
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        const picker = within(screen.getByRole('region', { name: 'Start combat' }))
        await user.click(picker.getByRole('button', { name: 'One more Draugr' }))
        await user.click(picker.getByRole('button', { name: 'Start the combat' }))
        // Before resolution, the enemies do not attack.
        expect(enemies().queryByRole('button', { name: 'It attacks: Draugr' })).toBeNull()
        await user.click(planning().getByRole('button', { name: 'Stop drawing' }))
        await user.click(planning().getByRole('button', { name: 'Start resolution' }))

        const steps = within(planning().getByRole('list', { name: 'Steps of resolution' }))
        expect(steps.getAllByRole('listitem')).toHaveLength(5)
        expect(
            enemies().getByText('Enemy attacks left: 1. Choose the order (R p.27).')
        ).toBeVisible()
        expect(enemy('Draugr').getByText('1 attack left')).toBeVisible()

        // The visible words say who attacks whom, and the accessible names contain them.
        const strikeButton = enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' })
        expect(strikeButton).toHaveTextContent('It attacks')
        expect(
            enemy('Draugr').getByRole('button', { name: 'Attack it: Draugr' })
        ).toHaveTextContent('Attack it')
        // The end buttons say what each does, in one line.
        expect(
            planning().getByText('Over: no XP, the enemies left stay in the region.', {
                exact: false
            })
        ).toBeVisible()
        await user.click(strikeButton)
        const defenders = within(
            strike('Draugr').getByRole('radiogroup', { name: 'Defending hero' })
        )
        expect(defenders.getByLabelText('Lydana')).toBeChecked()
        expect(strike('Draugr').getByRole('button', { name: 'Resolve the attack' })).toBeDisabled()
        await user.click(strike('Draugr').getByRole('button', { name: '+1' }))
        expect(strike('Draugr').getByText('Attack 3 + 1 = 4')).toBeVisible()
        // The defense starts at 0 (no Block): + raises it, with no number field.
        expect(stepperNumber(strike('Draugr'), 'Defense of Lydana')).toHaveTextContent('0')
        expect(strike('Draugr').getByText('Lydana loses 4 health.')).toBeVisible()
        expect(strike('Draugr').queryByRole('spinbutton')).toBeNull()
        await user.click(strike('Draugr').getByRole('button', { name: 'One more defense' }))
        await user.click(strike('Draugr').getByRole('button', { name: 'One more defense' }))
        expect(strike('Draugr').getByText('Lydana loses 2 health.')).toBeVisible()
        await user.click(strike('Draugr').getByRole('button', { name: 'Resolve the attack' }))

        expect(heroHealth('Lydana')).toBe(6)
        expect(loadAppData().campaigns[0]?.attackDeck.revealed).toEqual(['plus1'])
        expect(enemies().getByText('Every enemy attack is resolved.')).toBeVisible()
        expect(enemy('Draugr').queryByRole('button', { name: 'It attacks: Draugr' })).toBeNull()
        expect(enemy('Draugr').getByText('No attack left')).toBeVisible()
        expect(enemies().getByRole('heading', { name: /Enemies/ })).toHaveFocus()

        await user.click(screen.getByRole('button', { name: 'Undo enemy attack' }))
        expect(heroHealth('Lydana')).toBe(8)
        expect(loadAppData().campaigns[0]?.attackDeck.revealed).toEqual([])
        expect(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' })).toBeVisible()
    })

    it('shows the whole text of a long ability a card triggers', async () => {
        const user = await start(['Lydana'])
        await user.click(kindsPanel().getByRole('button', { name: 'New enemy kind' }))
        const form = within(kindsPanel().getByRole('form', { name: 'New enemy kind' }))
        await user.type(form.getByLabelText('Name'), 'Draugr')
        await user.clear(form.getByLabelText('Health'))
        await user.type(form.getByLabelText('Health'), '5')
        const eighty = 'Chill: the hero hit takes 1 more damage until the end of the round'.padEnd(
            80,
            '.'
        )
        await user.click(form.getByLabelText('Ability 1'))
        await user.paste(eighty)
        await user.click(form.getByRole('button', { name: 'Save' }))
        await resolveCombat(user, 1)
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        await user.click(strike('Draugr').getByRole('button', { name: '+0, Ability 1' }))
        expect(strike('Draugr').getByText(`Ability 1: ${eighty}.`, { exact: false })).toBeVisible()
    })

    it('shows the ability a card triggers, the modifier alone, and a Miss', async () => {
        const user = await start(['Lydana'])
        await addDraugr(user)
        await resolveCombat(user, 1)
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        await user.click(strike('Draugr').getByRole('button', { name: '+0, Ability 1' }))
        expect(strike('Draugr').getByText(/Ability 1: Poison\./)).toBeVisible()
        await user.click(strike('Draugr').getByRole('button', { name: '−2, Ability 2' }))
        expect(
            strike('Draugr').getByText(/Ability 2: Draugr has none, the modifier only\./)
        ).toBeVisible()
        expect(strike('Draugr').getByText('Attack 3 − 2 = 1')).toBeVisible()
        await user.click(strike('Draugr').getByRole('button', { name: 'Miss, reshuffle' }))
        expect(strike('Draugr').getByText('Miss: Lydana loses no health.')).toBeVisible()
        // Escape closes the form with no change, and the focus goes back to its button.
        await user.keyboard('{Escape}')
        expect(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' })).toHaveFocus()
        expect(heroHealth('Lydana')).toBe(8)
    })

    it('keeps the form open with a message when the deck no longer holds the card', async () => {
        const user = await start(['Lydana'])
        await addDraugr(user)
        await resolveCombat(user, 1)
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        await user.click(strike('Draugr').getByRole('button', { name: '+2' }))
        // The only +2 leaves the deck while the form is open.
        await user.click(screen.getByRole('button', { name: 'Record +2' }))
        await user.click(strike('Draugr').getByRole('button', { name: 'Resolve the attack' }))
        expect(
            strike('Draugr').getByText(
                'The deck changed: no +2 card is left. Tap the card you revealed.'
            )
        ).toBeVisible()
        expect(heroHealth('Lydana')).toBe(8)
        // Another card clears the message, and the attack applies.
        await user.click(strike('Draugr').getByRole('button', { name: '+1' }))
        expect(strike('Draugr').queryByText(/The deck changed/)).toBeNull()
        await user.click(strike('Draugr').getByRole('button', { name: 'Resolve the attack' }))
        expect(heroHealth('Lydana')).toBe(4)
    })

    it('draws the card in the app in "Draw in the app" mode', async () => {
        const user = await start(['Lydana'])
        await addDraugr(user)
        await user.click(screen.getByRole('button', { name: 'Draw in the app' }))
        await resolveCombat(user, 1)
        // A random source of 0 draws the first card left: the −2, Ability 2.
        vi.spyOn(Math, 'random').mockReturnValue(0)
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        expect(strike('Draugr').queryByRole('group', { name: 'Enemy attack card' })).toBeNull()
        await user.click(strike('Draugr').getByRole('button', { name: 'Draw the attack card' }))
        expect(strike('Draugr').getByText(/Drawn: −2, Ability 2\./)).toBeVisible()
        expect(stepperNumber(strike('Draugr'), 'Defense of Lydana')).toHaveFocus()
        expect(strike('Draugr').getByText('Lydana loses 1 health.')).toBeVisible()
        // The draw is final: the card left the deck and stays on the enemy.
        expect(loadAppData().campaigns[0]?.attackDeck.revealed).toEqual(['minus2Ability2'])
        expect(strike('Draugr').queryByRole('button', { name: 'Draw the attack card' })).toBeNull()

        // Cancel keeps the card: the row names it, and the form shows it again.
        await user.click(strike('Draugr').getByRole('button', { name: 'Cancel' }))
        expect(enemy('Draugr').getByText('1 attack left, card drawn: −2, Ability 2')).toBeVisible()
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        expect(strike('Draugr').getByText(/Drawn: −2, Ability 2\./)).toBeVisible()
        expect(strike('Draugr').queryByRole('button', { name: 'Draw the attack card' })).toBeNull()

        await user.click(strike('Draugr').getByRole('button', { name: 'Resolve the attack' }))
        expect(heroHealth('Lydana')).toBe(7)
        expect(loadAppData().campaigns[0]?.attackDeck.revealed).toEqual(['minus2Ability2'])
        // The resolution and the draw are 2 undo steps.
        await user.click(screen.getByRole('button', { name: 'Undo enemy attack' }))
        expect(heroHealth('Lydana')).toBe(8)
        expect(enemy('Draugr').getByText('1 attack left, card drawn: −2, Ability 2')).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Undo enemy attack card draw' }))
        expect(enemy('Draugr').getByText('1 attack left')).toBeVisible()
        expect(loadAppData().campaigns[0]?.attackDeck.revealed).toEqual([])
    })

    it('shows the odds of the next card above the cards, with the abilities of the kind', async () => {
        const user = await start(['Lydana'])
        await addDraugr(user)
        await resolveCombat(user, 1)
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        // Draugr has Ability 1 only: Ability 2 does not show.
        const full = 'Next card: Miss 8% · on a hit, expected +0.3 · Ability 1 25%'
        expect(odds('Draugr').textContent).toBe(full)
        expect(odds('Draugr')).toBeVisible()
        // A tapped card is not in the deck yet: the odds stay.
        await user.click(strike('Draugr').getByRole('button', { name: '+1' }))
        expect(odds('Draugr').textContent).toBe(full)
        // A card recorded in the deck panel changes them: 11 left, (−2 −2 +0 +2 +3) / 10.
        await user.click(screen.getByRole('button', { name: 'Record +2' }))
        expect(odds('Draugr').textContent).toBe(
            'Next card: Miss 9% · on a hit, expected +0.1 · Ability 1 27%'
        )
    })

    it('shows the odds of the next card before a draw in the app, and not once drawn', async () => {
        const user = await start(['Lydana'])
        await addDraugr(user)
        await user.click(screen.getByRole('button', { name: 'Draw in the app' }))
        await resolveCombat(user, 1)
        vi.spyOn(Math, 'random').mockReturnValue(0)
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        expect(odds('Draugr').textContent).toBe(
            'Next card: Miss 8% · on a hit, expected +0.3 · Ability 1 25%'
        )
        await user.click(strike('Draugr').getByRole('button', { name: 'Draw the attack card' }))
        expect(strike('Draugr').queryByText(/^Next card:/)).toBeNull()
        await user.click(strike('Draugr').getByRole('button', { name: 'Cancel' }))
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        expect(strike('Draugr').queryByText(/^Next card:/)).toBeNull()
    })

    it('keeps a drawn card through a reload', async () => {
        const user = await start(['Lydana'])
        await addDraugr(user)
        await user.click(screen.getByRole('button', { name: 'Draw in the app' }))
        await resolveCombat(user, 1)
        vi.spyOn(Math, 'random').mockReturnValue(0)
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        await user.click(strike('Draugr').getByRole('button', { name: 'Draw the attack card' }))
        await user.keyboard('{Escape}')
        const id = loadAppData().campaigns[0]?.id ?? ''
        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${id}`]}>
                <App />
            </MemoryRouter>
        )
        await user.click(enemy('Draugr').getByRole('button', { name: 'It attacks: Draugr' }))
        expect(strike('Draugr').getByText(/Drawn: −2, Ability 2\./)).toBeVisible()
        await user.click(strike('Draugr').getByRole('button', { name: 'Resolve the attack' }))
        expect(heroHealth('Lydana')).toBe(7)
    })

    it('lets the players choose the defending hero among the heroes still standing', async () => {
        const user = await start(['Lydana', 'Volgr'])
        await addDraugr(user)
        await resolveCombat(user, 2, ['Volgr'])
        await user.click(enemy('Draugr 1').getByRole('button', { name: 'It attacks: Draugr 1' }))
        const defenders = within(
            strike('Draugr 1').getByRole('radiogroup', { name: 'Defending hero' })
        )
        // The hero of the panel (Volgr, selected last) defends by default: its chip is lit and
        // has the focus.
        const volgr = defenders.getByRole('radio', { name: 'Volgr' })
        const lydana = defenders.getByRole('radio', { name: 'Lydana' })
        expect(volgr).toBeChecked()
        expect(volgr).toHaveFocus()
        expect(volgr.closest('label')).toHaveClass('choice-chip', 'is-on')
        // The arrow keys move the choice, as in any radio group; a tap on a chip chooses it.
        await user.keyboard('{ArrowLeft}')
        expect(lydana).toBeChecked()
        expect(lydana.closest('label')).toHaveClass('is-on')
        await user.click(defenders.getByText('Volgr'))
        expect(volgr).toBeChecked()
        // Every control of the form is a tap target of 44 px at least: a chip for each radio.
        const chips = defenders.getAllByRole('radio').map((radio) => radio.closest('label'))
        expect(
            smallControls([
                ...strike('Draugr 1').getAllByRole('button'),
                ...chips.filter((chip) => chip !== null)
            ])
        ).toEqual([])
        await user.click(defenders.getByText('Lydana'))
        await user.click(strike('Draugr 1').getByRole('button', { name: '+3, reshuffle' }))
        expect(strike('Draugr 1').getByRole('group', { name: 'Defense of Lydana' })).toBeVisible()
        await user.click(strike('Draugr 1').getByRole('button', { name: 'Resolve the attack' }))
        expect(heroHealth('Lydana')).toBe(2)
        expect(heroHealth('Volgr')).toBe(11)
    })

    it('takes a hero at 0 health out of the combat, who still gains the XP', async () => {
        const user = await start(['Lydana'])
        await addDraugr(user)
        await resolveCombat(user, 2)
        // Attack 3 + 3, then 3 + 2, against defense 0: 11 health lost of 8.
        for (const [label, card] of [
            ['Draugr 1', '+3, reshuffle'],
            ['Draugr 2', '+2']
        ] as const) {
            await user.click(enemy(label).getByRole('button', { name: `It attacks: ${label}` }))
            await user.click(strike(label).getByRole('button', { name: card }))
            if (label === 'Draugr 2')
                expect(
                    strike(label).getByText(
                        'Lydana loses 5 health. Lydana is defeated: out of this combat.'
                    )
                ).toBeVisible()
            await user.click(strike(label).getByRole('button', { name: 'Resolve the attack' }))
        }
        expect(heroHealth('Lydana')).toBe(0)
        expect(planning().getByText('Defeated: out of this combat.')).toBeVisible()
        expect(planning().getByText(/Lydana makes no more attacks/)).toBeVisible()
        expect(enemy('Draugr 1').queryByRole('button', { name: 'Attack it: Draugr 1' })).toBeNull()
        const items = within(planning().getByRole('region', { name: 'Items' }))
        // Lydana has the starting item of the Dimwalker.
        expect(items.getByRole('button', { name: /^Use / })).toBeDisabled()
        expect(items.getByText('Defeated: out of this combat (R p.27).')).toBeVisible()
        for (const label of ['Draugr 1', 'Draugr 2']) {
            await user.click(enemy(label).getByRole('button', { name: `More for ${label}` }))
            await user.click(enemy(label).getByRole('button', { name: `Defeat ${label}` }))
        }
        const xp = loadAppData().campaigns[0]?.characters[0]?.progress.xp ?? 0
        await user.click(planning().getByRole('button', { name: 'Enemies defeated' }))
        await user.click(planning().getByRole('button', { name: 'Confirm enemies defeated' }))
        expect(loadAppData().campaigns[0]?.characters[0]?.progress.xp).toBe(xp + 1)
    })
})
