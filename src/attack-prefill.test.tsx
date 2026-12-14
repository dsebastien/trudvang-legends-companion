import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { characterFromTemplate, createCampaign } from './domain/campaign'
import { CharacterName, RuneType } from './enums'
import { charMap } from './k'
import { reducer, type Action } from './store/reducer'
import { STORAGE_KEY } from './store/storage'
import type { AppData, FeatCardId } from './types'
import { stepperNumber, typeNumber } from './test/steppers'

const { Dark, Earth, Fire, Water } = RuneType

/**
 * Volgr in a combat against a Draugr (health 5, defense 2), after Start resolution. He picked
 * Sacrifice, Crush and Shield Bash; Sacrifice and Crush are active, Shield Bash is not. His
 * attack token triggers: Deal +1 attack.
 */
const seed = (): string => {
    const template = charMap.get(CharacterName.Volgr)
    if (!template) throw new Error('No Volgr')
    const campaign = createCampaign('Winter', [characterFromTemplate(template)])
    const campaignId = campaign.id
    const characterId = campaign.characters[0]?.id ?? ''
    const ids = { campaignId, characterId }
    let data: AppData = { campaigns: [campaign] }
    const act = (action: Action) => {
        const next = reducer(data, action)
        if (next === data) throw new Error(`${action.type} changed nothing`)
        data = next
    }
    const place = (card: FeatCardId, slot: number) => {
        act({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card, slot }
        })
    }
    act({ type: 'character/status-add', ...ids, token: { aspect: 'attack', side: 'positive' } })
    const kind = { ability1: '', ability2: '', boss: false, elite: false }
    act({
        type: 'enemy-kind/add',
        campaignId,
        kind: { name: 'Draugr', health: 5, attack: 3, defense: 2, ...kind }
    })
    const kindId = data.campaigns[0]?.enemyKinds[0]?.id ?? ''
    act({
        type: 'combat/start',
        ...ids,
        combatId: 'region',
        featModes: { [characterId]: 'pick' },
        enemies: [{ kindId, count: 1 }]
    })
    for (const card of ['hero-1', 'class-0', 'hero-0'] as const)
        act({ type: 'combat/pick-feat', ...ids, card })
    act({ type: 'combat/draw', ...ids, runes: [Water, Earth, Fire] })
    place('hero-1', 0)
    place('hero-1', 1)
    place('class-0', 0)
    act({ type: 'combat/draw', ...ids, runes: [Fire, Dark, Dark] })
    place('class-0', 1)
    act({ type: 'combat/stop', ...ids })
    act({ type: 'combat/resolve', campaignId, combatId: 'region' })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return campaignId
}

/**
 * Maelling against a Draugr (defense 2) after Start resolution: Quick Shot and her Ultimate
 * Multi-Shot active, and Deal +1 attack triggered.
 */
const seedMaelling = (): string => {
    const template = charMap.get(CharacterName.Maelling)
    if (!template) throw new Error('No Maelling')
    const maelling = characterFromTemplate(template)
    const campaign = createCampaign('Winter', [
        { ...maelling, progress: { ...maelling.progress, ultimate: 'Ultimate Multi-Shot' } }
    ])
    const campaignId = campaign.id
    const characterId = campaign.characters[0]?.id ?? ''
    const ids = { campaignId, characterId }
    let data: AppData = { campaigns: [campaign] }
    const act = (action: Action) => {
        const next = reducer(data, action)
        if (next === data) throw new Error(`${action.type} changed nothing`)
        data = next
    }
    const place = (card: FeatCardId, slot: number) => {
        act({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card, slot }
        })
    }
    act({ type: 'character/status-add', ...ids, token: { aspect: 'attack', side: 'positive' } })
    act({
        type: 'enemy-kind/add',
        campaignId,
        kind: {
            name: 'Draugr',
            health: 5,
            attack: 3,
            defense: 2,
            ability1: '',
            ability2: '',
            boss: false,
            elite: false
        }
    })
    const kindId = data.campaigns[0]?.enemyKinds[0]?.id ?? ''
    act({
        type: 'combat/start',
        ...ids,
        combatId: 'region',
        featModes: { [characterId]: 'pick' },
        enemies: [{ kindId, count: 1 }]
    })
    for (const card of ['class-0', 'ultimate'] as const)
        act({ type: 'combat/pick-feat', ...ids, card })
    act({ type: 'combat/draw', ...ids, runes: [Earth, Earth, Earth] })
    place('ultimate', 0)
    place('ultimate', 1)
    place('ultimate', 2)
    act({ type: 'combat/draw', ...ids, runes: [Earth, Fire, Dark] })
    place('class-0', 0)
    place('class-0', 1)
    act({ type: 'combat/stop', ...ids })
    act({ type: 'combat/resolve', campaignId, combatId: 'region' })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return campaignId
}

const draugr = () =>
    within(
        within(screen.getByRole('region', { name: 'Enemies' })).getByRole('listitem', {
            name: 'Draugr'
        })
    )

describe('attack prefill', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('fills the attack total from an active Attack card, and the total stays editable', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={[`/c/${seed()}`]}>
                <App />
            </MemoryRouter>
        )
        await user.click(draugr().getByRole('button', { name: 'Attack Draugr' }))
        const cards = within(draugr().getByRole('group', { name: 'From an active Attack card' }))
        // The 2 active Attack cards; Shield Bash has empty slots.
        expect(cards.getAllByRole('button').map((button) => button.textContent)).toEqual([
            'Sacrifice 2 damage per health lost, up to 3',
            'Crush 4 damage'
        ])
        expect(cards.getByText(/Attack statuses \+1/)).toBeInTheDocument()

        // Crush: 4 damage, +1 from the attack statuses: total 5, minus defense 2.
        await user.click(cards.getByRole('button', { name: /^Crush/ }))
        expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent('5')
        expect(draugr().getByRole('button', { name: 'Deal 3 damage' })).toBeEnabled()

        // Sacrifice fills its base number, 2 + 1: the players adjust it.
        await user.click(cards.getByRole('button', { name: /^Sacrifice/ }))
        expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent('3')
        expect(draugr().getByText(/change the total to fit/)).toBeInTheDocument()
        expect(cards.getByRole('button', { name: /^Sacrifice/ })).toHaveAttribute(
            'aria-pressed',
            'true'
        )
        // A total set by hand is the players' own: the card is no longer chosen.
        await typeNumber(user, draugr(), 'Attack total', 6)
        expect(cards.getByRole('button', { name: /^Sacrifice/ })).toHaveAttribute(
            'aria-pressed',
            'false'
        )
        expect(draugr().queryByText(/change the total to fit/)).toBeNull()
        await user.click(draugr().getByRole('button', { name: 'Deal 4 damage' }))
        expect(draugr().getByText('Health 1/5')).toBeInTheDocument()
    })

    it('shows the cost of an Ultimate option, and fills one hit of a card that hits 3 times', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={[`/c/${seedMaelling()}`]}>
                <App />
            </MemoryRouter>
        )
        await user.click(draugr().getByRole('button', { name: 'Attack Draugr' }))
        const cards = within(draugr().getByRole('group', { name: 'From an active Attack card' }))
        expect(cards.getAllByRole('button').map((button) => button.textContent)).toEqual([
            'Quick Shot 3 damage',
            'Ultimate Multi-Shot 2 Chronicle points or 3 Earth runes: 2 damage, 3 times'
        ])
        // One hit: 2 damage, +1 from the attack statuses, minus defense 2: 1 damage per hit.
        await user.click(cards.getByRole('button', { name: /^Ultimate Multi-Shot/ }))
        expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent('3')
        expect(draugr().getByText(/3 hits: attack once per hit/)).toBeInTheDocument()
        expect(draugr().queryByText(/change the total to fit/)).toBeNull()
        await user.click(draugr().getByRole('button', { name: 'Deal 1 damage' }))
        expect(draugr().getByText('Health 4/5')).toBeInTheDocument()
    })
})
