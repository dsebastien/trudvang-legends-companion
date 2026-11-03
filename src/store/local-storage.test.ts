import { beforeEach, describe, expect, it, vi } from "vitest"
import { DEFAULT_CHARACTERS, LS_KEY } from "../k"
import getInitialData from "./local-storage"

describe("getInitialData", () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it("initializes storage with defaults when no data exists", () => {
		expect(getInitialData()).toEqual(DEFAULT_CHARACTERS)
		expect(localStorage.getItem(LS_KEY)).toBe(JSON.stringify(DEFAULT_CHARACTERS))
	})

	it("preserves valid saved rune counts", () => {
		const savedCharacters = DEFAULT_CHARACTERS.map((character, index) =>
			index === 0
				? {
					...character,
					runes: character.runes.map((rune) => (
						rune.type === character.runes[0].type ? { ...rune, count: 8 } : rune
					)),
				}
				: character,
		)
		localStorage.setItem(LS_KEY, JSON.stringify(savedCharacters))

		expect(getInitialData()).toEqual(savedCharacters)
	})

	it("logs malformed data, resets it, and returns defaults", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {})
		localStorage.setItem(LS_KEY, "{invalid json")

		expect(getInitialData()).toEqual(DEFAULT_CHARACTERS)
		expect(error).toHaveBeenCalledWith(
			"Saved rune data is invalid; resetting to defaults.",
			expect.any(SyntaxError),
		)
		expect(localStorage.getItem(LS_KEY)).toBe(JSON.stringify(DEFAULT_CHARACTERS))
	})

	it("rejects invalid counts in otherwise parseable data", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {})
		const invalidData = DEFAULT_CHARACTERS.map((character, index) =>
			index === 0
				? {
					...character,
					runes: character.runes.map((rune) => ({ ...rune, count: -1 })),
				}
				: character,
		)
		localStorage.setItem(LS_KEY, JSON.stringify(invalidData))

		expect(getInitialData()).toEqual(DEFAULT_CHARACTERS)
		expect(error).toHaveBeenCalledWith(
			"Saved rune data is invalid; resetting to defaults.",
			expect.any(Error),
		)
	})
})
