type Props = {
    exhausted: boolean
    /** A forced exhaust: an effect flips the card, and no rune goes back to the bag. */
    onForcedExhaust: () => void
    onRefresh: () => void
    /**
     * In a combat, the row sits inside the combat panel and each control says when to use it.
     * "Exhaust hero card" shows in planning only: undefined hides it.
     */
    combat?: {
        exhaust?: { enabled: boolean; onClick: () => void } | undefined
    }
}

export const EXHAUST_LINE =
    'Exhaust hero card: your choice, the last runes drawn go back to the bag (R p.19).'
export const FORCED_EXHAUST_LINE =
    'Forced exhaust: when an effect exhausts the hero, no rune goes back.'

/** The side of the hero card: ready or exhausted, with the actions that flip it. */
const HeroCard = ({ exhausted, onForcedExhaust, onRefresh, combat }: Props) => (
    <section
        className={`hero-card-bar ${exhausted ? 'is-exhausted' : ''}${combat ? ' in-combat' : ''}`}
        aria-label='Hero card'
    >
        <span className='section-kicker'>Hero card</span>
        <strong className='hero-card-state'>{exhausted ? 'Exhausted' : 'Ready'}</strong>
        {combat?.exhaust && (
            <div className='hero-card-control'>
                <button
                    type='button'
                    className='button button-quiet'
                    disabled={!combat.exhaust.enabled}
                    onClick={combat.exhaust.onClick}
                    title='Shortcut: E. The hero card flips and the last runes drawn go back to the bag'
                >
                    <span aria-hidden='true'>↶</span> Exhaust hero card
                </button>
                <p className='hero-card-line'>{EXHAUST_LINE}</p>
            </div>
        )}
        <div className='hero-card-control'>
            {exhausted ? (
                <button
                    type='button'
                    className='button button-secondary button-small'
                    title='A refresh effect flips the hero card back'
                    onClick={onRefresh}
                >
                    Refresh
                </button>
            ) : (
                <button
                    type='button'
                    className='button button-quiet button-small'
                    title='An effect exhausts the hero card: it flips, and no rune goes back to the bag'
                    onClick={onForcedExhaust}
                >
                    Forced exhaust
                </button>
            )}
            {combat && !exhausted && <p className='hero-card-line'>{FORCED_EXHAUST_LINE}</p>}
        </div>
    </section>
)

export default HeroCard
