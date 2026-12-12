import { createContext, Dispatch } from "react"
import { AppData } from "../types"
import { Action } from "./reducer"

export type AppContextValue = [AppData, Dispatch<Action>]

export const AppContext = createContext<AppContextValue>([{ campaigns: [] }, () => undefined])
