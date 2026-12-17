import { afterEach, describe, expect, it, vi } from 'vitest'
import { smallTargets, smallText } from './in-page.ts'

/** Gives every element a box of 100 x 20 px, except those in `hidden`: jsdom draws nothing. */
const layOut = (hidden: Element[] = []) => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element
    ) {
        const size = hidden.includes(this) ? 0 : 1
        return new DOMRect(0, 0, 100 * size, 20 * size)
    })
}

afterEach(() => {
    document.body.innerHTML = ''
})

describe('smallText', () => {
    it('lists the visible text under the floor, with its size, once per element', () => {
        document.body.innerHTML = `
            <main>
                <p style="font-size: 16px">Body text</p>
                <span class="stat-label is-small" style="font-size: 8.8px">In bag <b style="font-size: 11px">5</b> runes</span>
                <strong style="font-size: 9px">Next rune</strong>
                <em style="font-size: 10.99px">Almost</em>
                <i style="font-size: 11px">At the floor</i>
            </main>`
        layOut()
        const found = smallText.call(document.body, 11)
        expect(found).toEqual([
            { element: 'span.stat-label.is-small "In bag 5 runes"', size: 8.8 },
            { element: 'strong "Next rune"', size: 9 },
            { element: 'em "Almost"', size: 10.99 }
        ])
    })

    it('skips white space, hidden text and empty boxes', () => {
        document.body.innerHTML = `
            <div style="font-size: 8px">   </div>
            <div style="font-size: 8px; visibility: hidden">Hidden</div>
            <div id="gone" style="font-size: 8px">No box</div>
            <script style="font-size: 8px">const code = 1</script>`
        layOut([document.getElementById('gone') as Element])
        expect(smallText.call(document.body, 11)).toEqual([])
    })
})

describe('smallTargets', () => {
    type After = { top: string; left: string; transform: string; pointerEvents?: string }
    /** A control of 60 x 28 px at 0,0, and the ::after box of `after` for the control "Hit". */
    const listed = (after: After | null) => {
        document.body.innerHTML = `
            <main>
                <button id="small">Small</button>
                <button id="hit">Hit</button>
            </main>`
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
            () => new DOMRect(0, 0, 60, 28)
        )
        const hit = document.getElementById('hit')
        vi.spyOn(window, 'getComputedStyle').mockImplementation(((
            element: Element,
            pseudo?: string | null
        ) => {
            const area = pseudo === '::after' && element === hit && after !== null
            return {
                visibility: 'visible',
                content: area ? '""' : 'none',
                position: area ? 'absolute' : 'relative',
                width: area ? '60px' : 'auto',
                height: area ? '44px' : 'auto',
                top: area ? after.top : 'auto',
                left: area ? after.left : 'auto',
                transform: area ? after.transform : 'none',
                pointerEvents: area ? (after.pointerEvents ?? 'auto') : 'auto',
                borderTopWidth: '0px',
                borderLeftWidth: '0px'
            }
        }) as unknown as typeof getComputedStyle)
        return smallTargets.call(document.body, 44).map((item) => item.element)
    }

    it('counts the hit area of a small control: an ::after box around it, floor size', () => {
        // Centered: top 50% and left 50% of 60 x 28, moved back by half of 60 x 44.
        expect(
            listed({ top: '14px', left: '30px', transform: 'matrix(1, 0, 0, 1, -30, -22)' })
        ).toEqual(['button "Small"'])
    })

    it('ignores an ::after box that does not contain the control', () => {
        expect(
            listed({ top: '14px', left: '30px', transform: 'matrix(1, 0, 0, 1, -10, -22)' })
        ).toEqual(['button "Small"', 'button "Hit"'])
        expect(
            listed({ top: '40px', left: '30px', transform: 'matrix(1, 0, 0, 1, -30, -22)' })
        ).toEqual(['button "Small"', 'button "Hit"'])
    })

    it('ignores an ::after box that lets the taps through', () => {
        expect(
            listed({
                top: '14px',
                left: '30px',
                transform: 'matrix(1, 0, 0, 1, -30, -22)',
                pointerEvents: 'none'
            })
        ).toEqual(['button "Small"', 'button "Hit"'])
    })
})
