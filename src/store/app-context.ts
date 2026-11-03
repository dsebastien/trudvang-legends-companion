import { createContext, Dispatch } from "react"
import { Action, State } from "../types"
import getInitialData from "./local-storage"

export const initialState: State = {
	characters: getInitialData(),
}

export const AppContext = createContext<[State, Dispatch<Action>]>([
	initialState,
	() => initialState,
])
