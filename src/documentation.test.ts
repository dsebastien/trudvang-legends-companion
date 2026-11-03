import { describe, expect, it } from "vitest"
import packageJson from "../package.json?raw"
import readme from "../README.md?raw"

const scripts = (JSON.parse(packageJson) as {
	scripts: Record<string, string>
}).scripts

describe("README", () => {
	it.each([
		["npm run dev", "dev"],
		["npm test", "test"],
		["npm run lint", "lint"],
		["npm run build", "build"],
		["npm run preview", "preview"],
		["npm run deploy", "deploy"],
	])("documents the %s command", (command, scriptName) => {
		expect(readme).toContain(command)
		expect(scripts[scriptName]).toBeDefined()
	})
})
