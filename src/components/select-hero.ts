import { useContext } from 'react'
import { AppContext } from '../store/app-context'

/** Selects a hero of the campaign: the play page then shows the board of that hero. */
export const useSelectHero = (campaignId: string) => {
    const [, dispatch] = useContext(AppContext)
    return (characterId: string) => {
        dispatch({ type: 'character/select', campaignId, characterId })
    }
}
