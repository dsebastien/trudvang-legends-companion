import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes } from "react-router"
import { describe, expect, it, vi } from "vitest"
import { CharacterName, RuneType } from "../enums"
import { AppContext } from "../store/app-context"
import { Character } from "../types"
import Draw from "./draw"

const renderDraw = (runeCount: number) => {
	const character: Character = {
		name: CharacterName.Lydana,
		slug: "lydana",
		runes: [{ type: RuneType.Dark, count: runeCount }],
	}

	return render(
		<AppContext.Provider value={[{ characters: [character] }, vi.fn()]}>
			<MemoryRouter initialEntries={["/draw/lydana"]}>
				<Routes>
					<Route path="/draw/:char" element={<Draw />} />
				</Routes>
			</MemoryRouter>
		</AppContext.Provider>,
	)
}

const drawnRunes = () => {
	const heading = screen.getByRole("heading", { name: "Drawn Runes" })
	const runeList = heading.closest(".row")?.nextElementSibling
	return within(runeList as HTMLElement).getAllByRole("img", { name: "dark rune" })
}

describe("Draw", () => {
	it("disables Test when fewer than seven runes are available", () => {
		renderDraw(6)

		expect(screen.getByRole("button", { name: "Test" })).toBeDisabled()
	})

	it("draws exactly seven runes for a test", async () => {
		const user = userEvent.setup()
		renderDraw(7)
		vi.spyOn(Math, "random").mockReturnValue(0)

		await user.click(screen.getByRole("button", { name: "Test" }))

		expect(drawnRunes()).toHaveLength(7)
		expect(screen.getByRole("button", { name: "Test" })).toBeDisabled()
	})

	it("caps regular draws at seven runes", async () => {
		const user = userEvent.setup()
		const { container } = renderDraw(20)
		vi.spyOn(Math, "random").mockReturnValue(0)

		const drawButton = screen.getByRole("button", { name: "Draw" })
		await user.click(drawButton)
		await user.click(drawButton)
		await user.click(drawButton)

		expect(drawnRunes()).toHaveLength(7)
		expect(drawButton).toBeDisabled()
		expect(container.querySelectorAll(".opacity-25")).toHaveLength(4)
	})
})
