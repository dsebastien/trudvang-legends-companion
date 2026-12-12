import { useContext, useState } from 'react'
import { canEndAdventure } from '../domain/bag-contents'
import { isFullFeatDeck } from '../domain/feat-deck'
import { AppContext } from '../store/app-context'
import type { Campaign } from '../types'

/**
 * Ends the adventure for the whole party: every gained rune leaves the bags and every rune
 * goes back in the bag. It asks for a confirmation first.
 */
const EndAdventure = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)
    // A gained rune, a rune on the table, or a feat card out of the deck.
    const hasWork = campaign.characters.some(
        (hero) => canEndAdventure(hero) || !isFullFeatDeck(hero.featDeck, hero.progress)
    )
    // The end of an adventure would break the planning of a combat.
    const inCombat = campaign.combats.length > 0
    const lock = campaign.combats.length > 1 ? 'End every combat first' : 'End the combat first'

    if (!confirming || inCombat)
        return (
            <>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    disabled={!hasWork || inCombat}
                    aria-describedby={inCombat ? 'end-adventure-lock' : undefined}
                    title={
                        inCombat
                            ? lock
                            : hasWork
                              ? 'Remove every gained rune, put every rune back in the bag and every feat card back in the deck'
                              : 'No gained rune, no rune on the table and no feat card out of the deck'
                    }
                    onClick={() => {
                        setConfirming(true)
                    }}
                >
                    End adventure
                </button>
                {inCombat && (
                    <span id='end-adventure-lock' className='lock-note'>
                        {lock}
                    </span>
                )}
            </>
        )

    return (
        <div className='end-adventure-confirm' role='group' aria-label='End the adventure'>
            <p>
                End the adventure? Every gained rune leaves the bags of the party, every rune goes
                back in the bag, and every feat card goes back in the feat deck.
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
