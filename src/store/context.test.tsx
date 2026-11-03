import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useContext } from "react"
import { describe, expect, it, vi } from "vitest"
import { ActionType, CharacterName, RuneType } from "../enums"
import { Character } from "../types"
import { AppContext } from "./app-context"
import { AppContextProvider } from "./context"
import { LS_KEY } from "../k"

const RuneCounter = () => {
	const [state, dispatch] = useContext(AppContext)
	const count = state.characters
		.find((character) => character.name === CharacterName.Lydana)
		?.runes.find((rune) => rune.type === RuneType.Dark)?.count ?? 0

	return (
		<>
			<span data-testid="rune-count">{count}</span>
			<button
				type="button"
				onClick={() => dispatch({
					type: ActionType.AddRune,
					payload: { target: CharacterName.Lydana, type: RuneType.Dark },
				})}
			>
				Add rune
			</button>
			<button
				type="button"
				onClick={() => dispatch({
					type: ActionType.ResetCharacter,
					payload: { target: CharacterName.Lydana },
				})}
			>
				Reset character
			</button>
		</>
	)
}

describe("AppContextProvider persistence", () => {
	it("persists state updates outside the reducer", async () => {
		const user = userEvent.setup()
		const write = vi.spyOn(Storage.prototype, "setItem")
		render(
			<AppContextProvider>
				<RuneCounter />
			</AppContextProvider>,
		)
		const initialCount = Number(screen.getByTestId("rune-count").textContent)
		await user.click(screen.getByRole("button", { name: "Add rune" }))

		await waitFor(() => {
			const serialized = localStorage.getItem(LS_KEY)
			expect(serialized).not.toBeNull()
			if (serialized === null) throw new Error("Rune state was not persisted.")
			const savedCharacters: Character[] = JSON.parse(serialized)
			expect(savedCharacters
				.find((character) => character.name === CharacterName.Lydana)
				?.runes.find((rune) => rune.type === RuneType.Dark)?.count)
				.toBe(initialCount + 1)
		})
		expect(write).toHaveBeenCalledWith(LS_KEY, expect.any(String))
	})

	it("logs storage failures while keeping in-memory updates", async () => {
		const user = userEvent.setup()
		const failure = new Error("Storage is unavailable")
		const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw failure
		})
		const error = vi.spyOn(console, "error").mockImplementation(() => {})
		render(
			<AppContextProvider>
				<RuneCounter />
			</AppContextProvider>,
		)
		const initialCount = Number(screen.getByTestId("rune-count").textContent)

		await user.click(screen.getByRole("button", { name: "Add rune" }))

		expect(screen.getByTestId("rune-count")).toHaveTextContent(String(initialCount + 1))
		await waitFor(() => {
			expect(error).toHaveBeenCalledWith("Could not save rune data.", failure)
		})
		expect(write).toHaveBeenCalled()
	})

	it("resets a character without requiring a rune type", async () => {
		const user = userEvent.setup()
		render(
			<AppContextProvider>
				<RuneCounter />
			</AppContextProvider>,
		)
		const initialCount = Number(screen.getByTestId("rune-count").textContent)

		await user.click(screen.getByRole("button", { name: "Add rune" }))
		expect(screen.getByTestId("rune-count")).toHaveTextContent(String(initialCount + 1))

		await user.click(screen.getByRole("button", { name: "Reset character" }))

		expect(screen.getByTestId("rune-count")).toHaveTextContent(String(initialCount))
	})
})
