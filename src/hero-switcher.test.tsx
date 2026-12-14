import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { characterFromTemplate, createCampaign } from './domain/campaign'
import { changeXp } from './domain/progress'
import { CharacterName, RuneType } from './enums'
import { charMap } from './k'
import { reducer, type Action } from './store/reducer'
import { STORAGE_KEY } from './store/storage'
import type { AppData } from './types'

const { Dark, Earth, Fire, Water, Wind } = RuneType
const { Kattly, Lydana, Maelling, Volgr } = CharacterName

/**
 * Lydana (active), Volgr, Maelling and Kattly in one combat: Lydana with 2 runes on the Miss
 * track, Volgr stopped with 3 and a level up, Maelling at 6 of 10 health with 1, Kattly exhausted.
 */
const seed = (): string => {
    const heroes = [Lydana, Volgr, Maelling, Kattly].map((name) => {
        const template = charMap.get(name)
        if (!template) throw new Error(`No ${name}`)
        return characterFromTemplate(template)
    })
    const campaign = createCampaign('Winter', heroes)
    const campaignId = campaign.id
    const idOf = (index: number) => campaign.characters[index]?.id ?? ''
    const [lydana, volgr, maelling, kattly] = [0, 1, 2, 3].map((index) => ({
        campaignId,
        characterId: idOf(index)
    }))
    if (!lydana || !volgr || !maelling || !kattly) throw new Error('Missing heroes')
    let data: AppData = { campaigns: [campaign] }
    const act = (action: Action) => {
        const next = reducer(data, action)
        if (next === data) throw new Error(`${action.type} changed nothing`)
        data = next
    }
    const volgrProgress = data.campaigns[0]?.characters[1]?.progress
    if (!volgrProgress) throw new Error('No Volgr progress')
    act({
        type: 'character/progress',
        ...volgr,
        progress: changeXp(volgrProgress, 3),
        undoKind: 'xp'
    })
    for (let tap = 0; tap < 4; tap++) act({ type: 'character/health', ...maelling, delta: -1 })
    act({
        type: 'combat/start',
        ...lydana,
        combatId: 'region',
        others: [volgr.characterId, maelling.characterId, kattly.characterId]
    })
    act({ type: 'combat/draw', ...lydana, runes: [Dark, Dark, Earth] })
    act({ type: 'combat/draw', ...volgr, runes: [Dark, Dark, Dark] })
    act({ type: 'combat/stop', ...volgr })
    act({ type: 'combat/draw', ...maelling, runes: [Earth, Wind, Dark] })
    act({ type: 'combat/draw', ...kattly, runes: [Fire, Water, Dark] })
    act({ type: 'combat/exhaust', ...kattly })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return campaignId
}

const open = (campaignId: string) => {
    const user = userEvent.setup()
    render(
        <MemoryRouter initialEntries={[`/c/${campaignId}`]}>
            <App />
        </MemoryRouter>
    )
    return user
}

const switcher = () => within(screen.getByRole('navigation', { name: 'Characters' }))
const tab = (name: string) => switcher().getByRole('button', { name: new RegExp(`^${name},`) })
const activeHero = () => screen.getByRole('heading', { level: 1 }).textContent
const planning = () => screen.getByRole('region', { name: 'Combat planning' })

describe('the hero switcher', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('shows the class icon, the name, the health and one short state mark on each tab', () => {
        open(seed())
        expect(tab('Lydana')).toHaveAccessibleName('Lydana, health 8 of 8, combat 1, Miss 2 of 5')
        expect(tab('Volgr')).toHaveAccessibleName(
            'Volgr, health 11 of 11, combat 1, stopped, Miss 3 of 5, level up available'
        )
        expect(tab('Maelling')).toHaveAccessibleName(
            'Maelling, health 6 of 10, combat 1, Miss 1 of 5'
        )
        expect(tab('Kattly')).toHaveAccessibleName(
            /^Kattly, health (\d+) of \1, combat 1, Miss 0 of 5, exhausted$/
        )

        const maelling = within(tab('Maelling'))
        expect(maelling.getByRole('img', { name: /class/ })).toBeInTheDocument()
        expect(maelling.getByText('Maelling')).toBeInTheDocument()
        expect(maelling.getByText('6/10')).toBeInTheDocument()
        expect(maelling.getByText('⚔ Miss 1/5')).toBeInTheDocument()
        expect(within(tab('Volgr')).getByText('★')).toBeInTheDocument()
        // A hero who stopped: a check mark in place of the swords.
        expect(within(tab('Volgr')).getByText('✓ Miss 3/5')).toBeInTheDocument()
        // The board shows the bag, the level, the Chronicle points and the runes drawn.
        expect(tab('Maelling')).not.toHaveTextContent(/bag|drawn|Lv|Chronicle/)
        expect(tab('Lydana')).toHaveAttribute('title', 'Shortcut: 1')
        expect(tab('Kattly')).toHaveAttribute('title', 'Shortcut: 4')
        expect(tab('Kattly')).toHaveClass('is-exhausted')
    })

    it('switches hero with the keys 1 to 9 and the arrows', async () => {
        const user = open(seed())
        expect(activeHero()).toBe('Lydana')
        await user.keyboard('3')
        expect(activeHero()).toBe('Maelling')
        expect(tab('Maelling')).toHaveAttribute('aria-pressed', 'true')
        await user.keyboard('{ArrowRight}')
        expect(activeHero()).toBe('Kattly')
        await user.keyboard('{ArrowRight}')
        expect(activeHero()).toBe('Lydana')
        await user.keyboard('{ArrowLeft}')
        expect(activeHero()).toBe('Kattly')
    })

    it('selects a hero from the "In this combat" line of the combat panel', async () => {
        const user = open(seed())
        const line = () => within(within(planning()).getByRole('group', { name: 'In this combat' }))
        expect(line().getByRole('button', { name: 'Lydana' })).toHaveAttribute(
            'aria-current',
            'true'
        )
        expect(
            line()
                .getAllByRole('button')
                .map((button) => button.textContent)
        ).toEqual(['Lydana', 'Volgr', 'Maelling', 'Kattly'])
        await user.click(line().getByRole('button', { name: 'Maelling' }))
        expect(activeHero()).toBe('Maelling')
        // The board of the hero is new: the focus goes to the tab of the hero, not to the page.
        expect(document.activeElement).toBe(tab('Maelling'))
        expect(line().getByRole('button', { name: 'Maelling' })).toHaveAttribute(
            'aria-current',
            'true'
        )
        expect(line().getByRole('button', { name: 'Lydana' })).not.toHaveAttribute('aria-current')
    })
})
