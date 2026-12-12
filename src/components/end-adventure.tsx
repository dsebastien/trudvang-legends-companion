import { useContext, useState } from 'react'
import { canEndAdventure } from '../domain/bag-contents'
import { AppContext } from '../store/app-context'
import type { Campaign } from '../types'

/**
 * Ends the adventure for the whole party: every gained rune leaves the bags and every rune
 * goes back in the bag. It asks for a confirmation first.
 */
const EndAdventure = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)
    const hasWork = campaign.characters.some(canEndAdventure)

    if (!confirming)
        return (
            <button
                type='button'
                className='button button-quiet button-small'
                disabled={!hasWork}
                title={
                    hasWork
                        ? 'Remove every gained rune and put every rune back in the bag'
                        : 'No gained rune and no rune on the table'
                }
                onClick={() => {
                    setConfirming(true)
                }}
            >
                End adventure
            </button>
        )

    return (
        <div className='end-adventure-confirm' role='group' aria-label='End the adventure'>
            <p>
                End the adventure? Every gained rune leaves the bags of the party, and every rune
                goes back in the bag.
            </p>
            <div className='toolbar'>
                <button
                    type='button'
                    className='button button-danger button-small'
                    onClick={() => {
                        dispatch({ type: 'campaign/end-adventure', campaignId: campaign.id })
                        setConfirming(false)
                    }}
                >
                    Confirm end adventure
                </button>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    onClick={() => {
                        setConfirming(false)
                    }}
                >
                    Keep playing
                </button>
            </div>
        </div>
    )
}

export default EndAdventure
