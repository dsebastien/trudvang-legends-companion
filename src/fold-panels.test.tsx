import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import {
    ATTACK_DECK_OPEN_KEY,
    CAMPAIGN_NOTES_OPEN_KEY,
    ENEMY_KINDS_OPEN_KEY,
    HERO_NOTES_OPEN_KEY,
    LUCK_OPEN_KEY,
    ODDS_OPEN_KEY,
    RECENT_DRAWS_OPEN_KEY
} from './components/fold-keys'
import { exportFile, loadAppData } from './store/storage'

const PANELS = [
    { name: 'Campaign notes', key: CAMPAIGN_NOTES_OPEN_KEY, hint: 'Empty', body: 'textbox' },
    { name: 'Enemy kinds', key: ENEMY_KINDS_OPEN_KEY, hint: '0 kinds', body: 'New enemy kind' },
    {
        name: 'Enemy attack deck',
        key: ATTACK_DECK_OPEN_KEY,
        hint: '12 of 12 cards left',
        body: 'Shuffle deck'
    },
    { name: 'Recent draws', key: RECENT_DRAWS_OPEN_KEY, hint: 'No draw yet', body: 'No draw yet.' },
    { name: 'Notes on Lydana', key: HERO_NOTES_OPEN_KEY, hint: 'Empty', body: 'textbox' },
    { name: 'Odds', key: ODDS_OPEN_KEY, hint: null, body: 'Number of runes to draw' },
    { name: 'Luck', key: LUCK_OPEN_KEY, hint: '0 drawn', body: /No draw yet. Luck shows/ }
] as const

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

const reload = (route: string) => {
    cleanup()
    render(
        <MemoryRouter initialEntries={[route]}>
            <App />
        </MemoryRouter>
    )
}

const panel = (name: string) => screen.getByRole('region', { name })
const toggle = (name: string) => within(panel(name)).getByRole('button', { name })
const bodyOf = (name: string, body: string | RegExp) => {
    const region = panel(name)
    return body === 'textbox'
        ? within(region).queryByRole('textbox')
        : (within(region).queryByRole('button', { name: body }) ??
              within(region).queryByRole('group', { name: body }) ??
              within(region).queryByText(body))
}

describe('panels of the play page that start folded', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    for (const { name, key, hint, body } of PANELS) {
        it(`${name}: folded by default, opens and closes, remembered, never exported`, async () => {
            const user = await start()
            expect(toggle(name)).toHaveAttribute('aria-expanded', 'false')
            expect(toggle(name)).toHaveTextContent('Show ▾')
            expect(bodyOf(name, body)).toBeNull()
            if (hint) expect(within(panel(name)).getByText(hint)).toBeInTheDocument()

            await user.click(toggle(name))
            expect(toggle(name)).toHaveFocus()
            expect(toggle(name)).toHaveAttribute('aria-expanded', 'true')
            expect(toggle(name)).toHaveTextContent('Hide ▴')
            expect(bodyOf(name, body)).not.toBeNull()
            expect(localStorage.getItem(key)).toBe('true')

            // The state belongs to the device: not to the campaign, its export or a share link.
            const campaign = loadAppData().campaigns[0]
            expect(campaign).toBeDefined()
            if (!campaign) return
            expect(JSON.stringify(exportFile([campaign]))).not.toContain(key)
            expect(JSON.stringify(loadAppData())).not.toContain('-open')

            reload(`/c/${campaign.id}`)
            expect(toggle(name)).toHaveAttribute('aria-expanded', 'true')
            expect(bodyOf(name, body)).not.toBeNull()

            await user.click(toggle(name))
            expect(toggle(name)).toHaveAttribute('aria-expanded', 'false')
            expect(bodyOf(name, body)).toBeNull()
            expect(localStorage.getItem(key)).toBe('false')
        })
    }

    it('keeps the focus on the toggle of Experience and feats after a click', async () => {
        const user = await start()
        const feats = () => toggle('Experience and feats')
        await user.click(feats())
        expect(feats()).toHaveFocus()
        expect(feats()).toHaveAttribute('aria-expanded', 'true')
        await user.click(feats())
        expect(feats()).toHaveFocus()
    })

    it('says whether the notes have text while folded', async () => {
        const user = await start()
        await user.click(toggle('Campaign notes'))
        await user.type(within(panel('Campaign notes')).getByRole('textbox'), 'Go north')
        await user.click(toggle('Campaign notes'))
        expect(within(panel('Campaign notes')).getByText('Has notes')).toBeInTheDocument()
    })

    it('keeps the Luck panels of the Journal open, with no toggle', async () => {
        await start()
        const id = loadAppData().campaigns[0]?.id ?? ''
        reload(`/c/${id}/journal`)
        const luck = screen.getByRole('region', { name: 'Party luck' })
        expect(within(luck).queryByRole('button', { name: 'Party luck' })).toBeNull()
        expect(within(luck).getByText(/No draw yet. Luck shows/)).toBeInTheDocument()
    })
})
