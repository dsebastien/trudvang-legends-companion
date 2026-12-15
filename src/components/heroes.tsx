import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
    HERO_LEVELS,
    MEASURES,
    OVERALL_WEIGHTS,
    ROLES,
    SHARE_RUNES,
    heroRows,
    heroesOfBoxes,
    isTextKey,
    sortRows,
    type HeroRow,
    type HeroStats,
    type SortDirection,
    type SortKey
} from '../domain/hero-stats'
import type { Box } from '../enums'
import type { FeatLevel } from '../types'
import ChoiceChips from './choice-chips'
import ClassIcon from './class-icon'
import HeroCombos from './hero-combos'
import { ALL_BOXES, useHeroBoxes } from './use-hero-boxes'

const LEVEL_LABELS: Record<FeatLevel, string> = {
    I: 'Level I',
    II: 'Level II',
    Legendary: 'Legendary'
}

type Column = { key: SortKey; label: string; title?: string; name?: string }

const COLUMNS: Column[] = [
    { key: 'hero', label: 'Hero' },
    { key: 'rank', label: 'Rank', title: 'Overall rank: 1 is the best, equal scores share a rank' },
    { key: 'class', label: 'Class' },
    { key: 'role', label: 'Role' },
    { key: 'strongAt', label: 'Strong at' },
    { key: 'box', label: 'Box' },
    { key: 'health', label: 'Max health' },
    ...SHARE_RUNES.map((rune): Column => ({
        key: `share-${rune}`,
        label: rune,
        name: `${rune} share`,
        title: `Share of ${rune} runes in the starting bag`
    })),
    { key: 'damage', label: 'Damage' },
    { key: 'block', label: 'Block' },
    { key: 'fast', label: 'Fast' },
    { key: 'healing', label: 'Healing' },
    { key: 'chronicle', label: 'Chronicle' }
]

const MEASURE_WORDS: Record<(typeof MEASURES)[number], string> = {
    damage: 'damage',
    block: 'block',
    health: 'max health',
    healing: 'healing',
    chronicle: 'Chronicle',
    fast: 'Fast'
}

const OVERALL_FORMULA = MEASURES.map(
    (measure) => `${OVERALL_WEIGHTS[measure]} × ${MEASURE_WORDS[measure]}`
).join(' + ')

const percent = (share: number): string => `${Math.round(share * 100)}%`

const HeaderCell = ({
    column,
    sort,
    onSort
}: {
    column: Column
    sort: { key: SortKey; direction: SortDirection } | null
    onSort: (key: SortKey) => void
}) => {
    const direction = sort?.key === column.key ? sort.direction : null
    return (
        <th
            scope='col'
            className={
                column.key === 'hero'
                    ? 'heroes-hero-column'
                    : column.key.startsWith('share-')
                      ? 'heroes-share'
                      : undefined
            }
            aria-sort={direction ?? 'none'}
        >
            <button
                type='button'
                className='heroes-sort'
                title={column.title}
                aria-label={column.name}
                onClick={() => {
                    onSort(column.key)
                }}
            >
                {column.label}
                <span aria-hidden='true' className='heroes-sort-mark'>
                    {direction === 'ascending' ? '▲' : direction === 'descending' ? '▼' : ''}
                </span>
            </button>
        </th>
    )
}

const Scores = ({ stats }: { stats: HeroStats }) => (
    <>
        <strong className={`heroes-role is-${stats.role}`}>{stats.role}</strong>
        <span className='heroes-scores'>
            {ROLES.map((role) => `${role} ${Math.round(stats.scores[role] * 100)}`).join(', ')}
        </span>
    </>
)

const HeroRowView = ({ row }: { row: HeroRow }) => {
    const { stats } = row
    return (
        <tr>
            <th scope='row' className='heroes-hero-column'>
                {row.name}
            </th>
            <td className='heroes-rank'>
                {stats ? (
                    stats.rank
                ) : (
                    <>
                        <span aria-hidden='true'>–</span>
                        <span className='visually-hidden'>no rank</span>
                    </>
                )}
            </td>
            <td>
                {row.heroClass ? (
                    <span className='heroes-class'>
                        <ClassIcon heroClass={row.heroClass} size={20} decorative />
                        {row.heroClass}
                    </span>
                ) : (
                    'None yet'
                )}
            </td>
            {stats ? (
                <>
                    <td className='heroes-wrap'>
                        <Scores stats={stats} />
                    </td>
                    <td className='heroes-wrap'>{stats.strongAt.join(', ')}</td>
                    <td>{row.box}</td>
                    <td>{stats.maxHealth}</td>
                    {SHARE_RUNES.map((rune) => (
                        <td key={rune} className='heroes-share'>
                            {percent(stats.shares[rune])}
                        </td>
                    ))}
                    <td>{stats.damage}</td>
                    <td>{stats.block}</td>
                    <td>{stats.fast}</td>
                    <td>{stats.healing}</td>
                    <td>{stats.chronicle}</td>
                </>
            ) : (
                <>
                    <td colSpan={2} className='heroes-no-data'>
                        no data
                    </td>
                    <td>{row.box}</td>
                    <td colSpan={COLUMNS.length - 6} />
                </>
            )}
        </tr>
    )
}

/** The Heroes page: every roster hero in one table, with numbers from the card data. */
const Heroes = () => {
    const [level, setLevel] = useState<FeatLevel>('I')
    const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection } | null>(null)
    const [boxes, setBoxes] = useHeroBoxes()
    // The scores and "Strong at" rank the heroes of the boxes that are on.
    const all = useMemo(() => heroRows(level, undefined, heroesOfBoxes(boxes)), [level, boxes])
    const rows = useMemo(() => (sort ? sortRows(all, sort.key, sort.direction) : all), [all, sort])

    const toggleBox = (box: Box) => {
        // The last box on stays on: its chip keeps the focus and the hint says why.
        if (boxes.length === 1 && boxes.includes(box)) return
        setBoxes(boxes.includes(box) ? boxes.filter((on) => on !== box) : [...boxes, box])
    }

    const onSort = (key: SortKey) => {
        setSort((current) =>
            current?.key === key
                ? { key, direction: current.direction === 'ascending' ? 'descending' : 'ascending' }
                : { key, direction: isTextKey(key) || key === 'rank' ? 'ascending' : 'descending' }
        )
    }

    return (
        <main className='page-content heroes-page'>
            <nav className='page-nav' aria-label='Page navigation'>
                <Link className='text-link' to='/'>
                    ← All campaigns
                </Link>
            </nav>
            <section className='page-intro'>
                <p className='eyebrow'>Compare</p>
                <h1>Heroes</h1>
                <p className='heroes-lead'>
                    Every hero of the roster, with numbers taken from the hero cards of the app.
                </p>
            </section>
            <section className='rune-panel heroes-panel' aria-labelledby='heroes-level-label'>
                <div className='heroes-level'>
                    <h2 id='heroes-level-label'>Level of the feats</h2>
                    <ChoiceChips
                        labelledBy='heroes-level-label'
                        name='heroes-level'
                        options={HERO_LEVELS.map((value) => ({
                            value,
                            label: LEVEL_LABELS[value]
                        }))}
                        value={level}
                        onChange={setLevel}
                    />
                </div>
                <div className='heroes-level'>
                    <h2 id='heroes-boxes-label'>Boxes</h2>
                    <div className='choice-chips' role='group' aria-labelledby='heroes-boxes-label'>
                        {ALL_BOXES.map((box) => {
                            const on = boxes.includes(box)
                            const last = on && boxes.length === 1
                            return (
                                <label key={box} className={`choice-chip${on ? ' is-on' : ''}`}>
                                    <input
                                        type='checkbox'
                                        className='choice-chip-input'
                                        checked={on}
                                        aria-disabled={last ? 'true' : undefined}
                                        aria-describedby={last ? 'heroes-boxes-hint' : undefined}
                                        onChange={() => {
                                            toggleBox(box)
                                        }}
                                    />
                                    <span>{box}</span>
                                </label>
                            )
                        })}
                    </div>
                    <p id='heroes-boxes-hint' className='heroes-boxes-hint' role='status'>
                        {boxes.length === 1 ? 'At least one box stays on.' : ''}
                    </p>
                </div>
                <div className='heroes-scroll' role='region' aria-label='Heroes table' tabIndex={0}>
                    <table className='heroes-table'>
                        <caption className='visually-hidden'>
                            Heroes of the roster at {LEVEL_LABELS[level]}
                        </caption>
                        <thead>
                            <tr>
                                {COLUMNS.map((column) => (
                                    <HeaderCell
                                        key={column.key}
                                        column={column}
                                        sort={sort}
                                        onSort={onSort}
                                    />
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <HeroRowView key={row.name} row={row} />
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className='heroes-note'>
                    Overall = {OVERALL_FORMULA}, each scaled 0 to 1 over the heroes with data. The
                    rank is 1 for the best score; heroes with the same score share a rank. The rune
                    shares are not in the score: no rune type is better or worse.
                </p>
                <p className='heroes-note'>
                    The numbers use the 4 hero feats of each hero at the chosen level. The class
                    feats, the Ultimates, the items and the story cards are not counted. The rune
                    columns show the share of each rune type in the starting bag. Every starting bag
                    holds 5 Dark runes of 15, so the Dark share is the same for every hero.
                </p>
            </section>
            <HeroCombos rows={all} />
        </main>
    )
}

export default Heroes
