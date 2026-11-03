import { render } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { RuneType } from "../enums"
import RuneList from "./rune-list"

describe("RuneList", () => {
	it("renders duplicate runes without React key warnings", () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {})

		const { getAllByRole } = render(
			<RuneList runes={[RuneType.Dark, RuneType.Dark, RuneType.Earth]} size={25} />,
		)

		expect(getAllByRole("img")).toHaveLength(3)
		expect(error).not.toHaveBeenCalled()
	})
})
