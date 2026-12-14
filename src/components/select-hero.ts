import { useContext } from 'react'
import { AppContext } from '../store/app-context'

/** The id of the tab of a hero in the hero switcher. */
export const heroTabId = (characterId: string): string => `hero-tab-${characterId}`

/**
 * Selects a hero of the campaign: the play page then shows the board of that hero. The board of
 * the hero shown before goes away with the control that was tapped, so the focus moves to the tab
 * of the hero in the switcher, which stays.
 */
export const useSelectHero = (campaignId: string) => {
    const [, dispatch] = useContext(AppContext)
    return (characterId: string) => {
        dispatch({ type: 'character/select', campaignId, characterId })
        document.getElementById(heroTabId(characterId))?.focus({ preventScroll: true })
    }
}
