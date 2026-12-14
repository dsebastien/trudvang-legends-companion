import { afterEach, describe, expect, it, vi } from 'vitest'
import { smallText } from './in-page.ts'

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
