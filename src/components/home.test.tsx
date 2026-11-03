import { render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it, vi } from "vitest"
import { RuneType, CharacterName } from "../enums"
import { AppContext } from "../store/app-context"
import { Character } from "../types"
import Home from "./home"

const character: Character = {
	name: CharacterName.Lydana,
	slug: "lydana",
	runes: [
		{ type: RuneType.Dark, count: 2 },
		{ type: RuneType.Fire, count: 1 },
	],
}

describe("Home", () => {
	it("links each character to its draw page and shows rune counts", () => {
		render(
			<AppContext.Provider value={[{ characters: [character] }, vi.fn()]}>
				<MemoryRouter>
					<Home />
				</MemoryRouter>
			</AppContext.Provider>,
		)

		const characterItem = screen.getByRole("listitem")
		expect(within(characterItem).getByRole("link", { name: "Lydana" }))
			.toHaveAttribute("href", "/draw/lydana")
		expect(within(characterItem).getByAltText("dark rune")).toBeInTheDocument()
		expect(within(characterItem).getByText("2")).toBeInTheDocument()
	})
})
