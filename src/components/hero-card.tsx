type Props = {
    exhausted: boolean
    /** A forced exhaust: an effect flips the card, and no rune goes back to the bag. */
    onForcedExhaust: () => void
    onRefresh: () => void
}

/** The side of the hero card: ready or exhausted, with the actions that flip it. */
const HeroCard = ({ exhausted, onForcedExhaust, onRefresh }: Props) => (
    <section className={`hero-card-bar ${exhausted ? 'is-exhausted' : ''}`} aria-label='Hero card'>
        <span className='section-kicker'>Hero card</span>
        <strong className='hero-card-state'>{exhausted ? 'Exhausted' : 'Ready'}</strong>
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
    </section>
)

export default HeroCard
