import { useContext, useState, type SubmitEvent } from 'react'
import { Link, useParams } from 'react-router'
import { newId, today } from '../domain/campaign'
import { formatDifference, luckRows, sumLuck, totalDrawn } from '../domain/luck'
import { runeOrder } from '../k'
import { AppContext } from '../store/app-context'
import type { Campaign, Journal as JournalData, JournalSession, Quest } from '../types'
import { HeroClassIcon } from './class-icon'
import DisplayedRune from './displayed-rune'
import LuckPanel from './luck-panel'
import { CampaignNotFound } from './play'

type SectionProps = {
    journal: JournalData
    save: (journal: JournalData) => void
}

const formatDay = (day: string): string => {
    const date = new Date(`${day}T12:00:00`)
    return Number.isNaN(date.getTime())
        ? day
        : date.toLocaleDateString(undefined, { dateStyle: 'medium' })
}

const SessionItem = ({
    session,
    onChange,
    onRemove
}: {
    session: JournalSession
    onChange: (changes: Partial<JournalSession>) => void
    onRemove: () => void
}) => {
    const [open, setOpen] = useState(false)
    const [confirming, setConfirming] = useState(false)
    return (
        <li className='session-item'>
            <button
                type='button'
                className='session-summary'
                aria-expanded={open}
                onClick={() => {
                    setOpen(!open)
                }}
            >
                <span className='session-date'>{formatDay(session.date)}</span>
                <span className='session-title'>{session.title || 'Untitled session'}</span>
                <span className='session-toggle' aria-hidden='true'>
                    {open ? '▴' : '▾'}
                </span>
            </button>
            {open && (
                <div className='session-body'>
                    <div className='session-fields'>
                        <label className='form-field'>
                            <span>Date</span>
                            <input
                                className='text-input'
                                type='date'
                                value={session.date}
                                onChange={(event) => {
                                    if (event.target.value) onChange({ date: event.target.value })
                                }}
                            />
                        </label>
                        <label className='form-field session-title-field'>
                            <span>Title</span>
                            <input
                                className='text-input'
                                value={session.title}
                                maxLength={80}
                                onChange={(event) => {
                                    onChange({ title: event.target.value })
                                }}
                            />
                        </label>
                    </div>
                    <label className='form-field'>
                        <span>What happened</span>
                        <textarea
                            className='text-input notes-area'
                            value={session.notes}
                            placeholder='Places, fights, choices, loot'
                            onChange={(event) => {
                                onChange({ notes: event.target.value })
                            }}
                        />
                    </label>
                    <div className='toolbar align-start'>
                        {confirming ? (
                            <>
                                <button
                                    type='button'
                                    className='button button-danger button-small'
                                    onClick={onRemove}
                                >
                                    Confirm delete
                                </button>
                                <button
                                    type='button'
                                    className='button button-quiet button-small'
                                    onClick={() => {
                                        setConfirming(false)
                                    }}
                                >
                                    Keep
                                </button>
                            </>
                        ) : (
                            <button
                                type='button'
                                className='button button-quiet button-small'
                                onClick={() => {
                                    setConfirming(true)
                                }}
                            >
                                Delete session
                            </button>
                        )}
                    </div>
                </div>
            )}
        </li>
    )
}

const Sessions = ({ journal, save }: SectionProps) => {
    const sessions = [...journal.sessions].sort((a, b) => b.date.localeCompare(a.date))
    const update = (id: string, changes: Partial<JournalSession>) => {
        save({
            ...journal,
            sessions: journal.sessions.map((session) =>
                session.id === id ? { ...session, ...changes } : session
            )
        })
    }
    const add = () => {
        const session: JournalSession = {
            id: newId(),
            date: today(),
            title: `Session ${journal.sessions.length + 1}`,
            notes: ''
        }
        save({ ...journal, sessions: [...journal.sessions, session] })
    }
    return (
        <section className='rune-panel manage-panel' aria-labelledby='sessions-heading'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Every game night</span>
                    <h2 id='sessions-heading'>Sessions</h2>
                </div>
                <button
                    type='button'
                    className='button button-secondary button-small'
                    onClick={add}
                >
                    + New session
                </button>
            </div>
            {sessions.length === 0 ? (
                <p className='bag-empty'>No session yet. Add one at the start of a game night.</p>
            ) : (
                <ol className='session-list'>
                    {sessions.map((session) => (
                        <SessionItem
                            key={session.id}
                            session={session}
                            onChange={(changes) => {
                                update(session.id, changes)
                            }}
                            onRemove={() => {
                                save({
                                    ...journal,
                                    sessions: journal.sessions.filter(
                                        (item) => item.id !== session.id
                                    )
                                })
                            }}
                        />
                    ))}
                </ol>
            )}
        </section>
    )
}

const Quests = ({ journal, save }: SectionProps) => {
    const [title, setTitle] = useState('')
    const open = journal.quests.filter((quest) => !quest.done)
    const done = journal.quests.filter((quest) => quest.done)
    const update = (id: string, changes: Partial<Quest>) => {
        save({
            ...journal,
            quests: journal.quests.map((quest) =>
                quest.id === id ? { ...quest, ...changes } : quest
            )
        })
    }
    const submit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (title.trim() === '') return
        save({
            ...journal,
            quests: [...journal.quests, { id: newId(), title: title.trim(), done: false }]
        })
        setTitle('')
    }
    const renderQuest = (quest: Quest) => (
        <li key={quest.id} className={`quest-item ${quest.done ? 'is-done' : ''}`}>
            <label className='check-field'>
                <input
                    type='checkbox'
                    checked={quest.done}
                    onChange={(event) => {
                        update(quest.id, { done: event.target.checked })
                    }}
                />
                <span>{quest.title}</span>
            </label>
            <button
                type='button'
                className='chip-remove'
                aria-label={`Remove the quest ${quest.title}`}
                onClick={() => {
                    save({
                        ...journal,
                        quests: journal.quests.filter((item) => item.id !== quest.id)
                    })
                }}
            >
                ×
            </button>
        </li>
    )
    return (
        <section className='rune-panel manage-panel' aria-labelledby='quests-heading'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>The road ahead</span>
                    <h2 id='quests-heading'>Quests and chapters</h2>
                </div>
                <span className='panel-count'>
                    {done.length} / {journal.quests.length} done
                </span>
            </div>
            <form className='inline-form journal-form' onSubmit={submit}>
                <label className='form-field'>
                    <span>New quest or chapter</span>
                    <input
                        className='text-input'
                        value={title}
                        maxLength={100}
                        placeholder='Chapter 3: the frozen pass'
                        onChange={(event) => {
                            setTitle(event.target.value)
                        }}
                    />
                </label>
                <button
                    type='submit'
                    className='button button-secondary'
                    disabled={title.trim() === ''}
                >
                    Add
                </button>
            </form>
            {journal.quests.length > 0 && (
                <ul className='quest-list'>
                    {open.map(renderQuest)}
                    {done.map(renderQuest)}
                </ul>
            )}
        </section>
    )
}

const Keywords = ({ journal, save }: SectionProps) => {
    const [keyword, setKeyword] = useState('')
    const submit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        const value = keyword.trim()
        if (value === '') return
        if (!journal.keywords.includes(value)) {
            save({ ...journal, keywords: [...journal.keywords, value] })
        }
        setKeyword('')
    }
    return (
        <section className='rune-panel manage-panel' aria-labelledby='keywords-heading'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>The story remembers</span>
                    <h2 id='keywords-heading'>Story keywords</h2>
                </div>
                <span className='panel-count'>{journal.keywords.length}</span>
            </div>
            <form className='inline-form journal-form' onSubmit={submit}>
                <label className='form-field'>
                    <span>New keyword</span>
                    <input
                        className='text-input'
                        value={keyword}
                        maxLength={40}
                        placeholder='A keyword the book asks you to note'
                        onChange={(event) => {
                            setKeyword(event.target.value)
                        }}
                    />
                </label>
                <button
                    type='submit'
                    className='button button-secondary'
                    disabled={keyword.trim() === ''}
                >
                    Add
                </button>
            </form>
            {journal.keywords.length > 0 && (
                <ul className='chip-list' aria-label='Story keywords'>
                    {journal.keywords.map((item) => (
                        <li key={item} className='chip'>
                            {item}
                            <button
                                type='button'
                                className='chip-remove'
                                aria-label={`Remove the keyword ${item}`}
                                onClick={() => {
                                    save({
                                        ...journal,
                                        keywords: journal.keywords.filter((value) => value !== item)
                                    })
                                }}
                            >
                                ×
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

/** Luck per hero: one row per hero, one column per rune type. */
const PartyLuck = ({ campaign }: { campaign: Campaign }) => {
    const party = sumLuck(campaign.characters.map((character) => character.luck))
    return (
        <>
            <LuckPanel
                luck={party}
                kicker='The whole party'
                title='Party luck'
                headingId='party-luck-heading'
            />
            {totalDrawn(party) > 0 && (
                <section className='rune-panel manage-panel' aria-labelledby='hero-luck-heading'>
                    <div className='panel-heading'>
                        <div>
                            <span className='section-kicker'>Who has the gods on their side</span>
                            <h2 id='hero-luck-heading'>Luck per hero</h2>
                        </div>
                    </div>
                    <p className='odds-caption'>Runes drawn minus the expected count, per type.</p>
                    <div className='table-scroll'>
                        <table className='odds-table'>
                            <thead>
                                <tr>
                                    <th scope='col'>Hero</th>
                                    {runeOrder.map((type) => (
                                        <th key={type} scope='col'>
                                            <span className='odds-rune is-header'>
                                                <DisplayedRune type={type} size={18} />
                                                <span className='visually-hidden'>{type}</span>
                                            </span>
                                        </th>
                                    ))}
                                    <th scope='col'>Drawn</th>
                                </tr>
                            </thead>
                            <tbody>
                                {campaign.characters.map((character) => (
                                    <tr key={character.id}>
                                        <th scope='row'>
                                            <span className='hero-with-class'>
                                                <HeroClassIcon character={character} size={16} />
                                                {character.name}
                                            </span>
                                        </th>
                                        {luckRows(character.luck).map((row) => (
                                            <td key={row.type}>
                                                {formatDifference(row.difference)}
                                            </td>
                                        ))}
                                        <td>{totalDrawn(character.luck)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}
        </>
    )
}

const Journal = () => {
    const { campaignId } = useParams()
    const [state, dispatch] = useContext(AppContext)
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    if (!campaign) return <CampaignNotFound />

    const save = (journal: JournalData) => {
        dispatch({ type: 'campaign/journal', campaignId: campaign.id, journal })
    }

    return (
        <main className='page-content'>
            <nav className='page-nav' aria-label='Page navigation'>
                <Link className='text-link' to={`/c/${campaign.id}`}>
                    ← Back to the table
                </Link>
                <Link className='text-link' to='/'>
                    All campaigns
                </Link>
            </nav>
            <section className='page-intro'>
                <p className='eyebrow'>Campaign journal</p>
                <h1>{campaign.name}</h1>
            </section>
            <Sessions journal={campaign.journal} save={save} />
            <Quests journal={campaign.journal} save={save} />
            <Keywords journal={campaign.journal} save={save} />
            <PartyLuck campaign={campaign} />
        </main>
    )
}

export default Journal
