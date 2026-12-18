import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { DEFAULT_CHARACTERS } from './k'
import { RuneType } from './enums'
import { characterFromTemplate, createCampaign } from './domain/campaign'
import { reducer } from './store/reducer'
import { encodeShare } from './store/share'
import { loadAppData, saveAppData } from './store/storage'
import type { Campaign } from './types'

const renderApp = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <App />
        </MemoryRouter>
    )

/** A campaign of 2 heroes, the first after a free draw: a draw log and an undo step. */
const played = (): Campaign => {
    const [first, second] = DEFAULT_CHARACTERS
    if (!first || !second) throw new Error('The roster is empty')
    const campaign = createCampaign('Winter of Giants', [
        characterFromTemplate(first),
        characterFromTemplate(second)
    ])
    const [hero] = campaign.characters
    if (!hero) throw new Error('No hero')
    const data = reducer(reducer({ campaigns: [] }, { type: 'campaign/create', campaign }), {
        type: 'free/draw',
        campaignId: campaign.id,
        characterId: hero.id,
        runes: [RuneType.Fire, RuneType.Dark]
    })
    const [result] = data.campaigns
    if (!result) throw new Error('No campaign')
    return result
}

const PRIVACY = 'Anyone with this link can read the campaign.'
const HISTORY = 'The link stays in the browser history.'

describe('Share a campaign', () => {
    beforeEach(() => {
        localStorage.clear()
    })

    it('shows the share link and its QR code from the campaign page', async () => {
        const user = userEvent.setup()
        const campaign = played()
        saveAppData({ campaigns: [campaign] })
        renderApp(`/c/${campaign.id}`)

        await user.click(screen.getByRole('link', { name: 'Share' }))

        const panel = await screen.findByRole('region', { name: 'Share campaign' })
        const link = await within(panel).findByRole<HTMLInputElement>('textbox', {
            name: 'Share link'
        })
        expect(link.value).toMatch(/^http:\/\/localhost(:\d+)?\/#\/share\/2\.[A-Za-z0-9_-]+$/)
        expect(within(panel).getByRole('img', { name: 'QR code of the share link' })).toBeVisible()
        expect(within(panel).getByText(PRIVACY)).toBeInTheDocument()
        // Testing Library turns every space of the text into a plain one, and some locales group
        // the thousands with a narrow no-break space: the expected text gets the same treatment.
        const length = `${link.value.length.toLocaleString()} characters`.replace(/\s+/g, ' ')
        expect(within(panel).getByText(length)).toBeInTheDocument()
        // The live region holds only the copy message, so a screen reader reads that alone.
        const status = within(panel).getByRole('status')
        expect(status).toBeEmptyDOMElement()

        await user.click(within(panel).getByRole('button', { name: 'Copy link' }))
        expect(await navigator.clipboard.readText()).toBe(link.value)
        expect(status).toHaveTextContent(/^Link copied\.$/)
        await user.click(within(panel).getByRole('button', { name: 'Copy link' }))
        expect(status).toHaveTextContent(/^Link copied\.$/)
    })

    it('says the campaign is too big for a QR code and still gives the link', async () => {
        const user = userEvent.setup()
        // Letters from a fixed sequence: they barely compress, so the link outgrows a QR code.
        const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
        let seed = 7
        const letters = (count: number) => {
            let text = ''
            for (let index = 0; index < count; index++) {
                seed = (seed * 1103515245 + 12345) & 0x7fffffff
                text += ALPHABET[(seed >> 8) % 62] ?? ''
            }
            return text
        }
        const roster = createCampaign(
            'Winter of Giants',
            DEFAULT_CHARACTERS.map(characterFromTemplate)
        )
        const big = {
            ...roster,
            enemyKinds: Array.from({ length: 12 }, (_, index) => ({
                id: `kind-${index}`,
                name: letters(30),
                health: 5,
                attack: 3,
                defense: 2,
                ability1: letters(80),
                ability2: letters(80),
                boss: false,
                elite: false
            }))
        }
        saveAppData({ campaigns: [big] })
        renderApp(`/c/${big.id}`)

        await user.click(screen.getByRole('link', { name: 'Share' }))

        const panel = await screen.findByRole('region', { name: 'Share campaign' })
        const link = await within(panel).findByRole<HTMLInputElement>('textbox', {
            name: 'Share link'
        })
        expect(link.value).toMatch(/\/#\/share\/2\.[A-Za-z0-9_-]+$/)
        expect(
            within(panel).getByText(
                'This campaign is too big for a QR code. Send the link, or export it as JSON.'
            )
        ).toBeVisible()
        expect(within(panel).queryByRole('img', { name: 'QR code of the share link' })).toBeNull()
        await user.click(within(panel).getByRole('button', { name: 'Copy link' }))
        expect(await navigator.clipboard.readText()).toBe(link.value)
    })

    it('shows the QR code full screen, and closes it with Esc or a tap', async () => {
        const user = userEvent.setup()
        const campaign = played()
        saveAppData({ campaigns: [campaign] })
        renderApp(`/c/${campaign.id}/share`)

        const panel = await screen.findByRole('region', { name: 'Share campaign' })
        const open = await within(panel).findByRole('button', { name: 'Full-screen code' })
        const inline = within(panel).getByRole('img', { name: 'QR code of the share link' })
        const root = document.documentElement

        for (const close of ['Esc', 'tap'] as const) {
            await user.click(open)

            const dialog = screen.getByRole('dialog', { name: 'Full-screen QR code' })
            expect(dialog).toHaveAttribute('aria-modal', 'true')
            const code = within(dialog).getByRole('img', { name: 'QR code of the share link' })
            // The same code: the same path of modules.
            expect(code.querySelector('path')?.getAttribute('d')).toBe(
                inline.querySelector('path')?.getAttribute('d')
            )
            expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus()
            // The page behind does not scroll and leaves the focus order.
            expect(root.style.overflow).toBe('hidden')
            expect(panel.closest('[inert]')).not.toBeNull()

            if (close === 'Esc') await user.keyboard('{Escape}')
            else await user.click(code)

            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
            expect(open).toHaveFocus()
            expect(root.style.overflow).toBe('')
            expect(panel.closest('[inert]')).toBeNull()
        }
    })

    it('frees the page when the app leaves the Share page with the code full screen', async () => {
        const user = userEvent.setup()
        const campaign = played()
        saveAppData({ campaigns: [campaign] })
        let navigate: NavigateFunction | null = null
        const Navigator = () => {
            navigate = useNavigate()
            return null
        }
        render(
            <MemoryRouter initialEntries={[`/c/${campaign.id}/share`]}>
                <App />
                <Navigator />
            </MemoryRouter>
        )
        await user.click(await screen.findByRole('button', { name: 'Full-screen code' }))
        expect(screen.getByRole('dialog', { name: 'Full-screen QR code' })).toBeInTheDocument()

        // As the Back button of the browser does: the route changes under the overlay.
        await act(async () => {
            await navigate?.('/')
        })

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        expect(document.body.querySelector('[inert]')).toBeNull()
        expect(document.documentElement.style.overflow).toBe('')
    })

    it('previews a shared campaign, then imports it without the draw logs', async () => {
        const user = userEvent.setup()
        const campaign = played()
        renderApp(`/share/${await encodeShare(campaign)}`)

        const preview = await screen.findByRole('region', { name: 'Shared campaign' })
        expect(within(preview).getByRole('heading', { name: 'Winter of Giants' })).toBeVisible()
        expect(
            within(preview)
                .getAllByRole('listitem')
                .map((item) => item.textContent)
        ).toEqual(campaign.characters.map((hero) => hero.name))
        expect(within(preview).getByText(`${PRIVACY} ${HISTORY}`)).toBeInTheDocument()
        expect(loadAppData().campaigns).toEqual([])

        await user.click(within(preview).getByRole('button', { name: 'Import' }))

        expect(screen.getByRole('heading', { level: 1, name: 'Lydana' })).toBeInTheDocument()
        const [imported] = loadAppData().campaigns
        expect(imported?.id).toBe(campaign.id)
        expect(imported?.characters.map((hero) => hero.log)).toEqual([[], []])
        expect(imported?.undo).toEqual([])
    })

    it('imports a link of a campaign already on this device as a new campaign', async () => {
        const user = userEvent.setup()
        const campaign = played()
        saveAppData({ campaigns: [campaign] })
        const changed = { ...campaign, notes: 'Changed on the other device' }
        renderApp(`/share/${await encodeShare(changed)}`)

        await user.click(await screen.findByRole('button', { name: 'Import' }))

        const saved = loadAppData().campaigns
        expect(saved.map((item) => item.name).sort()).toEqual([
            'Winter of Giants',
            'Winter of Giants (imported)'
        ])
        // The campaign with the same id is not touched.
        expect(saved.find((item) => item.id === campaign.id)).toEqual(campaign)
        expect(saved.find((item) => item.id !== campaign.id)?.notes).toBe(
            'Changed on the other device'
        )
    })

    it('imports once on a double click', async () => {
        renderApp(`/share/${await encodeShare(played())}`)
        const button = await screen.findByRole('button', { name: 'Import' })

        // Both clicks run before React renders again, as two fast taps can.
        act(() => {
            button.click()
            button.click()
        })

        expect(loadAppData().campaigns).toHaveLength(1)
    })

    it('shows an error for a bad link and imports nothing', async () => {
        const campaign = played()
        saveAppData({ campaigns: [campaign] })
        const payload = await encodeShare(campaign)
        renderApp(`/share/${payload.slice(0, -12)}`)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'This link is damaged or incomplete.'
        )
        expect(screen.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument()
        expect(loadAppData().campaigns).toEqual([campaign])
    })
})
