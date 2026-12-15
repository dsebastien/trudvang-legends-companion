import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { HERO_BOXES_KEY } from './components/use-hero-boxes'
import { characterFromTemplate, createCampaign } from './domain/campaign'
import { Box } from './enums'
import { DEFAULT_CHARACTERS } from './k'
import { encodeShare } from './store/share'
import { exportFile } from './store/storage'

const renderApp = (path = '/') =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    )

const table = () => within(screen.getByRole('region', { name: 'Heroes table' }))

/** The names of the heroes, in the order of the rows. */
const heroNames = () =>
    table()
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent)

const cell = (hero: string, column: string) => {
    const headers = table()
        .getAllByRole('columnheader')
        .map((header) => header.textContent.replace(/[▲▼]/g, ''))
    const index = headers.indexOf(column)
    const row = table().getByRole('rowheader', { name: hero }).closest('tr')
    if (index < 0 || !row) throw new Error(`No ${column} of ${hero}`)
    // The row header is the first cell of the row.
    return within(row).getAllByRole('cell')[index - 1]?.textContent
}

describe('the Heroes page', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('opens from the header with no campaign', async () => {
        const user = userEvent.setup()
        renderApp('/')
        await user.click(
            within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
                name: 'Heroes'
            })
        )
        expect(screen.getByRole('heading', { level: 1, name: 'Heroes' })).toBeInTheDocument()
        expect(heroNames()).toHaveLength(37)
        expect(heroNames()[0]).toBe('Lydana')
    })

    it('shows the numbers of a hero from the cards', () => {
        renderApp('/heroes')
        expect(cell('Hjalmar', 'Max health')).toBe('11')
        expect(cell('Hjalmar', 'Damage')).toBe('4')
        expect(cell('Hjalmar', 'Block')).toBe('2')
        expect(cell('Hjalmar', 'Class')).toBe('Warrior')
        expect(cell('Hjalmar', 'Box')).toBe('Lost Stories')
        expect(cell('Lydana', 'Dark')).toBe('33%')
        expect(cell('Njord', 'Healing')).toBe('2')
        expect(cell('Njord', 'Strong at')).toBe('most healing, many Fast cards')
        expect(cell('Njord', 'Role')).toMatch(/^support/)
    })

    it('puts Rank right after Hero, Role and Strong at right after Class, and names the rune buttons as shares', () => {
        renderApp('/heroes')
        const headers = table()
            .getAllByRole('columnheader')
            .map((header) => header.textContent.replace(/[▲▼]/g, ''))
        expect(headers.slice(0, 6)).toEqual(['Hero', 'Rank', 'Class', 'Role', 'Strong at', 'Box'])
        expect(table().getByRole('button', { name: 'Fire share' })).toBeInTheDocument()
        expect(table().getByRole('button', { name: 'Dark share' })).toBeInTheDocument()
        expect(screen.getByText(/every starting bag holds 5 Dark runes of 15/i)).toBeInTheDocument()
    })

    it('names the table region and keeps every column header a button with a sort state', () => {
        renderApp('/heroes')
        const region = screen.getByRole('region', { name: 'Heroes table' })
        expect(region).toHaveAttribute('tabindex', '0')
        for (const header of table().getAllByRole('columnheader')) {
            expect(header).toHaveAttribute('aria-sort', 'none')
            expect(within(header).getByRole('button')).toBeInTheDocument()
        }
    })

    it('sorts a column both ways and announces the state', async () => {
        const user = userEvent.setup()
        renderApp('/heroes')
        const health = table().getByRole('button', { name: 'Max health' })
        await user.click(health)
        expect(health.closest('th')).toHaveAttribute('aria-sort', 'descending')
        expect(['Hjalmar', 'Volgr', 'Didre']).toContain(heroNames()[0])
        await user.click(health)
        expect(health.closest('th')).toHaveAttribute('aria-sort', 'ascending')
        expect(['Lydana', 'Ketil', 'Tolgjar']).toContain(heroNames()[0])
        // Another column takes the sort state.
        await user.click(table().getByRole('button', { name: 'Hero' }))
        expect(health.closest('th')).toHaveAttribute('aria-sort', 'none')
        expect(heroNames()[0]).toBe('Agnarbork')
        await user.click(table().getByRole('button', { name: 'Hero' }))
        expect(heroNames()[0]).toBe('Yrvvi')
    })

    it('changes the level of the damage and the block', async () => {
        const user = userEvent.setup()
        renderApp('/heroes')
        const levels = screen.getByRole('radiogroup', { name: 'Level of the feats' })
        expect(within(levels).getByRole('radio', { name: 'Level I' })).toBeChecked()
        expect(cell('Hjalmar', 'Damage')).toBe('4')
        await user.click(within(levels).getByRole('radio', { name: 'Level II' }))
        expect(cell('Hjalmar', 'Damage')).toBe('5')
        expect(cell('Hjalmar', 'Block')).toBe('3')
        await user.click(within(levels).getByRole('radio', { name: 'Legendary' }))
        expect(cell('Hjalmar', 'Damage')).toBe('6')
        expect(cell('Hjalmar', 'Block')).toBe('4')
    })

    it('shows the weights of the overall rank under the table', () => {
        renderApp('/heroes')
        expect(
            screen.getByText(
                /Overall = 2 × damage \+ 2 × block \+ 1 × max health \+ 1 × healing \+ 1 × Chronicle \+ 1 × Fast, each scaled 0 to 1/
            )
        ).toBeInTheDocument()
    })

    it('sorts the overall rank both ways, 1 first', async () => {
        const user = userEvent.setup()
        renderApp('/heroes')
        expect(cell('Hjalmar', 'Rank')).toMatch(/^\d+$/)
        const rank = table().getByRole('button', { name: 'Rank' })
        await user.click(rank)
        expect(rank.closest('th')).toHaveAttribute('aria-sort', 'ascending')
        const first = heroNames()[0] ?? ''
        expect(cell(first, 'Rank')).toBe('1')
        await user.click(rank)
        expect(rank.closest('th')).toHaveAttribute('aria-sort', 'descending')
        const last = heroNames()[0] ?? ''
        expect(Number(cell(last, 'Rank'))).toBeGreaterThan(1)
    })

    describe('the box filter', () => {
        const boxes = () => screen.getByRole('group', { name: 'Boxes' })
        const chip = (name: string) => within(boxes()).getByRole('checkbox', { name })

        it('has one chip per box, all on, and every hero shown', () => {
            renderApp('/heroes')
            const names = within(boxes())
                .getAllByRole('checkbox')
                .map((box) => box.closest('label')?.textContent)
            expect(names).toEqual([
                'Core box',
                'Lost Stories',
                'Westmark',
                'Wildland',
                'Darkwoods',
                'Muspelheim'
            ])
            for (const box of within(boxes()).getAllByRole('checkbox')) expect(box).toBeChecked()
            expect(heroNames()).toHaveLength(37)
        })

        it('shows only the heroes of the boxes that are on', async () => {
            const user = userEvent.setup()
            renderApp('/heroes')
            for (const name of ['Lost Stories', 'Westmark', 'Wildland', 'Darkwoods', 'Muspelheim'])
                await user.click(chip(name))
            const shown = DEFAULT_CHARACTERS.filter((hero) => hero.box === Box.Core).map(
                (hero) => hero.name
            )
            expect(heroNames()).toEqual(shown)
            await user.click(chip('Westmark'))
            expect(heroNames()).toHaveLength(
                DEFAULT_CHARACTERS.filter((h) => h.box === Box.Core || h.box === Box.Westmark)
                    .length
            )
        })

        it('keeps the last box on, focusable, and says why', async () => {
            const user = userEvent.setup()
            renderApp('/heroes')
            for (const name of ['Lost Stories', 'Westmark', 'Wildland', 'Darkwoods', 'Muspelheim'])
                await user.click(chip(name))
            const last = chip('Core box')
            expect(last).toBeChecked()
            expect(last).toHaveAttribute('aria-disabled', 'true')
            expect(last).toBeEnabled()
            await user.tab()
            last.focus()
            expect(last).toHaveFocus()
            await user.click(last)
            expect(last).toBeChecked()
            expect(heroNames().length).toBeGreaterThan(0)
            expect(last).toHaveAccessibleDescription(/at least one box stays on/i)
            await user.click(chip('Wildland'))
            expect(last).not.toHaveAttribute('aria-disabled', 'true')
            expect(last).not.toHaveAccessibleDescription(/at least one box/i)
            expect(screen.getByRole('status')).toBeEmptyDOMElement()
        })

        it('still filters for the visit when the storage refuses the write', async () => {
            const user = userEvent.setup()
            vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
                throw new Error('full')
            })
            renderApp('/heroes')
            await user.click(chip('Core box'))
            expect(chip('Core box')).not.toBeChecked()
            expect(heroNames().length).toBeLessThan(37)
            vi.restoreAllMocks()
        })

        it('scales the scores over the heroes shown', async () => {
            const user = userEvent.setup()
            renderApp('/heroes')
            for (const name of ['Lost Stories', 'Westmark', 'Wildland', 'Darkwoods', 'Muspelheim'])
                await user.click(chip(name))
            // The scores shown run from 0 to 100 in the filtered list, whatever the whole roster.
            const scores = heroNames().map((hero) => cell(hero, 'Role') ?? '')
            const damage = scores.map((text) => Number(/damage (\d+)/.exec(text)?.[1]))
            expect(Math.max(...damage)).toBe(100)
            expect(Math.min(...damage)).toBe(0)
        })

        it('ranks the heroes shown from 1, over the filtered heroes only', async () => {
            const user = userEvent.setup()
            renderApp('/heroes')
            for (const name of ['Lost Stories', 'Westmark', 'Wildland', 'Darkwoods', 'Muspelheim'])
                await user.click(chip(name))
            const shown = heroNames().length
            expect(shown).toBeLessThan(37)
            const ranks = heroNames().map((hero) => Number(cell(hero, 'Rank')))
            expect(Math.min(...ranks)).toBe(1)
            expect(Math.max(...ranks)).toBeLessThanOrEqual(shown)
            // Sorted on the rank, the first row has rank 1 and no rank passes the heroes shown.
            await user.click(table().getByRole('button', { name: 'Rank' }))
            expect(cell(heroNames()[0] ?? '', 'Rank')).toBe('1')
        })

        it('keeps the choice after a reload, in a key of its own', async () => {
            const user = userEvent.setup()
            const first = renderApp('/heroes')
            await user.click(chip('Core box'))
            await user.click(chip('Darkwoods'))
            first.unmount()
            renderApp('/heroes')
            expect(chip('Core box')).not.toBeChecked()
            expect(chip('Darkwoods')).not.toBeChecked()
            expect(chip('Westmark')).toBeChecked()
            expect(heroNames().length).toBeLessThan(37)
            expect(JSON.parse(localStorage.getItem(HERO_BOXES_KEY) ?? '')).toEqual({
                version: 1,
                boxes: ['Lost Stories', 'Westmark', 'Wildland', 'Muspelheim']
            })
        })

        it('starts with every box when the saved value is damaged', () => {
            localStorage.setItem(HERO_BOXES_KEY, '{"version":9,')
            renderApp('/heroes')
            expect(heroNames()).toHaveLength(37)
        })

        it('leaves the campaign exports and the share links unchanged', async () => {
            const user = userEvent.setup()
            const [first] = DEFAULT_CHARACTERS
            if (!first) throw new Error('The roster is empty')
            const campaign = createCampaign('Winter', [characterFromTemplate(first)])
            const at = new Date('2026-12-01T10:00:00Z')
            const exported = JSON.stringify(exportFile([campaign], at))
            const shared = await encodeShare(campaign)
            renderApp('/heroes')
            const saved = JSON.stringify(Object.entries(localStorage))
            await user.click(chip('Core box'))
            expect(localStorage.getItem(HERO_BOXES_KEY)).not.toBeNull()
            expect(JSON.stringify(exportFile([campaign], at))).toBe(exported)
            expect(await encodeShare(campaign)).toBe(shared)
            // Nothing else was written: the choice has its own key.
            const rest = Object.entries(localStorage).filter(([key]) => key !== HERO_BOXES_KEY)
            expect(JSON.stringify(rest)).toBe(saved)
        })
    })
})

describe('the party combos of the Heroes page', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    const combos = () => screen.getByRole('region', { name: 'Party combos' })
    const parties = (size: number) => {
        const heading = within(combos()).getByRole('heading', { level: 3, name: `${size} players` })
        return within(heading.parentElement ?? document.body).queryAllByRole('listitem')
    }

    it('shows the top 5 parties for 2, 3 and 4 players, each with a reason', () => {
        renderApp('/heroes')
        expect(within(combos()).getByRole('heading', { level: 2 })).toHaveTextContent(
            'Party combos'
        )
        for (const size of [2, 3, 4]) {
            const items = parties(size)
            expect(items).toHaveLength(5)
            for (const item of items) {
                expect(item).toHaveTextContent(/\d rune types?, \d roles?, score \d+\.\d/)
            }
        }
        expect(parties(4)[0]?.textContent).toMatch(/4 rune types/)
    })

    it('says that a hero shows in 2 parties of a size at most', () => {
        renderApp('/heroes')
        expect(
            within(combos()).getByText(
                'A hero shows in 2 parties of a size at most, so you see different options.'
            )
        ).toBeInTheDocument()
    })

    it('exposes the class of each hero of a party', () => {
        renderApp('/heroes')
        const [first] = parties(2)
        if (!first) throw new Error('No party of 2')
        // Hjalmar is a Warrior and Johrus a Demon Hunter.
        expect(first).toHaveTextContent('Hjalmar')
        expect(within(first).getByRole('img', { name: 'Warrior class' })).toBeInTheDocument()
        expect(within(first).getByRole('img', { name: 'Demon Hunter class' })).toBeInTheDocument()
        for (const hero of first.querySelectorAll('.heroes-class')) {
            expect(within(hero as HTMLElement).getByRole('img')).toBeInTheDocument()
        }
    })

    it('follows the box filter and says when too few heroes are left', async () => {
        const user = userEvent.setup()
        renderApp('/heroes')
        const boxes = within(screen.getByRole('group', { name: 'Boxes' }))
        for (const box of [Box.Core, Box.LostStories, Box.Westmark, Box.Wildland, Box.Muspelheim]) {
            await user.click(boxes.getByRole('checkbox', { name: box }))
        }
        const shown = new Set(heroNames())
        expect(shown.size).toBe(3)
        for (const size of [2, 3]) {
            const items = parties(size)
            expect(items.length).toBeGreaterThan(0)
            for (const item of items) {
                for (const hero of item.querySelectorAll('.heroes-class')) {
                    expect(shown.has(hero.textContent)).toBe(true)
                }
            }
        }
        expect(parties(4)).toHaveLength(0)
        expect(
            within(combos()).getByText('Turn on more boxes: 4 heroes are needed, 3 shown.')
        ).toBeInTheDocument()
    })

    it('changes with the level', async () => {
        const user = userEvent.setup()
        renderApp('/heroes')
        const before = parties(2).map((item) => item.textContent)
        await user.click(screen.getByRole('radio', { name: 'Legendary' }))
        expect(parties(2)).toHaveLength(5)
        expect(parties(2).map((item) => item.textContent)).not.toEqual(before)
    })
})
