import { describe, expect, it } from "vitest"
import { RuneType } from "../enums"
import { groupRunes } from "./utils"

describe("groupRunes", () => {
	it("counts each rune type and initializes absent types to zero", () => {
		expect(groupRunes([
			RuneType.Fire,
			RuneType.Dark,
			RuneType.Fire,
			RuneType.Water,
		])).toEqual({
			[RuneType.Wild]: 0,
			[RuneType.Earth]: 0,
			[RuneType.Fire]: 2,
			[RuneType.Water]: 1,
			[RuneType.Wind]: 0,
			[RuneType.Dark]: 1,
		})
	})

	it("returns zero counts for an empty list", () => {
		expect(groupRunes([])).toEqual({
			[RuneType.Wild]: 0,
			[RuneType.Earth]: 0,
			[RuneType.Fire]: 0,
			[RuneType.Water]: 0,
			[RuneType.Wind]: 0,
			[RuneType.Dark]: 0,
		})
	})
})
