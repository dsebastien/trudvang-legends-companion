import { useContext, useState } from 'react'
import { isUntouchedAttackDeck } from '../domain/attack-deck'
import { canEndAdventure } from '../domain/bag-contents'
import { isFullFeatDeck } from '../domain/feat-deck'
import { hasUsedCompanion } from '../domain/companions'
import { canResetTracks } from '../domain/health'
import { canRestoreGuards, hasGuards } from '../domain/guards'
import { canRestoreHexes, hasHexes } from '../domain/hexes'
import { hasHumTokens } from '../domain/hum-tokens'
import { DEFAULT_SHEIK_STANCE, hasSheikStance } from '../domain/sheik-stance'
import { hasRotTokens } from '../domain/rot-tokens'
import { AppContext } from '../store/app-context'
import type { Campaign } from '../types'

/**
 * Ends the adventure for the whole party: every gained rune leaves the bags, every rune goes back
 * in the bag, health goes back to the max, Chronicle points to 0, every status token leaves, and
 * every enemy still on the map goes back to the box (R p.33). The Hum tokens of Vorkal go to 0
 * (DW p.4). The guards of a Warlord come back to 5 health, refreshed: the reading of the owner, as
 * WL p.4 does not say. The Hexes of a Warlock go back to the pool, face down: the same reading.
 * It asks for a confirmation first.
 */
const EndAdventure = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)
    // A gained rune, a rune on the table, a feat card out of the deck, health lost,
    // Chronicle points, a status token, a Hum token, a guard hurt or exhausted, a revealed enemy
    // attack card or an enemy on the map.
    const hasWork =
        campaign.characters.some(
            (hero) =>
                canEndAdventure(hero) ||
                !isFullFeatDeck(hero.featDeck, hero.progress) ||
                canResetTracks(hero) ||
                hero.statuses.length > 0 ||
                hero.humTokens > 0 ||
                hero.sheikStance !== DEFAULT_SHEIK_STANCE ||
                hero.rotTokens > 0 ||
                hero.thornrootTokens > 0 ||
                hasUsedCompanion(hero) ||
                canRestoreGuards(hero) ||
                canRestoreHexes(hero)
        ) ||
        !isUntouchedAttackDeck(campaign.attackDeck) ||
        campaign.enemiesOnMap.length > 0
    // The Hum tokens of Vorkal are named only for a party with him.
    const hum = campaign.characters.some(hasHumTokens) ? ' and Hum tokens' : ''
    const noHum = hum ? ', no Hum token' : ''
    // The Sheik stance of Dora is named only for a party with her.
    const sheik = campaign.characters.some(hasSheikStance) ? ', Sheik back on Vulnerable' : ''
    // The Rot tokens of Yrvvi are named only for a party with her.
    const rot = campaign.characters.some(hasRotTokens) ? ' and Rot tokens' : ''
    const noRot = rot ? ', no Rot token' : ''
    const tokens = `${hum}${rot}`
    // The guards are named only for a party with a Warlord, or with hidden guards to bring back.
    const guards = campaign.characters.some((hero) => hasGuards(hero) || canRestoreGuards(hero))
        ? ', the guards back to 5 health and refreshed'
        : ''
    // The Companions are named only for a party that has some.
    const companions = campaign.characters.some((hero) => hero.companions.length > 0)
        ? ', every Companion ready again'
        : ''
    const noUsed = companions ? ', no Companion used' : ''
    // The Hexes are named only for a party with a Warlock, or with hidden Hexes to bring back.
    const hexes = campaign.characters.some((hero) => hasHexes(hero) || canRestoreHexes(hero))
        ? ', every Hex back in the pool'
        : ''
    const noHex = hexes ? ', no Hex on the card' : ''
    // The Thornroot tokens are named only when a hero holds some.
    const thornroot = campaign.characters.some((hero) => hero.thornrootTokens > 0)
        ? ', every Thornroot token back in the box'
        : ''
    const noSheik = sheik ? ', Sheik on Vulnerable' : ''
    const noGuard = guards ? ', no guard hurt or exhausted' : ''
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
                              ? `Remove every gained rune, put every rune back in the bag and every feat card back in the deck, health back to the max, Chronicle points${tokens} to 0${sheik}${guards}${companions}${hexes}${thornroot}, every status token away, the enemy attack deck shuffled and every enemy still on the map back in the box`
                              : `No gained rune, no rune on the table, no feat card out of the deck, no health lost, no Chronicle point${noHum}${noRot}${noSheik}${noGuard}${noUsed}${noHex}, no status token, no enemy attack card revealed and no enemy on the map`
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
                back in the bag, every feat card goes back in the feat deck, health goes back to the
                max, Chronicle points{tokens} to 0{sheik}
                {guards}
                {companions}
                {hexes}
                {thornroot}, every status token leaves the track, the enemy attack deck is shuffled,
                and every enemy still on the map goes back to the box.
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
