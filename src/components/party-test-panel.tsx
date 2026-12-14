import { testResult } from '../domain/hero-test'
import { formatPercent } from '../domain/odds'
import {
    heroChance,
    heroResult,
    OUTCOME_PAIR_LABELS,
    OUTCOMES,
    outcomeChances,
    partyOutcome,
    type PartyOutcome
} from '../domain/party-test'
import type { Campaign, PartyTest } from '../types'
import { useSelectHero } from './select-hero'
import { successesText } from './utils'

type Props = {
    campaign: Campaign
    partyTest: PartyTest
    /** "End test": every rune of the party goes back in the bags. */
    onEnd: () => void
}

const OUTCOME_KINDS: PartyOutcome[] = ['success', 'failure']

/**
 * A party test (R p.21): who has drawn and who succeeded, the chance of each hero and of each
 * outcome of the party, then the outcome that applies once every hero has drawn. Each hero row
 * selects that hero.
 */
const PartyTestPanel = ({ campaign, partyTest, onEnd }: Props) => {
    const select = useSelectHero(campaign.id)
    const { test, outcome: pair } = partyTest
    const heroes = partyTest.heroes.flatMap((id) => {
        const hero = campaign.characters.find((character) => character.id === id)
        if (!hero) return []
        const result = heroResult(hero, test)
        return [
            {
                id,
                name: hero.name,
                result,
                chance: heroChance(hero, test),
                successes: result === null ? 0 : testResult(test, hero.bag.drawn).successes
            }
        ]
    })
    const drawnCount = heroes.filter((hero) => hero.result !== null).length
    const chances = outcomeChances(
        pair,
        heroes.map((hero) => hero.chance)
    )
    const outcome = partyOutcome(
        pair,
        heroes.map((hero) => hero.result)
    )
    const done = drawnCount === heroes.length

    return (
        <section className='rune-panel party-test-panel' aria-label='Party test'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Party test {partyTest.number}</span>
                    <h2>
                        {test.type} {test.difficulty}
                    </h2>
                </div>
                <span className='panel-count'>
                    {drawnCount}/{heroes.length} drawn
                </span>
            </div>
            <p className='party-test-pair'>{OUTCOME_PAIR_LABELS[pair]}</p>
            <ul className='party-test-heroes' aria-label='Heroes in the test'>
                {heroes.map((hero) => (
                    <li
                        key={hero.id}
                        className={
                            hero.result === null
                                ? 'is-waiting'
                                : hero.result
                                  ? 'is-success'
                                  : 'is-failure'
                        }
                    >
                        <button
                            type='button'
                            className='party-test-hero'
                            aria-current={
                                hero.id === campaign.activeCharacterId ? 'true' : undefined
                            }
                            title={`Show ${hero.name}`}
                            onClick={() => {
                                select(hero.id)
                            }}
                        >
                            <span className='party-test-name'>{hero.name}</span>
                            <span className='party-test-state'>
                                {hero.result === null ? (
                                    <>
                                        To draw · chance{' '}
                                        <strong>{formatPercent(hero.chance)}</strong>
                                    </>
                                ) : (
                                    <>
                                        {successesText(hero.successes)}:{' '}
                                        <strong>{hero.result ? 'Success' : 'Failure'}</strong>
                                    </>
                                )}
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            {chances && pair !== 'each' && !outcome && (
                <ul className='party-test-chances' aria-label='Chance of each outcome'>
                    {OUTCOME_KINDS.map((kind) => (
                        <li key={kind}>
                            <span>{OUTCOMES[pair][kind]}</span>
                            <strong>{formatPercent(chances[kind])}</strong>
                        </li>
                    ))}
                </ul>
            )}
            <p
                className={`test-result party-test-outcome ${outcome ? `is-${outcome}` : ''}`}
                role='status'
            >
                {pair !== 'each' && outcome ? (
                    <>
                        Outcome: <strong>{OUTCOMES[pair][outcome]}</strong>
                    </>
                ) : done ? (
                    'Every hero has drawn: each hero follows their own result.'
                ) : (
                    `Each hero draws in their own test: ${heroes.length - drawnCount} to draw.`
                )}
            </p>
            <div className='combat-actions'>
                <button
                    type='button'
                    className='button button-quiet'
                    title='Every rune of the heroes of this test goes back in their bags'
                    onClick={onEnd}
                >
                    End test
                </button>
            </div>
        </section>
    )
}

export default PartyTestPanel
