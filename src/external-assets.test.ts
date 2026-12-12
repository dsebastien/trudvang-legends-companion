import { describe, expect, it } from 'vitest'
import html from '../index.html?raw'

describe('external assets', () => {
    it('does not depend on external Bootstrap assets', () => {
        expect(html).not.toMatch(/bootstrap/i)
    })
})
