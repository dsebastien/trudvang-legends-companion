import { describe, expect, it } from 'vitest'
import html from '../index.html?raw'
import favicon from '../public/favicon.svg?raw'

describe('app favicon', () => {
    it("uses Vite's deployment base path and includes the icon asset", () => {
        expect(html).toContain('href="%BASE_URL%favicon.svg"')
        expect(favicon).toContain('<svg')
    })
})

describe('installable app', () => {
    it('links the web manifest and the touch icon with the base path', () => {
        expect(html).toContain('href="%BASE_URL%manifest.webmanifest"')
        expect(html).toContain('href="%BASE_URL%apple-touch-icon.png"')
    })
})
