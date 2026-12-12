import type { Dispatch } from "react";
import { createContext } from "react"
import type { AppData } from "../types"
import type { Action } from "./reducer"

export type AppContextValue = [AppData, Dispatch<Action>]

export const AppContext = createContext<AppContextValue>([{ campaigns: [] }, () => undefined])
