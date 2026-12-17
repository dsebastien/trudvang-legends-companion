import { useState } from 'react'
import type { RuneType } from '../enums'
import { formatPercent, runeOdds } from '../domain/odds'
import DisplayedRune from './displayed-rune'
import FoldHeading from './fold-heading'
import { ODDS_OPEN_KEY } from './fold-keys'
import TargetOdds from './target-odds'
import { useDeviceFlag } from './use-device-flag'

const DRAW_CHOICES = [1, 2, 3, 7]

const Bar = ({ value }: { value: number }) => (
    <span className='odds-bar' aria-hidden='true'>
        <span style={{ width: `${Math.round(value * 100)}%` }} />
    </span>
)

const OddsPanel = ({ inBag, defaultDraws }: { inBag: RuneType[]; defaultDraws: number }) => {
    const [open, setOpen] = useDeviceFlag(ODDS_OPEN_KEY, false)
    const [draws, setDraws] = useState(defaultDraws > 0 ? defaultDraws : 3)
    // A new default (the number of runes of the free draw) replaces the choice made before it.
    const [shownDefault, setShownDefault] = useState(defaultDraws)
    if (defaultDraws !== shownDefault) {
        setShownDefault(defaultDraws)
        if (defaultDraws > 0) setDraws(defaultDraws)
    }
    const size = Math.min(draws, inBag.length)
    const odds = runeOdds(inBag, draws)

    return (
        <section
            className={`rune-panel odds-panel${open ? '' : ' is-folded'}`}
            aria-labelledby='odds-heading'
        >
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Know your fate</span>
                    <FoldHeading
                        id='odds-heading'
                        bodyId='odds-body'
                        open={open}
                        onToggle={() => {
                            setOpen(!open)
                        }}
                    >
                        Odds
                    </FoldHeading>
                </div>
            </div>
            {open && (
                <div id='odds-body' className='fold-body'>
                    <div className='segmented' role='group' aria-label='Number of runes to draw'>
                        {DRAW_CHOICES.map((choice) => (
                            <button
                                key={choice}
                                type='button'
                                className={choice === draws ? 'is-active' : ''}
                                aria-pressed={choice === draws}
                                onClick={() => {
                                    setDraws(choice)
                                }}
                            >
                                {choice}
                            </button>
                        ))}
                    </div>
                    {inBag.length === 0 ? (
                        <p className='bag-empty'>The bag is empty. Nothing to draw.</p>
                    ) : (
                        <>
                            <p className='odds-caption'>
                                If you draw {size} {size === 1 ? 'rune' : 'runes'} from the{' '}
                                {inBag.length} in the bag:
                            </p>
                            <div className='table-scroll'>
                                <table className='odds-table'>
                                    <thead>
                                        <tr>
                                            <th scope='col'>Rune</th>
                                            <th scope='col'>In bag</th>
                                            <th scope='col'>Next rune</th>
                                            <th scope='col'>At least 1</th>
                                            <th scope='col'>At least 2</th>
                                            <th scope='col'>Expected</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {odds.map((row) => (
                                            <tr
                                                key={row.type}
                                                className={row.inBag === 0 ? 'is-empty' : ''}
                                            >
                                                <th scope='row'>
                                                    <span className='odds-rune'>
                                                        <DisplayedRune type={row.type} size={22} />
                                                        {row.type}
                                                    </span>
                                                </th>
                                                <td>{row.inBag}</td>
                                                <td>{formatPercent(row.next)}</td>
                                                <td>
                                                    <span className='odds-cell'>
                                                        {formatPercent(row.atLeastOne)}
                                                        <Bar value={row.atLeastOne} />
                                                    </span>
                                                </td>
                                                <td>
                                                    {size >= 2
                                                        ? formatPercent(row.atLeastTwo)
                                                        : '–'}
                                                </td>
                                                <td>{row.expected.toFixed(1)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <TargetOdds inBag={inBag} draws={draws} />
                        </>
                    )}
                </div>
            )}
        </section>
    )
}

export default OddsPanel
