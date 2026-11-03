import { describe, expect, it } from "vitest"
import html from "../index.html?raw"

describe("external assets", () => {
	it("does not load unused Bootstrap JavaScript", () => {
		expect(html).not.toMatch(/<script[^>]+bootstrap/i)
	})

	it("protects the external Bootstrap Icons stylesheet with SRI", () => {
		const iconsLink = html.match(/<link[^>]+bootstrap-icons[^>]+>/i)?.[0]

		expect(iconsLink).toBeDefined()
		expect(iconsLink).toMatch(/integrity="sha384-[^"]+"/)
		expect(iconsLink).toContain('crossorigin="anonymous"')
	})
})
