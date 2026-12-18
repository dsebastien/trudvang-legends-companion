import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { characterFromTemplate, createCampaign } from './domain/campaign'
import { CharacterName, RuneType } from './enums'
import { charMap } from './k'
import { reducer, type Action } from './store/reducer'
import { freshBag } from './domain/bag'
import { allRunes } from './domain/bag-contents'
import { loadAppData, STORAGE_KEY } from './store/storage'
import type { AppData, FeatCardId, StatusToken } from './types'
import { stepperNumber, typeNumber } from './test/steppers'

const { Dark, Earth, Fire, Water, Wild, Wind } = RuneType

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

/**
 * Snorri against a Draugr (defense 2) after Start resolution, with Frenzy Strike active (Wind and
 * Fire on its 2 slots). No status token.
 */
const seedSnorri = (): string => {
    const template = charMap.get(CharacterName.Snorri)
    if (!template) throw new Error('No Snorri')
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
    act({ type: 'combat/pick-feat', ...ids, card: 'hero-3' })
    act({ type: 'combat/draw', ...ids, runes: [Wind, Fire, Dark] })
    for (const slot of [0, 1])
        act({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card: 'hero-3', slot }
        })
    act({ type: 'combat/stop', ...ids })
    act({ type: 'combat/resolve', campaignId, combatId: 'region' })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return campaignId
}

/**
 * Mell against a Draugr (defense 2) after Start resolution, with Gust Strike active: the runes
 * given on its 2 slots. No status token.
 */
const seedMell = (runes: [RuneType, RuneType]): string => {
    const template = charMap.get(CharacterName.Mell)
    if (!template) throw new Error('No Mell')
    const created = createCampaign('Winter', [characterFromTemplate(template)])
    // Mell has no Wild rune in her bag: add 2, as a gained rune would.
    const campaign = {
        ...created,
        characters: created.characters.map((character) => {
            const gained = [{ type: Wild, count: 2 }]
            return { ...character, gained, bag: freshBag(allRunes(character.runes, gained)) }
        })
    }
    const campaignId = campaign.id
    const characterId = campaign.characters[0]?.id ?? ''
    const ids = { campaignId, characterId }
    let data: AppData = { campaigns: [campaign] }
    const act = (action: Action) => {
        const next = reducer(data, action)
        if (next === data) throw new Error(`${action.type} changed nothing`)
        data = next
    }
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
    act({ type: 'combat/pick-feat', ...ids, card: 'hero-3' })
    act({ type: 'combat/draw', ...ids, runes: [...runes, Dark] })
    for (const slot of [0, 1])
        act({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card: 'hero-3', slot }
        })
    act({ type: 'combat/stop', ...ids })
    act({ type: 'combat/resolve', campaignId, combatId: 'region' })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return campaignId
}

/**
 * Agnarbork against a Draugr (defense 2) after Start resolution, with Weakness Strike active and
 * the status tokens given on his track. The Miss track holds 1 rune: no negative token triggers.
 */
const seedAgnarbork = (tokens: StatusToken[]): string => {
    const template = charMap.get(CharacterName.Agnarbork)
    if (!template) throw new Error('No Agnarbork')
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
    for (const token of tokens) act({ type: 'character/status-add', ...ids, token })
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
    act({ type: 'combat/pick-feat', ...ids, card: 'hero-1' })
    act({ type: 'combat/draw', ...ids, runes: [Earth, Fire, Dark] })
    for (const slot of [0, 1])
        act({
            type: 'combat/place',
            ...ids,
            source: { from: 'toPlace', index: 0 },
            to: { card: 'hero-1', slot }
        })
    act({ type: 'combat/stop', ...ids })
    act({ type: 'combat/resolve', campaignId, combatId: 'region' })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return campaignId
}

/**
 * Volgr (active), Maelling and Lydana in one combat against a Draugr (defense 2), after Start
 * resolution. Volgr has Sacrifice and Crush active, Maelling has Quick Shot active; only Volgr's
 * attack token triggers (Deal +1 attack). Lydana stopped with no card. The heroes named in
 * `health` have that health left: 0 is defeated.
 */
const seedParty = (health: Partial<Record<CharacterName, number>> = {}): string => {
    const heroes = [CharacterName.Volgr, CharacterName.Maelling, CharacterName.Lydana].map(
        (name) => {
            const template = charMap.get(name)
            if (!template) throw new Error(`No ${name}`)
            return characterFromTemplate(template)
        }
    )
    const campaign = createCampaign('Winter', heroes)
    const campaignId = campaign.id
    const [volgr, maelling, lydana] = campaign.characters.map((hero) => hero.id)
    if (!volgr || !maelling || !lydana) throw new Error('No heroes')
    let data: AppData = { campaigns: [campaign] }
    const act = (action: Action) => {
        const next = reducer(data, action)
        if (next === data) throw new Error(`${action.type} changed nothing`)
        data = next
    }
    const place = (characterId: string, card: FeatCardId, slot: number) => {
        act({
            type: 'combat/place',
            campaignId,
            characterId,
            source: { from: 'toPlace', index: 0 },
            to: { card, slot }
        })
    }
    act({
        type: 'character/status-add',
        campaignId,
        characterId: volgr,
        token: { aspect: 'attack', side: 'positive' }
    })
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
        campaignId,
        characterId: volgr,
        others: [maelling, lydana],
        combatId: 'region',
        featModes: { [volgr]: 'pick', [maelling]: 'pick', [lydana]: 'pick' },
        enemies: [{ kindId, count: 1 }]
    })
    for (const card of ['hero-1', 'class-0'] as const)
        act({ type: 'combat/pick-feat', campaignId, characterId: volgr, card })
    act({ type: 'combat/draw', campaignId, characterId: volgr, runes: [Water, Earth, Fire] })
    place(volgr, 'hero-1', 0)
    place(volgr, 'hero-1', 1)
    place(volgr, 'class-0', 0)
    act({ type: 'combat/draw', campaignId, characterId: volgr, runes: [Fire, Dark, Dark] })
    place(volgr, 'class-0', 1)
    act({ type: 'combat/stop', campaignId, characterId: volgr })
    act({ type: 'combat/pick-feat', campaignId, characterId: maelling, card: 'class-0' })
    act({ type: 'combat/draw', campaignId, characterId: maelling, runes: [Earth, Fire, Dark] })
    place(maelling, 'class-0', 0)
    place(maelling, 'class-0', 1)
    act({ type: 'combat/stop', campaignId, characterId: maelling })
    act({ type: 'combat/stop', campaignId, characterId: lydana })
    act({ type: 'combat/resolve', campaignId, combatId: 'region' })
    data = {
        campaigns: data.campaigns.map((item) => ({
            ...item,
            characters: item.characters.map((hero) =>
                hero.template !== null && health[hero.template] !== undefined
                    ? { ...hero, health: health[hero.template] ?? null }
                    : hero
            )
        }))
    }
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
        await user.click(draugr().getByRole('button', { name: 'Attack it: Draugr' }))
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
        await user.click(draugr().getByRole('button', { name: 'Attack it: Draugr' }))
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

    it('shows the cost of each extra use of Frenzy Strike, and fills 1 use', async () => {
        const user = userEvent.setup()
        render(
            <MemoryRouter initialEntries={[`/c/${seedSnorri()}`]}>
                <App />
            </MemoryRouter>
        )
        await user.click(draugr().getByRole('button', { name: 'Attack it: Draugr' }))
        const cards = within(draugr().getByRole('group', { name: 'From an active Attack card' }))
        const [frenzy] = cards.getAllByRole('button')
        expect(frenzy).toHaveTextContent('Frenzy Strike 1 damage Each extra use: 1 Chronicle point')
        expect(frenzy).toHaveAccessibleName(
            'Frenzy Strike 1 damage, each extra use: 1 Chronicle point'
        )
        if (!frenzy) throw new Error('No Frenzy Strike')
        // 1 use: 1 damage, no status. Each extra use is one more attack; the app charges nothing.
        await user.click(frenzy)
        expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent('1')
        expect(
            draugr().getByText(
                "Each extra use is one more attack with the card's damage and the attack statuses: pay 1 Chronicle point for it at the table."
            )
        ).toBeInTheDocument()
        expect(draugr().queryByText(/hits: attack once per hit/)).toBeNull()
    })

    it.each([
        [[Wind, Wind] as [RuneType, RuneType], '+2 for 2 Wind runes', '4'],
        [[Wind, Fire] as [RuneType, RuneType], '+1 for 1 Wind rune', '3'],
        [[Fire, Fire] as [RuneType, RuneType], '+0, no Wind or Wild rune', '2'],
        [[Wind, Wild] as [RuneType, RuneType], '+2 for 1 Wind and 1 Wild rune', '4'],
        [[Wild, Wild] as [RuneType, RuneType], '+2 for 2 Wild runes', '4'],
        [[Wild, Fire] as [RuneType, RuneType], '+1 for 1 Wild rune', '3']
    ])(
        'adds the bonus of Gust Strike for the Wind and Wild runes on its slots (%j)',
        async (runes, bonus, total) => {
            const user = userEvent.setup()
            render(
                <MemoryRouter initialEntries={[`/c/${seedMell(runes)}`]}>
                    <App />
                </MemoryRouter>
            )
            await user.click(draugr().getByRole('button', { name: 'Attack it: Draugr' }))
            const cards = within(
                draugr().getByRole('group', { name: 'From an active Attack card' })
            )
            const [gust] = cards.getAllByRole('button')
            if (!gust) throw new Error('No Gust Strike')
            expect(gust).toHaveAccessibleName(`Gust Strike 2 damage ${bonus}`)
            await user.click(gust)
            expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent(total)
        }
    )

    it.each([
        [1, '+0, 1 negative status token, needs 2', '3'],
        [2, '+2 for 2 negative status tokens', '5']
    ])(
        'adds the bonus of Weakness Strike only from 2 negative status tokens (%i on the track)',
        async (count, bonus, total) => {
            const user = userEvent.setup()
            const tokens: StatusToken[] = [
                { aspect: 'health', side: 'negative' },
                { aspect: 'defense', side: 'negative' }
            ].slice(0, count) as StatusToken[]
            // A positive token never counts.
            tokens.push({ aspect: 'chronicle', side: 'positive' })
            render(
                <MemoryRouter initialEntries={[`/c/${seedAgnarbork(tokens)}`]}>
                    <App />
                </MemoryRouter>
            )
            await user.click(draugr().getByRole('button', { name: 'Attack it: Draugr' }))
            const cards = within(
                draugr().getByRole('group', { name: 'From an active Attack card' })
            )
            const [weakness] = cards.getAllByRole('button')
            if (!weakness) throw new Error('No Weakness Strike')
            expect(weakness).toHaveAccessibleName(`Weakness Strike 3 damage ${bonus}`)
            await user.click(weakness)
            expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent(total)
        }
    )

    describe('the attacker', () => {
        const open = async (campaignId: string) => {
            const user = userEvent.setup()
            render(
                <MemoryRouter initialEntries={[`/c/${campaignId}`]}>
                    <App />
                </MemoryRouter>
            )
            await user.click(draugr().getByRole('button', { name: 'Attack it: Draugr' }))
            return user
        }
        const attackers = () => draugr().queryByRole('radiogroup', { name: 'Attacker' })
        const chips = () =>
            within(draugr().getByRole('radiogroup', { name: 'Attacker' }))
                .getAllByRole('radio')
                .map((radio) => radio.closest('label')?.textContent)
        const cardNames = () =>
            within(draugr().getByRole('group', { name: 'From an active Attack card' }))
                .getAllByRole('button')
                .map((button) => button.textContent)

        it('is the active hero by default, with the prefills of that hero', async () => {
            await open(seedParty())
            expect(chips()).toEqual(['Volgr', 'Maelling', 'Lydana'])
            expect(draugr().getByRole('radio', { name: 'Volgr' })).toBeChecked()
            expect(cardNames()).toEqual([
                'Sacrifice 2 damage per health lost, up to 3',
                'Crush 4 damage'
            ])
            expect(draugr().getByText(/Attack statuses \+1/)).toBeInTheDocument()
            expect(draugr().getByText(/Set the attack total of Volgr/)).toBeInTheDocument()
        })

        it('changes the prefills with the attacker, and the attack is theirs', async () => {
            const user = await open(seedParty())
            await user.click(
                within(
                    draugr().getByRole('group', { name: 'From an active Attack card' })
                ).getByRole('button', { name: /^Crush/ })
            )
            expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent('5')
            await user.click(draugr().getByRole('radio', { name: 'Maelling' }))
            expect(draugr().getByRole('radio', { name: 'Maelling' })).toBeChecked()
            // Maelling's own card, with no attack status: Volgr's +1 is his alone.
            expect(cardNames()).toEqual(['Quick Shot 3 damage'])
            expect(draugr().queryByText(/Attack statuses/)).toBeNull()
            // The total that Crush filled goes with Crush.
            expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent('0')
            // Lydana has no active Attack card: no card to tap.
            await user.click(draugr().getByRole('radio', { name: 'Lydana' }))
            expect(draugr().queryByRole('group', { name: 'From an active Attack card' })).toBeNull()
            await user.click(draugr().getByRole('radio', { name: 'Maelling' }))
            await user.click(draugr().getByRole('button', { name: /^Quick Shot/ }))
            await user.click(draugr().getByRole('button', { name: 'Deal 1 damage' }))
            expect(draugr().getByText('Health 4/5')).toBeInTheDocument()
            const saved = loadAppData().campaigns[0]
            const maelling = saved?.characters.find((hero) => hero.name === 'Maelling')
            expect(saved?.undo.at(-1)).toMatchObject({
                kind: 'enemy-damage',
                characterId: maelling?.id
            })
            // The form opens again on the last attacker: one attack per hit of a card.
            await user.click(draugr().getByRole('button', { name: 'Attack it: Draugr' }))
            expect(draugr().getByRole('radio', { name: 'Maelling' })).toBeChecked()
            expect(cardNames()).toEqual(['Quick Shot 3 damage'])
        })

        it('keeps a typed total through a change of attacker', async () => {
            const user = await open(seedParty())
            await typeNumber(user, draugr(), 'Attack total', 7)
            await user.click(draugr().getByRole('radio', { name: 'Maelling' }))
            // A total typed by hand is the players' own: no card of Volgr filled it.
            expect(stepperNumber(draugr(), 'Attack total')).toHaveTextContent('7')
            expect(draugr().getByRole('button', { name: 'Deal 5 damage' })).toBeEnabled()
        })

        it('goes back to the active hero when the last attacker is defeated', async () => {
            // Maelling has 1 health left: the enemy attack of the Draugr defeats her.
            const user = await open(seedParty({ [CharacterName.Maelling]: 1 }))
            await user.click(draugr().getByRole('radio', { name: 'Maelling' }))
            await typeNumber(user, draugr(), 'Attack total', 3)
            await user.click(draugr().getByRole('button', { name: 'Deal 1 damage' }))
            await user.click(draugr().getByRole('button', { name: 'It attacks: Draugr' }))
            const strike = within(draugr().getByRole('form', { name: 'Draugr attacks' }))
            await user.click(strike.getByRole('radio', { name: 'Maelling' }))
            await user.click(strike.getByRole('button', { name: '+2' }))
            await user.click(strike.getByRole('button', { name: 'Resolve the attack' }))
            expect(
                loadAppData().campaigns[0]?.characters.find((hero) => hero.name === 'Maelling')
                    ?.health
            ).toBe(0)
            await user.click(draugr().getByRole('button', { name: 'Attack it: Draugr' }))
            expect(chips()).toEqual(['Volgr', 'Lydana'])
            expect(draugr().getByRole('radio', { name: 'Volgr' })).toBeChecked()
        })

        it('leaves out a defeated hero', async () => {
            await open(seedParty({ [CharacterName.Lydana]: 0 }))
            expect(chips()).toEqual(['Volgr', 'Maelling'])
        })

        it('shows no choice with a single possible attacker', async () => {
            await open(seedParty({ [CharacterName.Maelling]: 0, [CharacterName.Lydana]: 0 }))
            expect(attackers()).toBeNull()
            expect(cardNames()).toEqual([
                'Sacrifice 2 damage per health lost, up to 3',
                'Crush 4 damage'
            ])
        })

        it('lets another hero attack when the active hero is defeated', async () => {
            await open(seedParty({ [CharacterName.Volgr]: 0, [CharacterName.Lydana]: 0 }))
            expect(attackers()).toBeNull()
            expect(cardNames()).toEqual(['Quick Shot 3 damage'])
            expect(draugr().getByText(/Set the attack total of Maelling/)).toBeInTheDocument()
        })
    })
})
