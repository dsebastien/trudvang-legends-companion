import { formatDifference, luckRows, totalDrawn } from '../domain/luck'
import type { LuckStats } from '../types'
import DisplayedRune from './displayed-rune'
import FoldHeading from './fold-heading'
import { LUCK_OPEN_KEY } from './fold-keys'
import { useDeviceFlag } from './use-device-flag'

type Props = {
    luck: LuckStats
    kicker: string
    title: string
    headingId: string
    /** True on the hero board: the panel starts folded. The Journal keeps it open. */
    foldable?: boolean
}

/** Compares the runes really drawn with the counts the bag made likely. */
const LuckPanel = ({ luck, kicker, title, headingId, foldable = false }: Props) => {
    const total = totalDrawn(luck)
    const [flag, setOpen] = useDeviceFlag(LUCK_OPEN_KEY, false)
    const open = !foldable || flag
    return (
        <section
            className={`rune-panel luck-panel${open ? '' : ' is-folded'}`}
            aria-labelledby={headingId}
        >
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>{kicker}</span>
                    {foldable ? (
                        <FoldHeading
                            id={headingId}
                            bodyId={`${headingId}-body`}
                            open={open}
                            onToggle={() => {
                                setOpen(!open)
                            }}
                        >
                            {title}
                        </FoldHeading>
                    ) : (
                        <h2 id={headingId}>{title}</h2>
                    )}
                </div>
                <span className='panel-count'>{total} drawn</span>
            </div>
            {open && (
                <div id={`${headingId}-body`} className='fold-body'>
                    {total === 0 ? (
                        <p className='bag-empty'>
                            No draw yet. Luck shows here after the first draw.
                        </p>
                    ) : (
                        <>
                            <p className='odds-caption'>
                                Runes drawn against the counts the bag made likely, over every draw
                                and test.
                            </p>
                            <div className='table-scroll'>
                                <table className='odds-table luck-table'>
                                    <thead>
                                        <tr>
                                            <th scope='col'>Rune</th>
                                            <th scope='col'>Drawn</th>
                                            <th scope='col'>Expected</th>
                                            <th scope='col'>Luck</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {luckRows(luck).map((row) => (
                                            <tr key={row.type}>
                                                <th scope='row'>
                                                    <span className='odds-rune'>
                                                        <DisplayedRune type={row.type} size={22} />
                                                        {row.type}
                                                    </span>
                                                </th>
                                                <td>{row.drawn}</td>
                                                <td>{row.expected.toFixed(1)}</td>
                                                <td
                                                    className={
                                                        row.difference >= 0.05
                                                            ? 'is-more'
                                                            : row.difference <= -0.05
                                                              ? 'is-less'
                                                              : ''
                                                    }
                                                >
                                                    {formatDifference(row.difference)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            )}
        </section>
    )
}

export default LuckPanel
