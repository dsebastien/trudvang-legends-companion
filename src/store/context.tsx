import type { PropsWithChildren } from 'react'
import { useEffect, useReducer } from 'react'
import type { AppData } from '../types'
import { AppContext } from './app-context'
import { reducer } from './reducer'
import { loadAppData, saveAppData } from './storage'

type Props = PropsWithChildren<{ initialData?: AppData | undefined }>

export const AppContextProvider = ({ children, initialData }: Props) => {
    const [state, dispatch] = useReducer(reducer, initialData, (data) => data ?? loadAppData())

    useEffect(() => {
        saveAppData(state)
    }, [state])

    return <AppContext.Provider value={[state, dispatch]}>{children}</AppContext.Provider>
}
