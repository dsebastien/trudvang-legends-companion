import { useContext, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { discardedBy, PERMANENT_STATUSES, STATUS_ASPECTS, STATUS_SLOTS } from '../domain/statuses'
import { AppContext } from '../store/app-context'
import type { CampaignCharacter, StatusSide, StatusToken } from '../types'
import { statusText } from './status-text'

type Props = {
    campaignId: string
    character: CampaignCharacter
}

const SIDE_TEXT: Record<StatusSide, string> = {
    positive: 'Positive, at 3 runes or fewer',
    negative: 'Negative, at 5 runes'
}

/** When the permanent status of each side triggers: the Miss track at Start resolution (R p.20). */
const PERMANENT_TRIGGER: Record<StatusSide, string> = {
    positive: 'at 3 runes or fewer on the Miss track',
    negative: 'at 5 runes on the Miss track'
}

/**
 * The status track of the hero dashboard (R p.20): the 2 permanent statuses, with the Miss track
 * count that triggers each one, and the 3 slots of status tokens. "Add status" puts a token in
 * the leftmost slot; each token has a remove button.
 */
const StatusPanel = ({ campaignId, character }: Props) => {
    const [, dispatch] = useContext(AppContext)
    const ids = { campaignId, characterId: character.id }
    const track = character.statuses
    const [picking, setPicking] = useState(false)
    // The last change, for the players and for screen readers: what went in, what left.
    const [news, setNews] = useState('')
    const toggle = useRef<HTMLButtonElement>(null)
    const firstChoice = useRef<HTMLButtonElement>(null)
    const removes = useRef<(HTMLButtonElement | null)[]>([])
    // The element to focus after the next render: the picker opens or closes, or a token leaves.
    const focusNext = useRef<'choice' | 'toggle' | number | null>(null)

    useEffect(() => {
        const next = focusNext.current
        if (next === null) return
        focusNext.current = null
        if (next === 'choice') firstChoice.current?.focus()
        else if (next === 'toggle') toggle.current?.focus()
        // A token left: the token that took its slot, the one before, or else Add status, or the
        // first choice when the picker is open.
        else
            (
                removes.current[next] ??
                removes.current[next - 1] ??
                toggle.current ??
                firstChoice.current
            )?.focus()
    })

    const discarded = discardedBy(track)

    const add = (token: StatusToken) => {
        dispatch({ type: 'character/status-add', ...ids, token })
        setNews(
            discarded
                ? `${statusText(token)} added, ${statusText(discarded)} discarded`
                : `${statusText(token)} added`
        )
        setPicking(false)
        focusNext.current = 'toggle'
    }

    const remove = (index: number) => {
        const token = track[index]
        if (!token) return
        dispatch({ type: 'character/status-remove', ...ids, index })
        setNews(`${statusText(token)} removed`)
        focusNext.current = index
    }

    const onPickerKey = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        setPicking(false)
        focusNext.current = 'toggle'
    }

    return (
        <section className='hero-statuses' aria-label='Statuses'>
            <span className='section-kicker'>Statuses</span>
            <div className='status-permanent'>
                <p className='status-permanent-label'>
                    Always on the dashboard, at Start resolution:
                </p>
                <ul className='status-permanent-list' aria-label='Permanent statuses'>
                    {(['positive', 'negative'] as const).map((side) => (
                        <li
                            key={side}
                            className={`status-permanent-item is-${side}`}
                            title='Permanent status of the hero dashboard'
                        >
                            <span className='status-permanent-effect'>
                                {statusText(PERMANENT_STATUSES[side])}
                            </span>{' '}
                            <span className='status-permanent-when'>{PERMANENT_TRIGGER[side]}</span>
                        </li>
                    ))}
                </ul>
            </div>
            <div className='status-row'>
                <ol className='status-slots' aria-label='Status track'>
                    {Array.from({ length: STATUS_SLOTS }, (_, index) => {
                        const token = track[index]
                        return (
                            <li key={index} className='status-slot'>
                                {token ? (
                                    <>
                                        <span className={`status-token is-${token.side}`}>
                                            {statusText(token)}
                                        </span>
                                        <button
                                            ref={(element) => {
                                                removes.current[index] = element
                                            }}
                                            type='button'
                                            className='status-remove'
                                            aria-label={`Remove ${statusText(token)}`}
                                            title='Remove this token'
                                            onClick={() => {
                                                remove(index)
                                            }}
                                        >
                                            <span aria-hidden='true'>×</span>
                                        </button>
                                    </>
                                ) : (
                                    <span className='status-empty'>Empty</span>
                                )}
                            </li>
                        )
                    })}
                </ol>
                {!picking && (
                    <button
                        ref={toggle}
                        type='button'
                        className='button button-secondary button-small'
                        onClick={() => {
                            setPicking(true)
                            focusNext.current = 'choice'
                        }}
                    >
                        Add status
                    </button>
                )}
            </div>
            {picking && (
                <div
                    className='status-picker'
                    role='group'
                    aria-label='Add status'
                    onKeyDown={onPickerKey}
                >
                    {discarded && (
                        <p className='status-picker-note'>
                            The track is full: {statusText(discarded)} leaves the track.
                        </p>
                    )}
                    {(['positive', 'negative'] as const).map((side) => (
                        <div
                            key={side}
                            className={`status-choices is-${side}`}
                            role='group'
                            aria-label={SIDE_TEXT[side]}
                        >
                            {STATUS_ASPECTS.map((aspect) => {
                                const token: StatusToken = { aspect, side }
                                return (
                                    <button
                                        key={aspect}
                                        ref={
                                            side === 'positive' && aspect === 'health'
                                                ? firstChoice
                                                : undefined
                                        }
                                        type='button'
                                        className={`status-choice is-${side}`}
                                        onClick={() => {
                                            add(token)
                                        }}
                                    >
                                        {statusText(token)}
                                    </button>
                                )
                            })}
                        </div>
                    ))}
                    <button
                        type='button'
                        className='button button-quiet button-small'
                        onClick={() => {
                            setPicking(false)
                            focusNext.current = 'toggle'
                        }}
                    >
                        Cancel
                    </button>
                </div>
            )}
            <p className='status-news' aria-live='polite'>
                {news}
            </p>
        </section>
    )
}

export default StatusPanel
