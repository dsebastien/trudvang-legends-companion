import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { FEATS_OPEN_KEY } from './components/progress-panel'
import { loadAppData, STORAGE_KEY } from './store/storage'
import { featsPanel, featsToggle, openFeats } from './test/folds'

/** Clicks the roster card of a hero, after opening the box of the hero when it is closed. */
const pickHero = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    const card = screen.getByRole('button', { name: new RegExp(name) })
    const box = card.closest('details')
    const summary = box?.querySelector('summary')
    if (box && !box.open && summary) await user.click(summary)
    await user.click(card)
}

const start = async (
    hero:
        | 'Maelling'
        | 'Volgr'
        | 'Ivor'
        | 'Snorri'
        | 'Ketil'
        | 'Iona'
        | 'Dora'
        | 'Tolgjar'
        | 'Mell'
        | 'Mordhan'
        | 'Agnarbork'
        | 'Hjalmar'
        | 'Waldkarl'
        | 'Yrvvi'
        | 'Valvoja'
        | 'Alteric'
        | 'Dorvid'
        | 'Jharuk'
        | 'Yollannii'
        | 'Vorkal'
        | 'Ymir'
        | 'Didre'
        | 'Lagertha'
        | 'Njord'
        | 'Omenspeaker'
        | 'Luriele'
        | 'Einar'
        | 'Hjordis'
        | 'Nanna'
        | 'Ulf'
        | 'Johrus'
        | 'Sigge'
        | 'Morkka'
        | { custom: string } = 'Maelling',
    { open = true, also = [] }: { open?: boolean; also?: string[] } = {}
) => {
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
    for (const name of also) await pickHero(user, name)
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    if (open) await openFeats(user)
    return user
}

const featRows = () => {
    const panel = screen.getByRole('region', { name: 'Experience and feats' })
    return within(within(panel).getByRole('list', { name: 'Feats' })).getAllByRole('listitem')
}

const rowOf = (name: string) => {
    const row = featRows().find((item) => within(item).queryByText(name) !== null)
    if (!row) throw new Error(`No feat row for ${name}`)
    return row
}

const slotsOf = (row: HTMLElement) =>
    within(row)
        .queryAllByRole('img')
        .map((slot) => slot.getAttribute('aria-label'))

describe('experience and feats', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('is folded by default to one line, and keeps its open state on the device only', async () => {
        const user = await start('Maelling', { open: false })
        expect(featsToggle()).toHaveAttribute('aria-expanded', 'false')
        expect(within(featsPanel()).getByText('8 feats · 0 XP')).toBeInTheDocument()
        expect(within(featsPanel()).queryByRole('list', { name: 'Feats' })).toBeNull()
        expect(within(featsPanel()).queryByRole('button', { name: 'Level up' })).toBeNull()

        // Opening the panel writes nothing to the campaigns: the state has a key of its own.
        const saved = localStorage.getItem(STORAGE_KEY)
        await user.click(featsToggle())
        expect(featsToggle()).toHaveAttribute('aria-expanded', 'true')
        expect(within(featsPanel()).getByRole('list', { name: 'Feats' })).toBeInTheDocument()
        expect(within(featsPanel()).queryByText('8 feats · 0 XP')).toBeNull()
        expect(localStorage.getItem(STORAGE_KEY)).toBe(saved)
        expect(localStorage.getItem(FEATS_OPEN_KEY)).toBe('true')
        expect(JSON.stringify(loadAppData())).not.toContain('open')

        // The device remembers it through a reload.
        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${loadAppData().campaigns[0]?.id ?? ''}`]}>
                <App />
            </MemoryRouter>
        )
        expect(featsToggle()).toHaveAttribute('aria-expanded', 'true')
        await user.click(featsToggle())
        expect(featsToggle()).toHaveAttribute('aria-expanded', 'false')
        expect(localStorage.getItem(FEATS_OPEN_KEY)).toBe('false')
    })

    it('shows Level up on the folded line once 3 XP are ready', async () => {
        const user = await start('Maelling', { open: false })
        await user.keyboard('x')
        await user.keyboard('x')
        expect(within(featsPanel()).getByText('8 feats · 2 XP')).toBeInTheDocument()
        expect(within(featsPanel()).queryByRole('button', { name: 'Level up' })).toBeNull()
        await user.keyboard('x')
        // The line is a polite live region: X up to 3 XP is heard while the panel is folded.
        expect(within(featsPanel()).getByText('8 feats · 3 XP')).toHaveAttribute(
            'aria-live',
            'polite'
        )

        await user.click(within(featsPanel()).getByRole('button', { name: 'Level up' }))
        expect(featsToggle()).toHaveAttribute('aria-expanded', 'true')
        // The button leaves with the folded line: the focus goes to the notice it opened.
        expect(within(featsPanel()).getByText(/Level up! Draw 3 cards/)).toHaveFocus()
        expect(within(featsPanel()).getAllByRole('button', { name: 'Upgrade to II' })).toHaveLength(
            8
        )
    })

    it('shows Choose Ultimate on the folded line once every Level I feat is upgraded', async () => {
        const user = await start('Maelling')
        for (let tap = 0; tap < 24; tap++) await user.keyboard('x')
        for (let feat = 0; feat < 8; feat++) {
            const [upgrade] = within(featsPanel()).getAllByRole('button', { name: 'Upgrade to II' })
            if (!upgrade) throw new Error('No upgrade button')
            await user.click(upgrade)
        }
        await user.click(featsToggle())
        expect(within(featsPanel()).getByText('8 feats · 8 at II · 0 XP')).toBeInTheDocument()
        expect(within(featsPanel()).queryByRole('button', { name: 'Level up' })).toBeNull()

        await user.click(within(featsPanel()).getByRole('button', { name: 'Choose Ultimate' }))
        expect(featsToggle()).toHaveAttribute('aria-expanded', 'true')
        expect(
            within(featsPanel()).getByRole('heading', { name: 'Choose an Ultimate feat' })
        ).toHaveFocus()
    })

    it('shows the class of an expansion hero, and a class to choose for Morkka', async () => {
        await start('Sigge')
        const panel = () => screen.getByRole('region', { name: 'Experience and feats' })
        expect(within(panel()).getByRole('combobox')).toHaveValue('Warlock')
        cleanup()
        localStorage.clear()
        await start('Morkka')
        expect(within(panel()).getByRole('combobox')).toHaveValue('')
        expect(within(panel()).getByRole('option', { name: 'Choose a class' })).toBeInTheDocument()
    })

    it('lets the players choose the class of Morkka, with its feats and starting item', async () => {
        const user = await start('Morkka')
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        await user.selectOptions(within(panel).getByRole('combobox'), 'Bard')
        expect(within(panel).getByRole('combobox')).toHaveValue('Bard')
        const hero = loadAppData().campaigns[0]?.characters[0]
        expect(hero?.progress.heroClass).toBe('Bard')
        expect(hero?.items.map((item) => item.kind)).toEqual(['starting'])
    })

    it('warns when another hero already has the class, without blocking the choice', async () => {
        const user = await start('Morkka', { also: ['Maelling'] })
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        const pickers = within(panel).getAllByRole('combobox')
        expect(pickers.length).toBeGreaterThan(0)
        expect(within(panel).queryByText(/The rules allow 1 hero of each class/)).toBeNull()
        const morkka = screen
            .getAllByRole<HTMLSelectElement>('combobox')
            .find((item) => item.value === '')
        if (!morkka) throw new Error('No class picker for Morkka')
        await user.selectOptions(morkka, 'Ranger')
        expect(morkka).toHaveValue('Ranger')
        expect(screen.getByText(/Maelling already has the Ranger class/)).toBeInTheDocument()
    })

    it('levels up a feat with 3 XP and undoes it', async () => {
        const user = await start()
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        expect(within(panel).getByText('Level 1')).toBeInTheDocument()
        expect(within(panel).getByRole('combobox')).toHaveValue('Ranger')

        await user.click(within(panel).getByRole('button', { name: 'Add 1 XP' }))
        await user.keyboard('x')
        await user.keyboard('x')
        expect(within(panel).getByText(/Level up! Draw 3 cards/)).toBeInTheDocument()

        const upgrades = within(panel).getAllByRole('button', { name: 'Upgrade to II' })
        expect(upgrades).toHaveLength(8)
        const first = upgrades[0]
        if (!first) throw new Error('No upgrade button')
        await user.click(first)
        expect(within(panel).getByText('Level 2')).toBeInTheDocument()
        expect(
            within(panel).queryByRole('button', { name: 'Upgrade to II' })
        ).not.toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.characters[0]?.progress.feats[0]?.level).toBe('II')

        await user.click(screen.getByRole('button', { name: 'Undo Maelling: level up' }))
        expect(within(panel).getByText('Level 1')).toBeInTheDocument()
        expect(within(panel).getAllByRole('button', { name: 'Upgrade to II' })).toHaveLength(8)
    })

    it('renames a feat and keeps the name', async () => {
        const user = await start()
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        await user.click(within(panel).getByRole('button', { name: 'Edit names' }))
        await user.type(
            within(panel).getByRole('textbox', { name: 'Name of hero feat 1' }),
            'Longbow'
        )
        await user.click(within(panel).getByRole('button', { name: 'Done' }))
        expect(within(panel).getByText('Longbow')).toBeInTheDocument()
        expect(loadAppData().campaigns[0]?.characters[0]?.progress.feats[0]?.customName).toBe(
            'Longbow'
        )
    })

    it('shows the name, type and rune slots of the Level I feats of Maelling', async () => {
        await start('Maelling')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Mighty Shot',
            'Tracking',
            'Crippling Shot',
            'Focus',
            'Quick Shot',
            'Quick Shot',
            'Dodge',
            'Dodge'
        ])
        const mightyShot = rowOf('Mighty Shot')
        expect(within(mightyShot).getByText('Hero · Skill')).toBeInTheDocument()
        expect(slotsOf(mightyShot)).toEqual(['Earth', 'Earth or Wind'])
        const dodge = rowOf('Dodge')
        expect(within(dodge).getByText('Ranger · Block')).toBeInTheDocument()
        expect(slotsOf(dodge)).toEqual(['Earth', 'Earth or Wind'])
        expect(slotsOf(rowOf('Tracking'))).toEqual(['Fire or Water', 'Fire or Water'])
        expect(slotsOf(rowOf('Crippling Shot'))).toEqual(['Wind', 'Earth or Wind'])
    })

    it('shows the hero feats of Ivor and the class feats of the Ranger', async () => {
        await start('Ivor')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Quiver Deflect',
            'Defensive Shot',
            'Barrier',
            'Defensive Stance',
            'Quick Shot',
            'Quick Shot',
            'Dodge',
            'Dodge'
        ])
        const stance = rowOf('Defensive Stance')
        expect(within(stance).getByText('Hero · Block')).toBeInTheDocument()
        expect(slotsOf(stance)).toEqual(['Earth', 'Earth or Wind'])
        expect(slotsOf(rowOf('Barrier'))).toEqual(['Earth or Wind', 'Earth or Wind'])
        expect(within(rowOf('Quick Shot')).getByText('Ranger · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Yrvvi and the class feats of the Ranger', async () => {
        await start('Yrvvi')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Rotting Gains',
            'Cleanse',
            'Corruptive Strike',
            'Wipe Strike',
            'Quick Shot',
            'Quick Shot',
            'Dodge',
            'Dodge'
        ])
        const strike = rowOf('Corruptive Strike')
        expect(within(strike).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(strike)).toEqual(['Fire', 'Earth or Fire'])
        expect(slotsOf(rowOf('Wipe Strike'))).toEqual(['Fire or Wind', 'Fire or Wind'])
        expect(within(rowOf('Quick Shot')).getByText('Ranger · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Valvoja and keeps the class feats of the Dimwalker', async () => {
        await start('Valvoja')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Nature Charge', 'Mire', 'Foresee', 'Mold Strike'])
        expect(names).toHaveLength(8)
        const mold = rowOf('Mold Strike')
        expect(within(mold).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(mold)).toEqual(['Earth or Wind', 'Earth or Water'])
        expect(slotsOf(rowOf('Mire'))).toEqual(['Earth or Wind', 'Earth or Wind'])
    })

    it('shows the hero feats of Vorkal and keeps the class feats of the Dimwalker', async () => {
        await start('Vorkal')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual([
            'Hum Along',
            'Whistle of Strength',
            'Humming Solo',
            'Whistle of Might'
        ])
        expect(names).toHaveLength(8)
        const solo = rowOf('Humming Solo')
        expect(within(solo).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(solo)).toEqual(['Earth', 'Earth or Water'])
        expect(slotsOf(rowOf('Whistle of Strength'))).toEqual(['Wind', 'Fire or Wind'])
    })

    it('shows the hero feats of Lagertha and keeps the class feats of the Ranger', async () => {
        await start('Lagertha')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Restoration', 'Inquisition', 'Relief', 'Companionship'])
        expect(names).toHaveLength(8)
        const relief = rowOf('Relief')
        expect(within(relief).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(relief)).toEqual(['Wind', 'Fire or Wind'])
        expect(slotsOf(rowOf('Restoration'))).toEqual(['Water', 'Fire or Water'])
    })

    it('shows the hero feats of Njord and keeps the class feats of the Dimwalker', async () => {
        await start('Njord')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Foresight Aid', 'Complete Aid', 'Grace', 'Cleanse'])
        expect(names).toHaveLength(8)
        const aid = rowOf('Foresight Aid')
        expect(within(aid).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(aid)).toEqual(['Earth', 'Water'])
        expect(slotsOf(rowOf('Grace'))).toEqual(['Wind', 'Fire or Wind'])
    })

    it('shows the hero feats of Sigge', async () => {
        await start('Sigge')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Selection', 'Hexes Wall', 'Dark Light', 'Dark Power'])
        const wall = rowOf('Hexes Wall')
        expect(within(wall).getByText('Hero · Block')).toBeInTheDocument()
        expect(slotsOf(wall)).toEqual(['Earth', 'Earth or Wind'])
        expect(slotsOf(rowOf('Selection'))).toEqual(['Fire or Water', 'Fire or Water'])
    })

    it('shows the hero feats of Luriele and keeps the class feats of the Sentinel', async () => {
        await start('Luriele')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Iteration', 'Ease', 'Lead Up', 'Grand Defense'])
        const defense = rowOf('Grand Defense')
        expect(within(defense).getByText('Hero · Block')).toBeInTheDocument()
        expect(slotsOf(defense)).toEqual(['Earth', 'Earth or Wind'])
        expect(slotsOf(rowOf('Ease'))).toEqual(['Wind', 'Earth or Wind'])
    })

    it('shows the hero feats of Omenspeaker and keeps the class feats of the Bard', async () => {
        await start('Omenspeaker')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Improvised Sonata', 'Fear Song', 'Empathy', 'Enthrall'])
        expect(names).toHaveLength(8)
        const sonata = rowOf('Improvised Sonata')
        expect(within(sonata).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(sonata)).toEqual(['Fire', 'Fire or Water'])
        expect(slotsOf(rowOf('Enthrall'))).toEqual(['Water', 'Wind'])
    })

    it('shows the hero feats of Ymir and keeps the class feats of the Vitner Weaver', async () => {
        await start('Ymir')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual([
            'Natural Vitner',
            'Hawk Sight',
            'Feline Swiftness',
            'Heighten Senses'
        ])
        expect(names).toHaveLength(8)
        const swiftness = rowOf('Feline Swiftness')
        expect(within(swiftness).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(swiftness)).toEqual(['Fire', 'Water'])
        expect(slotsOf(rowOf('Hawk Sight'))).toEqual(['Wind', 'Earth or Wind'])
    })

    it('shows the hero feats of Einar and keeps the class feats of the Rogue', async () => {
        await start('Einar')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual([
            'Opportunity Hit',
            'Weak Spot',
            'Reflection',
            'Strategic Block'
        ])
        expect(names).toHaveLength(8)
        const weakSpot = rowOf('Weak Spot')
        expect(within(weakSpot).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(weakSpot)).toEqual(['Earth or Fire', 'Earth or Fire'])
        expect(slotsOf(rowOf('Strategic Block'))).toEqual(['Earth', 'Wind'])
    })

    it('shows the hero feats of Hjordis and keeps the class feats of the Ranger', async () => {
        await start('Hjordis')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual([
            'Wild Senses',
            'Wild Hit',
            'Razor Strike',
            'Analytical Block'
        ])
        expect(names).toHaveLength(8)
        const razor = rowOf('Razor Strike')
        expect(within(razor).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(razor)).toEqual(['Fire', 'Earth or Fire'])
        expect(slotsOf(rowOf('Analytical Block'))).toEqual(['Fire or Wind', 'Fire or Wind'])
    })

    it('shows the hero feats of Nanna and keeps the class feats of the Rogue', async () => {
        await start('Nanna')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Burden', 'Thirst Strike', 'Teeming', 'Close Strike'])
        expect(names).toHaveLength(8)
        const thirst = rowOf('Thirst Strike')
        expect(within(thirst).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(thirst)).toEqual(['Fire or Wind', 'Fire or Wind'])
        expect(slotsOf(rowOf('Close Strike'))).toEqual(['Wind', 'Fire or Wind'])
    })

    it('shows the hero feats of Ulf and keeps the class feats of the Warlord', async () => {
        await start('Ulf')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual([
            'Supply',
            'Combined Speed',
            'Synchronized Swap',
            'Leadership'
        ])
        expect(names.slice(4)).toEqual(['Combined Hit', 'Combined Hit', 'Safeguard', 'Safeguard'])
        expect(names).toHaveLength(8)
        const speed = rowOf('Combined Speed')
        expect(within(speed).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(speed)).toEqual(['Fire', 'Fire or Wind'])
        expect(slotsOf(rowOf('Supply'))).toEqual(['Earth or Wind', 'Earth or Wind'])
    })

    it('shows the hero feats of Didre and keeps the class feats of the Warrior', async () => {
        await start('Didre')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Blunt Strike', 'Honor', 'Embattle', 'Chain Hit'])
        expect(names).toHaveLength(8)
        const embattle = rowOf('Embattle')
        expect(within(embattle).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(embattle)).toEqual(['Water', 'Earth or Water'])
        expect(slotsOf(rowOf('Chain Hit'))).toEqual(['Wind', 'Earth'])
    })

    it('shows the hero feats of Alteric and keeps the class feats of the Bard', async () => {
        await start('Alteric')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['Knowledge', 'Heat Song', 'Awaken', 'Glass Wall'])
        expect(names).toHaveLength(8)
        const song = rowOf('Heat Song')
        expect(within(song).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(song)).toEqual(['Earth or Fire', 'Earth or Fire'])
        expect(slotsOf(rowOf('Knowledge'))).toEqual(['Water', 'Wind'])
    })

    it('shows the hero feats of Johrus, with both types of Demonic Flare', async () => {
        await start('Johrus')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual([
            'Demonic Flare',
            'Demonic Dance',
            'Punitive Flame',
            'Wrath'
        ])
        const flare = rowOf('Demonic Flare')
        expect(within(flare).getByText('Hero · Attack and Block')).toBeInTheDocument()
        expect(within(flare).getByText('2 damage or Block 2')).toBeInTheDocument()
        expect(slotsOf(flare)).toEqual(['Earth or Fire', 'Earth or Fire'])
        expect(within(rowOf('Wrath')).getByText('Hero · Skill')).toBeInTheDocument()
        expect(within(rowOf('Demonic Dance')).getByText('Hero · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Dorvid and keeps the class feats of the Bard', async () => {
        await start('Dorvid')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual([
            'Vitner Transfer',
            'Enemy Charm',
            'Defensive Swap',
            'Hold'
        ])
        expect(names).toHaveLength(8)
        const hold = rowOf('Hold')
        expect(within(hold).getByText('Hero · Block')).toBeInTheDocument()
        expect(slotsOf(hold)).toEqual(['Earth', 'Earth or Water'])
        expect(slotsOf(rowOf('Defensive Swap'))).toEqual(['Wind', 'Water or Wind'])
    })

    it('shows the hero feats of Jharuk and keeps the class feats of the Warrior', async () => {
        await start('Jharuk')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual([
            'Slowdown',
            'Switch Stance',
            'Preemptive Hit',
            'Frozen Block'
        ])
        expect(names).toHaveLength(8)
        const hit = rowOf('Preemptive Hit')
        expect(within(hit).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(hit)).toEqual(['Fire', 'Earth or Fire'])
        expect(slotsOf(rowOf('Switch Stance'))).toEqual(['Water or Wind', 'Water or Wind'])
    })

    it('shows the hero feats of Morkka with no class, and next to the class feats once chosen', async () => {
        const user = await start('Morkka')
        const names = () =>
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        expect(names().slice(0, 4)).toEqual([
            'Improvement',
            'Accurate Blow',
            'Growth',
            'Protection'
        ])
        expect(names().slice(4)).toEqual([1, 2, 3, 4].map((n) => `Class feat ${n}`))
        const blow = rowOf('Accurate Blow')
        expect(within(blow).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(blow)).toEqual(['Fire', 'Fire'])
        expect(slotsOf(rowOf('Improvement'))).toEqual(['Water', 'Earth'])
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        await user.selectOptions(within(panel).getByRole('combobox'), 'Bard')
        expect(names().slice(0, 4)).toEqual([
            'Improvement',
            'Accurate Blow',
            'Growth',
            'Protection'
        ])
        expect(names()).toHaveLength(8)
        expect(names().slice(4)).not.toContain('Growth')
    })

    it('shows the hero feats of Yollannii and the class feats of the Vitner Weaver', async () => {
        await start('Yollannii')
        const names = featRows().map(
            (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
        )
        expect(names.slice(0, 4)).toEqual(['True Strike', 'Dispel', 'Clairvoyance', 'Bolt'])
        expect(names).toHaveLength(8)
        const bolt = rowOf('Bolt')
        expect(within(bolt).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(bolt)).toEqual(['Fire', 'Fire or Water'])
        expect(slotsOf(rowOf('True Strike'))).toEqual(['Water', 'Water or Wind'])
    })

    it('shows the hero feats of Snorri and the class feats of the Rogue', async () => {
        await start('Snorri')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Manipulate',
            'Bloodlust',
            'Advantage',
            'Frenzy Strike',
            'Jump',
            'Jump',
            'Great Strike',
            'Great Strike'
        ])
        const frenzy = rowOf('Frenzy Strike')
        expect(within(frenzy).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(frenzy)).toEqual(['Wind', 'Fire or Wind'])
        expect(slotsOf(rowOf('Manipulate'))).toEqual(['Earth or Water', 'Earth or Water'])
        expect(within(rowOf('Great Strike')).getByText('Rogue · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Agnarbork and the class feats of the Rogue', async () => {
        await start('Agnarbork')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Selection',
            'Weakness Strike',
            'Resting Mind',
            'Chamber Dream',
            'Jump',
            'Jump',
            'Great Strike',
            'Great Strike'
        ])
        const weakness = rowOf('Weakness Strike')
        expect(within(weakness).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(weakness)).toEqual(['Earth or Fire', 'Earth or Fire'])
        expect(slotsOf(rowOf('Chamber Dream'))).toEqual(['Earth', 'Wind'])
        expect(within(rowOf('Great Strike')).getByText('Rogue · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Ketil and the class feats of the Dimwalker', async () => {
        await start('Ketil')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Drive',
            'Fire Strike',
            'Recharge',
            'Gloom',
            'Healing Flood',
            'Healing Flood',
            'Soul Shatter',
            'Soul Shatter'
        ])
        const fireStrike = rowOf('Fire Strike')
        expect(within(fireStrike).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(fireStrike)).toEqual(['Fire or Wind', 'Fire or Wind'])
        expect(slotsOf(rowOf('Gloom'))).toEqual(['Earth', 'Wind'])
        expect(within(rowOf('Soul Shatter')).getByText('Dimwalker · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Iona and the class feats of the Vitner Weaver', async () => {
        await start('Iona')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Water Barrier',
            'Untouchable',
            'Vitner Charge',
            'Discharge',
            'Vitner Blast',
            'Vitner Blast',
            'Mud Wall',
            'Mud Wall'
        ])
        const untouchable = rowOf('Untouchable')
        expect(within(untouchable).getByText('Hero · Block')).toBeInTheDocument()
        expect(slotsOf(untouchable)).toEqual(['Earth', 'Earth or Wind'])
        expect(slotsOf(rowOf('Discharge'))).toEqual(['Earth or Fire', 'Earth or Fire'])
        expect(within(rowOf('Mud Wall')).getByText('Vitner Weaver · Block')).toBeInTheDocument()
    })

    it('shows the hero feats of Dora and the class feats of the Bard', async () => {
        await start('Dora')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Stance Swap',
            'Squeal Attack',
            'Shriek Block',
            'Duet',
            'Strike',
            'Strike',
            'Battle Chant',
            'Battle Chant'
        ])
        const squeal = rowOf('Squeal Attack')
        expect(within(squeal).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(squeal)).toEqual(['Fire', 'Fire or Wind'])
        expect(slotsOf(rowOf('Shriek Block'))).toEqual(['Earth', 'Earth or Water'])
        expect(within(rowOf('Battle Chant')).getByText('Bard · Block')).toBeInTheDocument()
    })

    it('shows the hero feats of Tolgjar and the class feats of the Vitner Weaver', async () => {
        await start('Tolgjar')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Offense',
            'Hysterical Attack',
            'Outrage',
            'Vitner Punch',
            'Vitner Blast',
            'Vitner Blast',
            'Mud Wall',
            'Mud Wall'
        ])
        const punch = rowOf('Vitner Punch')
        expect(within(punch).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(punch)).toEqual(['Earth or Fire', 'Earth or Fire'])
        expect(slotsOf(rowOf('Outrage'))).toEqual(['Water', 'Water or Wind'])
        expect(within(rowOf('Mud Wall')).getByText('Vitner Weaver · Block')).toBeInTheDocument()
    })

    it('shows the hero feats of Mell and the class feats of the Warrior', async () => {
        await start('Mell')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Diplomatic',
            'Intimidation',
            'Influence',
            'Gust Strike',
            'Crush',
            'Crush',
            'Defense',
            'Defense'
        ])
        const gust = rowOf('Gust Strike')
        expect(within(gust).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(gust)).toEqual(['Fire or Wind', 'Fire or Wind'])
        expect(within(rowOf('Intimidation')).getByText('Hero · Block')).toBeInTheDocument()
        expect(slotsOf(rowOf('Diplomatic'))).toEqual(['Earth', 'Wind'])
        expect(within(rowOf('Crush')).getByText('Warrior · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Mordhan and the class feats of the Bard', async () => {
        await start('Mordhan')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Command',
            'Brave Song',
            'Shuffle',
            'Bounce',
            'Strike',
            'Strike',
            'Battle Chant',
            'Battle Chant'
        ])
        const bounce = rowOf('Bounce')
        expect(within(bounce).getByText('Hero · Block')).toBeInTheDocument()
        expect(slotsOf(bounce)).toEqual(['Earth', 'Earth or Water'])
        expect(slotsOf(rowOf('Shuffle'))).toEqual(['Water or Wind', 'Water or Wind'])
        expect(within(rowOf('Strike')).getByText('Bard · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Hjalmar and the class feats of the Warrior', async () => {
        await start('Hjalmar')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Inner Force',
            'Reaction',
            'Preparation',
            'Interruptive Strike',
            'Crush',
            'Crush',
            'Defense',
            'Defense'
        ])
        const strike = rowOf('Interruptive Strike')
        expect(within(strike).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(strike)).toEqual(['Fire or Wind', 'Fire or Wind'])
        expect(slotsOf(rowOf('Reaction'))).toEqual(['Earth or Fire', 'Earth or Fire'])
        expect(within(rowOf('Reaction')).getByText('Hero · Block')).toBeInTheDocument()
        expect(within(rowOf('Crush')).getByText('Warrior · Attack')).toBeInTheDocument()
    })

    it('shows the hero feats of Waldkarl and the class feats of the Warrior', async () => {
        await start('Waldkarl')
        expect(
            featRows().map(
                (row) => within(row).getByText(/./, { selector: '.feat-name' }).textContent
            )
        ).toEqual([
            'Double Hit',
            'Blood Thirst',
            'Swirl Strike',
            'Multi Block',
            'Crush',
            'Crush',
            'Defense',
            'Defense'
        ])
        const swirl = rowOf('Swirl Strike')
        expect(within(swirl).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(swirl)).toEqual(['Fire', 'Fire or Wind'])
        expect(slotsOf(rowOf('Blood Thirst'))).toEqual(['Fire or Water', 'Fire or Water'])
        expect(within(rowOf('Multi Block')).getByText('Hero · Block')).toBeInTheDocument()
        expect(within(rowOf('Defense')).getByText('Warrior · Block')).toBeInTheDocument()
    })

    it('shows the feats of Volgr and of the Warrior class', async () => {
        await start('Volgr')
        expect(within(rowOf('Shield Bash')).getByText('Hero · Attack')).toBeInTheDocument()
        expect(slotsOf(rowOf('Parry'))).toEqual(['Wind', 'Earth'])
        expect(within(rowOf('Shieldwall')).getByText('Hero · Skill')).toBeInTheDocument()
        expect(slotsOf(rowOf('Sacrifice'))).toEqual(['Water', 'Earth or Water'])
        const crush = featRows().filter((row) => within(row).queryByText('Crush') !== null)
        expect(crush).toHaveLength(2)
    })

    it('gives the class feats to a custom hero once the players pick the class', async () => {
        const user = await start({ custom: 'Hild' })
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        expect(within(panel).getByText('Class feat 1')).toBeInTheDocument()
        await user.selectOptions(within(panel).getByRole('combobox'), 'Ranger')
        expect(within(panel).getAllByText('Quick Shot')).toHaveLength(2)
        expect(within(panel).getAllByText('Dodge')).toHaveLength(2)
        expect(within(panel).getByText('Hero feat 1')).toBeInTheDocument()
        expect(slotsOf(rowOf('Hero feat 1'))).toEqual([])
    })

    it('keeps typed names over the catalog after a reload', async () => {
        const user = await start('Volgr')
        const panel = screen.getByRole('region', { name: 'Experience and feats' })
        await user.click(within(panel).getByRole('button', { name: 'Edit names' }))
        await user.type(
            within(panel).getByRole('textbox', { name: 'Name of hero feat 1' }),
            'Longbow'
        )
        cleanup()
        render(
            <MemoryRouter initialEntries={[`/c/${loadAppData().campaigns[0]?.id ?? ''}`]}>
                <App />
            </MemoryRouter>
        )
        const longbow = rowOf('Longbow')
        expect(slotsOf(longbow)).toEqual([])
        expect(within(longbow).getByText('Hero')).toBeInTheDocument()
        expect(screen.queryByText('Shield Bash')).not.toBeInTheDocument()
        expect(rowOf('Sacrifice')).toBeInTheDocument()
    })
})
