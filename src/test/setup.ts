import { cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

afterEach(cleanup)

// jsdom lays out nothing, so it has no scrollIntoView: a no-op, that a test can spy on.
Element.prototype.scrollIntoView = function scrollIntoView() {
    // Nothing to scroll in jsdom.
}
