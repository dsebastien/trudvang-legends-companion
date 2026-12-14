import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { FEATS_OPEN_KEY } from './components/progress-panel'
import ClassIcon from './components/class-icon'
import { CLASSES } from './data/feats'

const CLASS_ICON = /class$/

const renderApp = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    )

/** A campaign with Volgr (a Warrior) and Astrid, a custom hero with no class. */
const start = async () => {
    const user = userEvent.setup()
    renderApp('/new')
    await user.type(screen.getByLabelText('Campaign name'), 'Winter')
    await user.click(screen.getByRole('button', { name: /Volgr/ }))
    await user.type(screen.getByLabelText('Custom character'), 'Astrid')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await user.click(screen.getByRole('button', { name: /Start the campaign/ }))
    return user
}

const switcherChip = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Characters' })).getByRole('button', {
        name: new RegExp(name)
    })

const heroHeader = (name: string) => {
    const header = screen.getByRole('heading', { level: 1, name }).closest('header')
    if (!header) throw new Error('No hero header')
    return header
}

const progressPanel = () => screen.getByRole('region', { name: 'Experience and feats' })

/** The class pictures in an element, named or decorative. */
const classPictures = (element: HTMLElement, file: string) =>
    [...element.querySelectorAll('img')].filter((img) => img.src.includes(`/classes/${file}`))

const classFeatRows = () =>
    within(progressPanel())
        .getAllByRole('listitem')
        .filter((row) => row.textContent.includes('Warrior'))

const openManage = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('link', { name: 'Manage' }))
}

describe('class icons', () => {
    beforeEach(() => {
        localStorage.clear()
        // The feats panel open, as a player who opened it once on this device.
        localStorage.setItem(FEATS_OPEN_KEY, 'true')
    })

    it('shows the class icon of each roster hero in the new campaign roster', () => {
        renderApp('/new')
        const volgr = screen.getByRole('button', { name: /Volgr/ })
        expect(within(volgr).getByRole('img', { name: 'Warrior class' })).toBeInTheDocument()
        const kattly = screen.getByRole('button', { name: /Kattly/ })
        expect(within(kattly).getByRole('img', { name: 'Vitner Weaver class' })).toBeInTheDocument()
    })

    it('shows the class icon in the Add characters roster of the Manage page', async () => {
        const user = await start()
        await openManage(user)
        const add = screen.getByRole('region', { name: 'Add characters' })
        const maelling = within(add).getByRole('button', { name: /Maelling/ })
        expect(within(maelling).getByRole('img', { name: 'Ranger class' })).toBeInTheDocument()
    })

    it('shows the Warrior icon for Volgr in the hero switcher', async () => {
        await start()
        expect(
            within(switcherChip('Volgr')).getByRole('img', { name: 'Warrior class' })
        ).toBeInTheDocument()
    })

    it('shows the Warrior icon for Volgr in the hero header', async () => {
        await start()
        expect(
            within(heroHeader('Volgr')).getByRole('img', { name: 'Warrior class' })
        ).toBeInTheDocument()
    })

    it('shows the class picture beside the class picker, which keeps its name', async () => {
        await start()
        const picker = within(progressPanel()).getByRole('combobox', { name: 'Class' })
        expect(picker).toHaveValue('Warrior')
        const field = picker.closest('.class-picker')
        if (!(field instanceof HTMLElement)) throw new Error('No class picker')
        // The class name shows in the picker, so the picture is decorative.
        expect(classPictures(field, 'warrior')).toHaveLength(1)
        expect(within(field).queryByRole('img', { name: CLASS_ICON })).not.toBeInTheDocument()
    })

    it('shows a decorative class picture on each class feat', async () => {
        await start()
        const rows = classFeatRows()
        expect(rows).toHaveLength(4)
        for (const row of rows) {
            expect(classPictures(row, 'warrior')).toHaveLength(1)
            expect(within(row).queryByRole('img', { name: CLASS_ICON })).not.toBeInTheDocument()
        }
    })

    it('shows the class icon in the party list of the Manage page', async () => {
        const user = await start()
        await openManage(user)
        const party = screen.getByRole('region', { name: 'Party' })
        const [volgr, astrid] = within(party).getAllByRole('listitem')
        if (!volgr || !astrid) throw new Error('Missing party rows')
        expect(within(volgr).getByRole('img', { name: 'Warrior class' })).toBeInTheDocument()
        expect(within(astrid).queryByRole('img', { name: CLASS_ICON })).not.toBeInTheDocument()
    })

    it('shows the class icon in the luck per hero table of the journal', async () => {
        const user = await start()
        await user.keyboard('f')
        await user.click(screen.getByRole('link', { name: 'Journal' }))
        const table = screen.getByRole('region', { name: 'Luck per hero' })
        const [volgr, astrid] = within(table).getAllByRole('rowheader')
        if (!volgr || !astrid) throw new Error('Missing hero rows')
        expect(within(volgr).getByRole('img', { name: 'Warrior class' })).toBeInTheDocument()
        expect(within(astrid).queryByRole('img', { name: CLASS_ICON })).not.toBeInTheDocument()
    })

    it('shows the class icon of each hero in the campaign list', async () => {
        const user = await start()
        await user.click(screen.getByRole('link', { name: /All campaigns/ }))
        const card = screen.getByRole('link', { name: /Winter/ })
        expect(card).toHaveTextContent('Volgr, Astrid')
        expect(within(card).getAllByRole('img', { name: CLASS_ICON })).toEqual([
            within(card).getByRole('img', { name: 'Warrior class' })
        ])
    })

    it('shows no class icon for a custom hero with no class, until a class is chosen', async () => {
        const user = await start()
        expect(
            within(switcherChip('Astrid')).queryByRole('img', { name: CLASS_ICON })
        ).not.toBeInTheDocument()

        await user.click(switcherChip('Astrid'))
        expect(
            within(heroHeader('Astrid')).queryByRole('img', { name: CLASS_ICON })
        ).not.toBeInTheDocument()
        expect(progressPanel().querySelector('img[src*="/classes/"]')).toBeNull()

        await user.selectOptions(within(progressPanel()).getByRole('combobox'), 'Bard')
        expect(
            within(switcherChip('Astrid')).getByRole('img', { name: 'Bard class' })
        ).toBeInTheDocument()
        expect(
            within(heroHeader('Astrid')).getByRole('img', { name: 'Bard class' })
        ).toBeInTheDocument()
    })

    it.each([
        ['Warlock', 'warlock'],
        ['Sentinel', 'sentinel'],
        ['Warlord', 'warlord'],
        ['Demon Hunter', 'demon-hunter']
    ])(
        'shows the official %s icon once a custom hero takes that expansion class',
        async (heroClass, file) => {
            const user = await start()
            await user.click(switcherChip('Astrid'))
            const picker = within(progressPanel()).getByRole('combobox', { name: 'Class' })
            await user.selectOptions(picker, heroClass)
            expect(picker).toHaveValue(heroClass)
            const name = `${heroClass} class`
            const chipIcon = within(switcherChip('Astrid')).getByRole('img', { name })
            expect(chipIcon.getAttribute('src')).toContain(`/classes/${file}`)
            expect(within(heroHeader('Astrid')).getByRole('img', { name })).toBeInTheDocument()
            const field = picker.closest('.class-picker')
            if (!(field instanceof HTMLElement)) throw new Error('No class picker')
            expect(classPictures(field, file)).toHaveLength(1)
        }
    )

    it('has an icon for each class of the catalog', () => {
        for (const heroClass of CLASSES) {
            const { unmount } = render(<ClassIcon heroClass={heroClass} />)
            expect(screen.getByRole('img', { name: `${heroClass} class` })).toBeInTheDocument()
            unmount()
        }
    })
})
