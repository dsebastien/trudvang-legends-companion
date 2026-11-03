import { DEFAULT_CHARACTERS, LS_KEY } from "../k"
import { RuneType } from "../enums"
import { Character } from "../types"

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null

const isRuneType = (value: unknown): value is RuneType =>
	typeof value === "string" && Object.values(RuneType).some((type) => type === value)

const getDefaultCharacters = (): Character[] =>
	DEFAULT_CHARACTERS.map((character) => ({
		...character,
		runes: character.runes.map((rune) => ({ ...rune })),
	}))

const parseCharacters = (value: unknown): Character[] => {
	if (!Array.isArray(value) || value.length !== DEFAULT_CHARACTERS.length) {
		throw new Error("Saved rune data must contain every character.")
	}

	const savedCharacters = new Map<string, Record<string, unknown>>()
	for (const character of value) {
		if (!isRecord(character) || typeof character.name !== "string" || savedCharacters.has(character.name)) {
			throw new Error("Saved rune data contains an invalid or duplicate character.")
		}
		savedCharacters.set(character.name, character)
	}

	return DEFAULT_CHARACTERS.map((defaultCharacter) => {
		const savedCharacter = savedCharacters.get(defaultCharacter.name)
		if (
			!savedCharacter
			|| savedCharacter.slug !== defaultCharacter.slug
			|| !Array.isArray(savedCharacter.runes)
			|| savedCharacter.runes.length !== defaultCharacter.runes.length
		) {
			throw new Error(`Saved rune data for ${defaultCharacter.name} is invalid.`)
		}

		const counts = new Map<RuneType, number>()
		for (const rune of savedCharacter.runes) {
			if (
				!isRecord(rune)
				|| !isRuneType(rune.type)
				|| typeof rune.count !== "number"
				|| !Number.isSafeInteger(rune.count)
				|| rune.count < 0
				|| counts.has(rune.type)
			) {
				throw new Error(`Saved rune data for ${defaultCharacter.name} contains an invalid rune.`)
			}
			counts.set(rune.type, rune.count)
		}

		return {
			...defaultCharacter,
			runes: defaultCharacter.runes.map((rune) => {
				const count = counts.get(rune.type)
				if (count === undefined) {
					throw new Error(`Saved rune data for ${defaultCharacter.name} is missing ${rune.type}.`)
				}
				return { ...rune, count }
			}),
		}
	})
}

const getInitialData = (): Character[] => {
	let existingData: string | null
	try {
		existingData = localStorage.getItem(LS_KEY)
	} catch (error) {
		console.error("Could not read saved rune data; using defaults.", error)
		return getDefaultCharacters()
	}

	if (existingData !== null) {
		try {
			const parsedData: unknown = JSON.parse(existingData)
			return parseCharacters(parsedData)
		} catch (error) {
			console.error("Saved rune data is invalid; resetting to defaults.", error)
		}
	}

	const defaults = getDefaultCharacters()
	try {
		localStorage.setItem(LS_KEY, JSON.stringify(defaults))
	} catch (error) {
		console.error("Could not save default rune data.", error)
	}
	return defaults
}

export default getInitialData
