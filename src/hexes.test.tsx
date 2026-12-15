import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { FEATS_OPEN_KEY } from './components/progress-panel'
import { characterFromTemplate, createCampaign, emptyRunes } from './domain/campaign'
import { freshBag } from './domain/bag'
import { CharacterName } from './enums'
import { charMap } from './k'
import { reducer } from './store/reducer'
import { loadAppData, saveAppData } from './store/storage'

/** A new campaign with Sigge (Westmark, a Warlock), active, Volgr and Hakon, a custom hero. */
const start = async () => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={['/new']}>
            <App />
        </MemoryRouter>
    )
    await user.type(screen.getByLabelText('Campaign name'), 'Westmark')
    const summary = screen.getByRole('heading', { level: 3, name: 'Westmark' }).closest('summary')
    if (!summary) throw new Error('No Westmark box')
    await user.click(summary)
    await user.click(screen.getByRole('button', { name: /Sigge/ }))
    await user.click(screen.getByRole('button', { name: /Volgr/ }))
    await user.type(screen.getByLabelText('Custom character'), 'Hakon')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

/**
 * A campaign saved on the device: Sigge with a bag, alone in a combat in planning. Opens his board.
 */
const startInCombat = () => {
    const template = charMap.get(CharacterName.Sigge)
    if (!template) throw new Error('Sigge is not in the roster')
    const base = characterFromTemplate(template)
    const counts: Record<string, number> = { Fire: 3, Earth: 3, Water: 2, Wind: 2, Dark: 1 }
    const runes = emptyRunes().map((rune) => ({ ...rune, count: counts[rune.type] ?? 0 }))
    const campaign = createCampaign('Westmark', [{ ...base, runes, bag: freshBag(runes) }])
    const [hero] = campaign.characters
    if (!hero) throw new Error('No hero')
    const data = reducer({ campaigns: [] }, { type: 'campaign/create', campaign })
    const state = reducer(data, {
        type: 'combat/start',
        combatId: 'c1',
        campaignId: campaign.id,
        characterId: hero.id
    })
    saveAppData(state)
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={[`/c/${campaign.id}`]}>
            <App />
        </MemoryRouter>
    )
    return user
}

const panel = () => screen.getByRole('region', { name: 'Hexes' })
const noPanel = () => screen.queryByRole('region', { name: 'Hexes' })
const column = (name: 'First column' | 'Second column') =>
    within(panel()).getByRole('group', { name })
const button = (name: string | RegExp) => within(panel()).getByRole('button', { name })
const chip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })
const classPicker = () =>
    within(screen.getByRole('region', { name: 'Experience and feats' })).getByRole('combobox', {
        name: 'Class'
    })
const saved = () => loadAppData().campaigns[0]?.characters[0]?.hexes

describe('Hexes of the Warlock', () => {
    beforeEach(() => {
        localStorage.clear()
        // The feats panel open, as a player who opened it once on this device.
        localStorage.setItem(FEATS_OPEN_KEY, 'true')
    })

    afterEach(() => {
        vi.restoreAllMocks()
        cleanup()
    })

    it('shows the Hexes card for Sigge and for no hero of another class', async () => {
        const user = await start()
        expect(within(panel()).getByText(/Pool: 12 Hexes, 0 revealed/)).toBeInTheDocument()
        expect(within(column('First column')).getByText('No Hex')).toBeInTheDocument()
        expect(within(panel()).getByRole('group', { name: 'Odds of the next cast' })).toBeVisible()
        await user.click(chip('Volgr'))
        expect(noPanel()).toBeNull()
        await user.click(chip('Hakon'))
        expect(noPanel()).toBeNull()
        await user.selectOptions(classPicker(), 'Warlock')
        expect(panel()).toBeInTheDocument()
    })

    it('casts the number of Hexes chosen, picked at random, and shows the odds follow the pool', async () => {
        // The first of the pool each time: tokens 0, 1, 2.
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = await start()
        await user.click(button('One more Hex'))
        await user.click(button('One more Hex'))
        await user.click(button('Cast 3 at random'))
        expect(within(column('First column')).getAllByRole('listitem')).toHaveLength(3)
        expect(within(panel()).getByText(/Pool: 9 Hexes/)).toBeInTheDocument()
        expect(saved()?.first.map((hex) => hex.token)).toEqual([0, 1, 2])
        expect(within(panel()).getByText(/Damage 1: 2 of 9/)).toBeInTheDocument()
        expect(within(panel()).queryByText(/Rune \+1: /)).toBeNull()
    })

    it('uses a Hex once per round, then flips it face up again after End round', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = startInCombat()
        await user.click(button('Cast 1 at random'))
        await user.click(button('Use Rune +1'))
        const first = column('First column')
        expect(within(first).getByText('Used (face down)')).toBeInTheDocument()
        expect(button('Use Rune +1')).toBeDisabled()
        // A rune Hex adds its rune to the next planning draw.
        expect(
            within(panel()).getByText(/the next planning draw takes 4 runes/)
        ).toBeInTheDocument()
        await user.click(button('End round'))
        expect(within(column('First column')).getByText('No Hex')).toBeInTheDocument()
        expect(within(column('Second column')).getByText('Face up')).toBeInTheDocument()
        expect(button('Use Rune +1')).toBeEnabled()
        expect(within(panel()).queryByText(/next planning draw takes/)).toBeNull()
    })

    it('uses a Hex twice with the Battlecry toggle, and turns it off with End round', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = startInCombat()
        await user.click(button('Cast 1 at random'))
        await user.click(within(panel()).getByRole('checkbox', { name: /Battlecry/ }))
        expect(within(column('First column')).getByText('Face up, used 0 of 2')).toBeVisible()
        await user.click(button('Use Rune +1'))
        expect(within(column('First column')).getByText('Used 1 of 2')).toBeVisible()
        expect(button('Use Rune +1')).toBeEnabled()
        await user.click(button('Use Rune +1'))
        expect(within(column('First column')).getByText('Used 2 of 2 (face down)')).toBeVisible()
        expect(button('Use Rune +1')).toBeDisabled()
        expect(
            within(panel()).getByText(/the next planning draw takes 5 runes/)
        ).toBeInTheDocument()
        expect(saved()?.battlecry).toBe(true)
        await user.click(screen.getByRole('button', { name: 'Undo Sigge: Hex use' }))
        expect(button('Use Rune +1')).toBeEnabled()
        await user.click(button('End round'))
        expect(within(panel()).getByRole('checkbox', { name: /Battlecry/ })).not.toBeChecked()
        expect(saved()?.battlecry).toBe(false)
    })

    it('strengthens a Hex of the second column, and consumes one to the pool', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = await start()
        await user.click(button('Cast 1 at random'))
        await user.click(button('End round'))
        await user.click(button('Strengthen Rune +1'))
        expect(within(column('First column')).getByText('Rune +1')).toBeInTheDocument()
        await user.click(button('Consume Rune +1'))
        expect(within(panel()).getByText(/Pool: 12 Hexes, 0 revealed/)).toBeInTheDocument()
        expect(saved()?.first).toEqual([])
    })

    it('forecasts Hexes, then casts a revealed one by choice', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.99)
        const user = await start()
        await user.click(button('Forecast 1'))
        const revealed = within(panel()).getByRole('group', { name: 'Revealed Hexes' })
        expect(within(revealed).getByText('Block 2')).toBeInTheDocument()
        expect(within(panel()).getByText(/Pool: 12 Hexes, 1 revealed/)).toBeInTheDocument()
        await user.click(within(revealed).getByRole('button', { name: 'Cast Block 2' }))
        expect(within(column('First column')).getByText('Block 2')).toBeInTheDocument()
        expect(within(panel()).queryByRole('group', { name: 'Revealed Hexes' })).toBeNull()
    })

    it('makes one undo step of each action, named after it', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = startInCombat()
        await user.click(button('Cast 1 at random'))
        await user.click(button('Use Rune +1'))
        await user.click(screen.getByRole('button', { name: 'Undo Sigge: Hex use' }))
        expect(button('Use Rune +1')).toBeEnabled()
        await user.click(screen.getByRole('button', { name: 'Undo Sigge: Hex cast' }))
        expect(within(column('First column')).getByText('No Hex')).toBeInTheDocument()
    })

    it('puts every Hex back in the pool at the end of the adventure', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = await start()
        await user.click(button('Cast 1 at random'))
        await user.click(screen.getByRole('button', { name: 'End adventure' }))
        expect(screen.getByRole('group', { name: 'End the adventure' }).textContent).toContain(
            'every Hex back in the pool'
        )
        await user.click(screen.getByRole('button', { name: 'Confirm end adventure' }))
        expect(within(panel()).getByText(/Pool: 12 Hexes, 0 revealed/)).toBeInTheDocument()
        expect(saved()?.first).toEqual([])
    })

    it('hides the Hexes of a hero who changes class, and keeps them', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = await start()
        await user.click(button('Cast 1 at random'))
        await user.selectOptions(classPicker(), 'Warrior')
        expect(noPanel()).toBeNull()
        expect(saved()?.first).toHaveLength(1)
        await user.selectOptions(classPicker(), 'Warlock')
        expect(within(column('First column')).getAllByRole('listitem')).toHaveLength(1)
    })

    it('gives the rune and feat Hexes only to planning, with the reason shown', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        // Out of a combat: no Hex works.
        const user = await start()
        await user.click(button('Cast 1 at random'))
        expect(button('Use Rune +1')).toBeDisabled()
        expect(within(panel()).getByText(/Works in planning only/)).toBeInTheDocument()
        cleanup()
        localStorage.clear()
        const inCombat = startInCombat()
        await inCombat.click(button('Cast 1 at random'))
        expect(button('Use Rune +1')).toBeEnabled()
        expect(within(panel()).queryByText(/Works in planning only/)).toBeNull()
        // The player stops drawing: planning is over.
        await inCombat.click(screen.getByRole('button', { name: 'Stop drawing' }))
        expect(button('Use Rune +1')).toBeDisabled()
        expect(within(panel()).getByText(/Works in planning only/)).toBeInTheDocument()
        expect(button('Use Rune +1')).toHaveAccessibleDescription(/Works in planning only/)
    })

    it('gives the damage, block and health Hexes to resolution only', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5)
        const user = startInCombat()
        // Cast every Hex of the pool: the kinds of both steps are on the card.
        for (let i = 0; i < 2; i++) await user.click(button('One more Hex'))
        await user.click(button('Cast 3 at random'))
        const uses = () => within(panel()).getAllByRole('button', { name: /^Use / })
        for (const use of uses()) {
            const name = use.getAttribute('aria-label') ?? ''
            if (/Rune|Feat/.test(name)) expect(use).toBeEnabled()
            else expect(use).toBeDisabled()
        }
        expect(within(panel()).getAllByText(/Works in resolution only/).length).toBeGreaterThan(0)
        await user.click(screen.getByRole('button', { name: 'Stop drawing' }))
        await user.click(screen.getByRole('button', { name: 'Start resolution' }))
        for (const use of uses()) {
            const name = use.getAttribute('aria-label') ?? ''
            if (/Rune|Feat/.test(name)) expect(use).toBeDisabled()
            else expect(use).toBeEnabled()
        }
    })

    it('keeps the focus in place after each action', async () => {
        vi.spyOn(Math, 'random').mockReturnValue(0)
        const user = startInCombat()
        const focused = () => document.activeElement
        await user.click(button('Cast 1 at random'))
        expect(focused()).toBe(button('Cast 1 at random'))
        // Use: the moved Hex (its Use button is now disabled).
        await user.click(button('Use Rune +1'))
        expect(focused()).toHaveAccessibleName(/^Rune \+1, used/)
        await user.click(button('End round'))
        expect(focused()).toBe(button('End round'))
        // Strengthen: the Hex in its new column.
        await user.click(button('Strengthen Rune +1'))
        expect(focused()).toHaveAccessibleName(/^Rune \+1/)
        expect(column('First column').contains(focused())).toBe(true)
        // Consume: the Hex is gone, so the heading.
        await user.click(button('Consume Rune +1'))
        expect(focused()).toHaveTextContent('Hexes')
        // Forecast, then Cast this one.
        await user.click(button('Forecast 1'))
        expect(focused()).toBe(button('Forecast 1'))
        await user.click(
            within(within(panel()).getByRole('group', { name: 'Revealed Hexes' })).getByRole(
                'button'
            )
        )
        expect(column('First column').contains(focused())).toBe(true)
    })
})
