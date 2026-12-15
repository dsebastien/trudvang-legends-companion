import { useContext, useEffect } from 'react'
import { AppContext } from '../store/app-context'
import type { Campaign, CampaignCharacter, UndoEntry, UndoKind } from '../types'
import { isTyping } from './keyboard'

const UNDO_LABELS: Record<UndoKind, string> = {
    'draw': 'draw',
    'test': 'test',
    'exhaust': 'exhaust',
    'return': 'put back',
    'reset': 'put all back',
    'free': 'free draw',
    'edit': 'bag change',
    'reset-runes': 'bag reset',
    'xp': 'XP',
    'level-up': 'level up',
    'ultimate': 'Ultimate feat',
    'end-adventure': 'end adventure',
    'combat-start': 'start of combat',
    'combat-draw': 'combat draw',
    'combat-move': 'rune move',
    'rune-place': 'rune placement',
    'combat-stop': 'stop drawing',
    'combat-return': 'rune back to the bag',
    'combat-end': 'combat over',
    'combat-victory': 'enemies defeated',
    'combat-resolve': 'start of resolution',
    'exhaust-card': 'exhaust hero card',
    'forced-exhaust': 'forced exhaust',
    'refresh': 'refresh',
    'test-draw': 'test draw',
    'test-redraw': 'exhaust and draw again',
    'test-end': 'end of test',
    'party-test-start': 'start of party test',
    'party-test-end': 'end of party test',
    'feat-pick': 'feat card tap',
    'feat-more': 'one more feat',
    'feat-discard': 'feat card discard',
    'feat-deck-reset': 'feat deck reset',
    'health': 'health',
    'chronicle': 'Chronicle points',
    'hum-tokens': 'Hum tokens',
    'sheik-stance': 'Sheik stance',
    'rot-tokens': 'Rot tokens',
    'thornroot-tokens': 'Thornroot tokens',
    'guard-1-health': 'guard 1 health',
    'guard-2-health': 'guard 2 health',
    'guard-1-state': 'guard 1 refreshed or exhausted',
    'guard-2-state': 'guard 2 refreshed or exhausted',
    'hex-cast': 'Hex cast',
    'hex-consume': 'Hex consume',
    'hex-forecast': 'Hex forecast',
    'hex-strengthen': 'Hex strengthen',
    'hex-use': 'Hex use',
    'hex-round': 'end of round',
    'hex-battlecry': 'Battlecry',
    'max-health': 'max health',
    'hero-setup': 'hero setup',
    'back-in-game': 'back in the game',
    'status-add': 'status token',
    'status-remove': 'status token removal',
    'attack-card': 'enemy attack card',
    'attack-shuffle': 'enemy attack deck shuffle',
    'title-add': 'new Title',
    'title-toggle': 'Title on or off',
    'title-remove': 'Title removal',
    'companion-add': 'new Companion',
    'companion-rename': 'Companion rename',
    'companion-use': 'Companion used',
    'companion-ready': 'Companion ready again',
    'companion-remove': 'Companion removal',
    'item-add': 'new item',
    'item-move': 'item order',
    'item-use': 'item use',
    'item-remove': 'item removal',
    'enemy-kind-add': 'new enemy kind',
    'enemy-kind-edit': 'enemy kind change',
    'enemy-kind-remove': 'enemy kind removal',
    'enemy-damage': 'attack on an enemy',
    'enemy-defeat': 'enemy defeat',
    'enemy-remove': 'enemy removal',
    'enemy-attack': 'enemy attack',
    'enemy-card': 'enemy attack card draw',
    'enemy-map-remove': 'enemy removal from the map'
}

/** The text of the button: a party step names the action, a single step also names its hero. */
const undoLabel = (last: UndoEntry | undefined, owner: CampaignCharacter | undefined): string => {
    if (!last) return 'Undo'
    if (last.group !== undefined) return `Undo ${UNDO_LABELS[last.kind]}`
    return owner ? `Undo ${owner.name}: ${UNDO_LABELS[last.kind]}` : 'Undo'
}

/**
 * Undoes the last rune action of the campaign. Shortcut: U, or Ctrl+Z (Cmd+Z on a Mac). It shows
 * the icon and the word only, so it fits at the end of the hero switcher on a phone; the full
 * label ("Undo Volgr: health") is its accessible name and its title.
 */
const UndoButton = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const last = campaign.undo.at(-1)
    const owner = last
        ? campaign.characters.find((character) => character.id === last.characterId)
        : undefined

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            // A held key repeats its keydown: a held U or Ctrl+Z undoes once.
            if (event.repeat || isTyping(event.target) || event.altKey) return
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

    const label = undoLabel(last, owner)
    return (
        <button
            type='button'
            className='button button-quiet button-small undo-button'
            disabled={!last}
            aria-label={label}
            aria-keyshortcuts='U Control+Z Meta+Z'
            title={label}
            onClick={() => {
                dispatch({ type: 'campaign/undo', campaignId: campaign.id })
            }}
        >
            <span className='undo-icon' aria-hidden='true'>
                ↺
            </span>{' '}
            Undo
        </button>
    )
}

export default UndoButton
