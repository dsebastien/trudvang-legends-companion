import { useContext, useEffect } from 'react'
import { AppContext } from '../store/app-context'
import type { Campaign, UndoKind } from '../types'
import { isTyping } from './keyboard'

const UNDO_LABELS: Record<UndoKind, string> = {
    'draw': 'draw',
    'test': 'test',
    'exhaust': 'exhaust',
    'return': 'put back',
    'reset': 'put all back',
    'edit': 'bag change',
    'reset-runes': 'bag reset',
    'xp': 'XP',
    'level-up': 'level up',
    'ultimate': 'Ultimate feat'
}

/** Undoes the last rune action of the campaign. Shortcut: U, or Ctrl+Z (Cmd+Z on a Mac). */
const UndoButton = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const last = campaign.undo.at(-1)
    const owner = last
        ? campaign.characters.find((character) => character.id === last.characterId)
        : undefined

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (isTyping(event.target) || event.altKey) return
            const key = event.key.toLowerCase()
            const isUndo =
                (key === 'z' && (event.ctrlKey || event.metaKey) && !event.shiftKey) ||
                (key === 'u' && !event.ctrlKey && !event.metaKey)
            if (!isUndo) return
            event.preventDefault()
            dispatch({ type: 'campaign/undo', campaignId: campaign.id })
        }
        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('keydown', onKey)
        }
    }, [campaign.id, dispatch])

    return (
        <button
            type='button'
            className='button button-quiet button-small undo-button'
            disabled={!last}
            title='Shortcut: U or Ctrl+Z'
            onClick={() => {
                dispatch({ type: 'campaign/undo', campaignId: campaign.id })
            }}
        >
            <span aria-hidden='true'>↺</span>{' '}
            {last && owner ? `Undo ${owner.name}: ${UNDO_LABELS[last.kind]}` : 'Undo'}
        </button>
    )
}

export default UndoButton
