import { render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router"
import { describe, expect, it, vi } from "vitest"
import { CharacterName, RuneType } from "../enums"
import { AppContext } from "../store/app-context"
import { Character } from "../types"
import Edit from "./edit"

describe("Edit", () => {
	it("provides accessible names for rune count controls", () => {
		const character: Character = {
			name: CharacterName.Lydana,
			slug: "lydana",
			runes: [{ type: RuneType.Dark, count: 1 }],
		}

		render(
			<AppContext.Provider value={[{ characters: [character] }, vi.fn()]}>
				<MemoryRouter initialEntries={["/edit/lydana"]}>
					<Routes>
						<Route path="/edit/:char" element={<Edit />} />
					</Routes>
				</MemoryRouter>
			</AppContext.Provider>,
		)

		expect(screen.getByRole("button", { name: "Add Dark rune" })).toBeInTheDocument()
		expect(screen.getByRole("button", { name: "Remove Dark rune" })).toBeInTheDocument()
	})
})
