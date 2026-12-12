import { describe, expect, it } from 'vitest'
import html from '../index.html?raw'
import favicon from '../public/favicon.svg?raw'

describe('app favicon', () => {
    it("uses Vite's deployment base path and includes the icon asset", () => {
        expect(html).toContain('href="%BASE_URL%favicon.svg"')
        expect(favicon).toContain('<svg')
    })
})
