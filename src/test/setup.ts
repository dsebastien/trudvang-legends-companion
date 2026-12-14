import { cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

afterEach(cleanup)

// jsdom lays out nothing, so it has no scrollIntoView: a no-op, that a test can spy on.
Element.prototype.scrollIntoView = function scrollIntoView() {
    // Nothing to scroll in jsdom.
}

// jsdom has no matchMedia either: no media query matches, unless a test says otherwise.
window.matchMedia = (query: string) =>
    ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false
    }) as unknown as MediaQueryList
