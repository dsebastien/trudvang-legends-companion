import { useMemo } from 'react'
import { PARTY_SIZES, heroesWithData, partyCombos, type PartySize } from '../domain/hero-combos'
import type { HeroRow } from '../domain/hero-stats'
import ClassIcon from './class-icon'

/** The Party combos of the Heroes page: the top parties of 2, 3 and 4 players. */
const HeroCombos = ({ rows }: { rows: readonly HeroRow[] }) => {
    // One computation for each level and box filter: `rows` changes only with those.
    const combos = useMemo(() => partyCombos(rows), [rows])
    const available = heroesWithData(rows)
    return (
        <section className='rune-panel heroes-combos' aria-labelledby='heroes-combos-title'>
            <h2 id='heroes-combos-title'>Party combos</h2>
            <p className='heroes-note'>
                Parties from the heroes of the boxes that are on. No 2 heroes share a class, and
                every party has a damage hero and a defense or support hero. They rank by the count
                of main rune types (the largest share of the starting bag that is not Dark), then
                the count of roles, then the sum of the overall scores. A help, not a rule of the
                game.
            </p>
            <p className='heroes-note'>
                A hero shows in 2 parties of a size at most, so you see different options.
            </p>
            {PARTY_SIZES.map((size: PartySize) => {
                const parties = combos[size]
                return (
                    <div key={size} className='heroes-combos-size'>
                        <h3>{size} players</h3>
                        {available < size ? (
                            <p className='heroes-note'>
                                Turn on more boxes: {size} heroes are needed, {available} shown.
                            </p>
                        ) : parties.length === 0 ? (
                            <p className='heroes-note'>
                                No legal party of {size} among the heroes shown.
                            </p>
                        ) : (
                            <ol className='heroes-parties'>
                                {parties.map((party) => (
                                    <li key={party.heroes.map((hero) => hero.name).join('|')}>
                                        <span className='heroes-party-heroes'>
                                            {party.heroes.map((hero) => (
                                                <span key={hero.name} className='heroes-class'>
                                                    {hero.heroClass ? (
                                                        <ClassIcon
                                                            heroClass={hero.heroClass}
                                                            size={20}
                                                        />
                                                    ) : null}
                                                    {hero.name}
                                                </span>
                                            ))}
                                        </span>
                                        <span className='heroes-party-reason'>{party.reason}</span>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                )
            })}
        </section>
    )
}

export default HeroCombos
