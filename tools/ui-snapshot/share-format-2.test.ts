import qrcode from 'qrcode-generator'
import { describe, expect, it } from 'vitest'
import { decodeShare, encodeShare, parseShared, shareUrl } from '../../src/store/share'
import { expectEqualApartFromIds, formatOneLink } from '../../src/test/share-links'
import type { Campaign } from '../../src/types'
import { SCENARIOS, scenarioNames } from './scenarios'

const APP = 'https://dsebastien.github.io/trudvang-legends-companion/'

const campaignsOf = (name: string): Campaign[] => SCENARIOS[name]?.build().data.campaigns ?? []

/** The modules on a side of the QR code of a link, as the Share page draws it (level L). */
const modules = (payload: string): number => {
    const qr = qrcode(0, 'L')
    qr.addData(shareUrl(APP, payload), 'Byte')
    qr.make()
    return qr.getModuleCount()
}

describe('share links of format 2 on the scenario campaigns', () => {
    it.each(scenarioNames())(
        '%s: imports equal to its format 1 link, apart from ids',
        async (name) => {
            for (const campaign of campaignsOf(name)) {
                const payload = await encodeShare(campaign)
                expect(payload).toMatch(/^2\./)
                const fromFormat1 = parseShared(
                    await decodeShare(await formatOneLink(campaign)),
                    []
                )
                expectEqualApartFromIds(parseShared(await decodeShare(payload), []), fromFormat1)
            }
        }
    )

    it('share-campaign: the link is at least 30% shorter, the QR code smaller', async () => {
        const [campaign] = campaignsOf('share-campaign')
        if (!campaign) throw new Error('No campaign')
        const format1 = await formatOneLink(campaign)
        const format2 = await encodeShare(campaign)
        // Measured on 2026-12-14: 2,194 characters and 157 modules, then 1,300 and 121.
        expect(format2.length).toBeLessThan(format1.length * 0.7)
        expect(modules(format2)).toBeLessThan(modules(format1))
    })
})
