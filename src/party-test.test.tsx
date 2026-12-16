import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import App from './App'
import { smallControls } from './test/tap-targets'

type User = ReturnType<typeof userEvent.setup>

/** A campaign with Lydana, Volgr and Maelling. Lydana is the active hero. */
const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    for (const name of ['Lydana', 'Volgr', 'Maelling'])
        await user.click(screen.getByRole('button', { name: new RegExp(name) }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const switcher = () => screen.getByRole('navigation', { name: 'Characters' })
const chip = (name: string) => within(switcher()).getByRole('button', { name: new RegExp(name) })
const picker = () => screen.getByRole('region', { name: 'Start party test' })
const party = () => screen.getByRole('region', { name: 'Party test' })
const heroTest = () => screen.getByRole('region', { name: 'Test' })
const heroRow = (name: string) =>
    within(within(party()).getByRole('list', { name: 'Heroes in the test' }))
        .getByText(name)
        .closest('li')
const outcomeChance = (name: string) =>
    within(within(party()).getByRole('list', { name: 'Chance of each outcome' }))
        .getByText(name)
        .closest('li')
        ?.querySelector('strong')?.textContent
const inBag = () =>
    within(screen.getByRole('region', { name: 'In the bag' })).queryAllByRole('img').length

/** Opens the picker, picks Volgr too, Strength 2 and the outcome pair given, and starts. */
const startPartyTest = async (user: User, pair: string) => {
    await user.click(screen.getByRole('button', { name: 'Party test' }))
    await user.click(within(picker()).getByLabelText('Volgr'))
    await user.click(within(picker()).getByRole('button', { name: 'Strength' }))
    await user.click(within(picker()).getByRole('button', { name: 'Raise the difficulty' }))
    await user.click(within(picker()).getByLabelText(pair))
    await user.click(within(picker()).getByRole('button', { name: 'Start the test' }))
}

describe('party tests', () => {
    // Each bag, in the order of the bag, starts with Earth runes and ends with 5 Dark runes.
    // A random source of 0 draws the first rune of the bag each time, 0.99 the last one.
    let random: MockInstance<() => number>

    beforeEach(() => {
        localStorage.clear()
        random = vi.spyOn(Math, 'random').mockReturnValue(0)
    })

    it('picks the heroes, the type, the difficulty and the outcome pair', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Party test' }))
        // The picker takes the focus on its first control: the first hero.
        expect(within(picker()).getByLabelText('Lydana')).toHaveFocus()
        // The active hero is picked by default.
        expect(within(picker()).getByLabelText('Lydana')).toBeChecked()
        expect(within(picker()).getByLabelText('Volgr')).not.toBeChecked()
        expect(within(picker()).getByLabelText('At least 1 succeeds / all fail')).toBeChecked()
        const go = within(picker()).getByRole('button', { name: 'Start the test' })
        // No test type yet.
        expect(go).toBeDisabled()
        await user.click(within(picker()).getByRole('button', { name: 'Strength' }))
        expect(go).toBeEnabled()
        // A single hero: exactly 1 hero.
        await user.click(within(picker()).getByRole('button', { name: 'Whole party' }))
        await user.click(within(picker()).getByLabelText('A single hero: succeeds / fails'))
        expect(go).toBeDisabled()
        expect(within(picker()).getByText('A single hero: pick exactly 1 hero.')).toBeVisible()
        await user.click(within(picker()).getByRole('button', { name: 'Cancel' }))
        expect(screen.queryByRole('region', { name: 'Start party test' })).toBeNull()
    })

    it('hides the Event draw line of the Engage phase while a party test is open', async () => {
        const user = await start()
        expect(screen.getByText(/draws 1 Event card/)).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Party test' }))
        expect(screen.queryByText(/draws 1 Event card/)).not.toBeInTheDocument()
        await user.click(within(picker()).getByRole('button', { name: 'Cancel' }))
        expect(screen.getByText(/draws 1 Event card/)).toBeVisible()
        await startPartyTest(user, 'Each hero on their own')
        expect(screen.queryByText(/draws 1 Event card/)).not.toBeInTheDocument()
        await user.click(within(party()).getByRole('button', { name: 'End test' }))
        expect(screen.getByText(/draws 1 Event card/)).toBeVisible()
    })

    it('shows the outcome pairs as chips of a radio group, moved with the arrow keys', async () => {
        const user = await start()
        await user.click(screen.getByRole('button', { name: 'Party test' }))
        const pairs = within(within(picker()).getByRole('radiogroup', { name: 'Outcome pair' }))
        const any = pairs.getByRole('radio', { name: 'At least 1 succeeds / all fail' })
        const all = pairs.getByRole('radio', { name: 'All succeed / at least 1 fails' })
        expect(pairs.getAllByRole('radio')).toHaveLength(4)
        // Every button and chip of the picker is a tap target of 44 px at least.
        const chips = pairs.getAllByRole('radio').map((radio) => radio.closest('label'))
        expect(
            smallControls([
                ...within(picker()).getAllByRole('button'),
                ...chips.filter((chip) => chip !== null)
            ])
        ).toEqual([])
        // The chosen chip is lit.
        expect(any.closest('label')).toHaveClass('choice-chip', 'is-on')
        expect(all.closest('label')).not.toHaveClass('is-on')
        // A tap on a chip chooses it.
        await user.click(pairs.getByText('All succeed / at least 1 fails'))
        expect(all).toBeChecked()
        expect(all.closest('label')).toHaveClass('is-on')
        // The arrow keys move the choice, as in any radio group.
        await user.keyboard('{ArrowRight}')
        expect(pairs.getByRole('radio', { name: 'A single hero: succeeds / fails' })).toBeChecked()
        await user.keyboard('{ArrowLeft}')
        expect(all).toBeChecked()
        expect(all).toHaveFocus()
    })

    it('runs a full party test: chances, draws, the outcome, and the end as one undo step', async () => {
        const user = await start()
        await startPartyTest(user, 'At least 1 succeeds / all fail')
        expect(within(party()).getByRole('heading', { name: 'Strength 2' })).toBeVisible()
        expect(within(party()).getByText('0/2 drawn')).toBeVisible()
        // Lydana: 2 Fire of 15, both in the 7 drawn: C(13,5) / C(15,7) = 1287 / 6435 = 20%.
        expect(heroRow('Lydana')).toHaveTextContent('To draw · chance 20%')
        // Volgr: 4 Fire of 15, at least 2: 1 - (330 + 1848) / 6435 = 66%.
        expect(heroRow('Volgr')).toHaveTextContent('To draw · chance 66%')
        expect(
            within(within(party()).getByRole('list', { name: 'Heroes in the test' })).queryByText(
                'Maelling'
            )
        ).toBeNull()
        // At least 1 succeeds: 1 - 0.8 x (2178 / 6435) = 73%; all fail: 27%.
        expect(outcomeChance('At least 1 hero succeeds')).toBe('73%')
        expect(outcomeChance('All heroes fail')).toBe('27%')

        // Lydana draws in her own test: the type and difficulty of the party test, no Cancel.
        expect(within(heroTest()).getByRole('heading', { name: 'Strength 2' })).toBeVisible()
        expect(within(heroTest()).queryByRole('button', { name: 'Strength' })).toBeNull()
        expect(within(heroTest()).queryByRole('button', { name: 'Cancel' })).toBeNull()
        // The last 7 runes of her bag: 5 Dark and 2 Wind, no Fire. She fails.
        random.mockReturnValue(0.99)
        await user.click(within(heroTest()).getByRole('button', { name: 'Draw 7' }))
        expect(heroRow('Lydana')).toHaveTextContent('0 successes: Failure')
        // Her own test does not end alone.
        expect(within(heroTest()).queryByRole('button', { name: 'End test' })).toBeNull()
        // The chances follow the draws: only Volgr can succeed now.
        expect(outcomeChance('At least 1 hero succeeds')).toBe('66%')
        expect(outcomeChance('All heroes fail')).toBe('34%')
        expect(within(party()).getByRole('status')).toHaveTextContent('1 to draw')
        expect(chip('Lydana')).toHaveAccessibleName(/, party test 1, drawn$/)
        expect(within(chip('Lydana')).queryByText('Test')).toBeNull()
        expect(chip('Volgr')).toHaveAccessibleName(/, party test 1, to draw$/)
        expect(within(chip('Volgr')).getByText('Test')).toBeVisible()

        // Volgr draws: 3 Earth and 4 Fire, 4 successes. His row in the test selects him.
        random.mockReturnValue(0)
        const heroes = within(within(party()).getByRole('list', { name: 'Heroes in the test' }))
        expect(heroes.getByRole('button', { name: /^Lydana/ })).toHaveAttribute(
            'aria-current',
            'true'
        )
        await user.click(heroes.getByRole('button', { name: /^Volgr/ }))
        expect(screen.getByRole('heading', { level: 1, name: 'Volgr' })).toBeInTheDocument()
        expect(document.activeElement).toBe(chip('Volgr'))
        await user.click(within(heroTest()).getByRole('button', { name: 'Draw 7' }))
        expect(heroRow('Volgr')).toHaveTextContent('4 successes: Success')
        expect(within(party()).getByRole('status')).toHaveTextContent(
            'Outcome: At least 1 hero succeeds'
        )

        // End test: every rune of the party goes back, as one undo step.
        await user.click(within(party()).getByRole('button', { name: 'End test' }))
        expect(screen.queryByRole('region', { name: 'Party test' })).toBeNull()
        expect(inBag()).toBe(15)
        await user.click(chip('Lydana'))
        expect(inBag()).toBe(15)
        expect(screen.getByRole('button', { name: 'Party test' })).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Undo end of party test' }))
        expect(within(party()).getByRole('status')).toHaveTextContent(
            'Outcome: At least 1 hero succeeds'
        )
        expect(inBag()).toBe(8)
    })

    it('shows each result for "each hero on their own", and keeps the heroes out of a combat', async () => {
        const user = await start()
        await startPartyTest(user, 'Each hero on their own')
        expect(within(party()).queryByRole('list', { name: 'Chance of each outcome' })).toBeNull()
        // No combat for a hero in a test: the board shows the test.
        expect(screen.queryByRole('button', { name: 'Start combat' })).toBeNull()
        // Maelling is free: her combat picker leaves Lydana and Volgr out.
        await user.click(chip('Maelling'))
        await user.click(screen.getByRole('button', { name: 'Start combat' }))
        const heroes = screen.getByRole('group', { name: 'Heroes in the combat' })
        expect(within(heroes).queryByLabelText('Lydana')).toBeNull()
        expect(within(heroes).queryByLabelText('Volgr')).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Cancel' }))
        // Her party test picker leaves them out too.
        await user.click(screen.getByRole('button', { name: 'Party test' }))
        expect(within(picker()).queryByLabelText('Lydana')).toBeNull()
        expect(within(picker()).getByLabelText('Maelling')).toBeChecked()
        await user.keyboard('{Escape}')
        expect(screen.queryByRole('region', { name: 'Start party test' })).toBeNull()

        await user.click(chip('Lydana'))
        await user.click(within(heroTest()).getByRole('button', { name: 'Draw 7' }))
        await user.click(chip('Volgr'))
        await user.click(within(heroTest()).getByRole('button', { name: 'Draw 7' }))
        expect(within(party()).getByRole('status')).toHaveTextContent(
            'Every hero has drawn: each hero follows their own result.'
        )
        expect(heroRow('Lydana')).toHaveTextContent('2 successes: Success')
        expect(heroRow('Volgr')).toHaveTextContent('4 successes: Success')
    })

    it('draws 0 runes for a hero with an empty bag: the hero fails and the outcome comes', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={['/new']}>
                <App />
            </MemoryRouter>
        )
        await user.type(screen.getByLabelText('Campaign name'), 'Winter')
        await user.click(screen.getByRole('button', { name: /Lydana/ }))
        await user.type(screen.getByLabelText('Custom character'), 'Ulf')
        await user.click(screen.getByRole('button', { name: 'Add' }))
        await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
        await user.click(screen.getByRole('button', { name: 'Party test' }))
        await user.click(within(picker()).getByLabelText('Ulf'))
        await user.click(within(picker()).getByRole('button', { name: 'Strength' }))
        await user.click(within(picker()).getByLabelText('All succeed / at least 1 fails'))
        await user.click(within(picker()).getByRole('button', { name: 'Start the test' }))
        // Ulf has no rune: his chance is 0%, so all succeed is 0%.
        expect(heroRow('Ulf')).toHaveTextContent('To draw · chance 0%')
        expect(outcomeChance('All heroes succeed')).toBe('0%')
        // Lydana draws 2 Fire: a success.
        await user.click(within(heroTest()).getByRole('button', { name: 'Draw 7' }))
        await user.click(chip('Ulf'))
        await user.click(within(heroTest()).getByRole('button', { name: 'Draw 0' }))
        expect(heroRow('Ulf')).toHaveTextContent('0 successes: Failure')
        expect(within(party()).getByRole('status')).toHaveTextContent(
            'Outcome: At least 1 hero fails'
        )
    })
})
