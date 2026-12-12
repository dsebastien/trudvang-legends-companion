import { useContext, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, customCharacter } from '../domain/campaign'
import { AppContext } from '../store/app-context'
import { downloadJson, exportFile, exportFileName } from '../store/storage'
import type { CampaignCharacter } from '../types'
import { CustomCharacterForm, RosterPicker } from './character-picker'
import { HeroClassIcon } from './class-icon'
import { CampaignNotFound } from './play'

type RowProps = {
    campaignId: string
    character: CampaignCharacter
    isFirst: boolean
    isLast: boolean
}

const CharacterRow = ({ campaignId, character, isFirst, isLast }: RowProps) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)
    const ids = { campaignId, characterId: character.id }

    return (
        <li className='manage-row'>
            {/* A slot of fixed width, empty for a hero with no class, so the names line up. */}
            <span className='manage-class-slot'>
                <HeroClassIcon character={character} size={24} />
            </span>
            <input
                className='text-input'
                aria-label={`Name of ${character.name}`}
                value={character.name}
                maxLength={40}
                onChange={(event) => {
                    dispatch({
                        type: 'character/update',
                        ...ids,
                        changes: { name: event.target.value }
                    })
                }}
                onBlur={(event) => {
                    if (event.target.value.trim() === '') {
                        dispatch({
                            type: 'character/update',
                            ...ids,
                            changes: { name: character.template ?? 'Hero' }
                        })
                    }
                }}
            />
            <div className='manage-row-actions'>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    aria-label={`Move ${character.name} up`}
                    disabled={isFirst}
                    onClick={() => {
                        dispatch({ type: 'character/move', ...ids, offset: -1 })
                    }}
                >
                    ↑
                </button>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    aria-label={`Move ${character.name} down`}
                    disabled={isLast}
                    onClick={() => {
                        dispatch({ type: 'character/move', ...ids, offset: 1 })
                    }}
                >
                    ↓
                </button>
                {confirming ? (
                    <>
                        <button
                            type='button'
                            className='button button-danger button-small'
                            onClick={() => {
                                dispatch({ type: 'character/remove', ...ids })
                            }}
                        >
                            Confirm remove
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
                        Remove
                    </button>
                )}
            </div>
        </li>
    )
}

const Manage = () => {
    const { campaignId } = useParams()
    const [state, dispatch] = useContext(AppContext)
    const navigate = useNavigate()
    const [confirmDelete, setConfirmDelete] = useState(false)
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    if (!campaign) return <CampaignNotFound />

    const inCampaign = campaign.characters.flatMap((character) =>
        character.template ? [character.template] : []
    )

    const addFromRoster = (name: CharacterName) => {
        const template = charMap.get(name)
        if (template)
            dispatch({
                type: 'character/add',
                campaignId: campaign.id,
                character: characterFromTemplate(template)
            })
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
                <p className='eyebrow'>Manage campaign</p>
                <h1>{campaign.name}</h1>
            </section>
            <section className='rune-panel manage-panel' aria-labelledby='details-heading'>
                <div className='panel-heading'>
                    <h2 id='details-heading'>Details</h2>
                </div>
                <label className='form-field'>
                    <span>Campaign name</span>
                    <input
                        className='text-input'
                        value={campaign.name}
                        maxLength={60}
                        onChange={(event) => {
                            dispatch({
                                type: 'campaign/update',
                                campaignId: campaign.id,
                                changes: { name: event.target.value }
                            })
                        }}
                        onBlur={(event) => {
                            if (event.target.value.trim() === '') {
                                dispatch({
                                    type: 'campaign/update',
                                    campaignId: campaign.id,
                                    changes: { name: 'Untitled campaign' }
                                })
                            }
                        }}
                    />
                </label>
                <label className='form-field'>
                    <span>Campaign notes</span>
                    <textarea
                        className='text-input notes-area'
                        value={campaign.notes}
                        placeholder='Scenario, progress, rules to remember'
                        onChange={(event) => {
                            dispatch({
                                type: 'campaign/update',
                                campaignId: campaign.id,
                                changes: { notes: event.target.value }
                            })
                        }}
                    />
                </label>
            </section>
            <section className='rune-panel manage-panel' aria-labelledby='party-heading'>
                <div className='panel-heading'>
                    <h2 id='party-heading'>Party</h2>
                    <span className='panel-count'>{campaign.characters.length} heroes</span>
                </div>
                {campaign.characters.length === 0 ? (
                    <p className='bag-empty'>No character yet. Add some below.</p>
                ) : (
                    <ol className='manage-list'>
                        {campaign.characters.map((character, index) => (
                            <CharacterRow
                                key={character.id}
                                campaignId={campaign.id}
                                character={character}
                                isFirst={index === 0}
                                isLast={index === campaign.characters.length - 1}
                            />
                        ))}
                    </ol>
                )}
            </section>
            <section className='rune-panel manage-panel' aria-labelledby='add-heading'>
                <div className='panel-heading'>
                    <h2 id='add-heading'>Add characters</h2>
                </div>
                <RosterPicker selected={[]} unavailable={inCampaign} onToggle={addFromRoster} />
                <div className='custom-characters'>
                    <CustomCharacterForm
                        onAdd={(name) => {
                            dispatch({
                                type: 'character/add',
                                campaignId: campaign.id,
                                character: customCharacter(name)
                            })
                        }}
                    />
                </div>
            </section>
            <section className='rune-panel manage-panel' aria-labelledby='data-heading'>
                <div className='panel-heading'>
                    <h2 id='data-heading'>Data</h2>
                </div>
                <p className='edit-hint align-start'>
                    The campaign saves itself on this device after each change. Export it to keep a
                    copy or move it to another device.
                </p>
                <div className='toolbar align-start'>
                    <button
                        type='button'
                        className='button button-secondary'
                        onClick={() => {
                            downloadJson(exportFileName(campaign.name), exportFile([campaign]))
                        }}
                    >
                        Export JSON
                    </button>
                    {confirmDelete ? (
                        <>
                            <button
                                type='button'
                                className='button button-danger'
                                onClick={() => {
                                    dispatch({ type: 'campaign/delete', campaignId: campaign.id })
                                    void navigate('/')
                                }}
                            >
                                Confirm delete
                            </button>
                            <button
                                type='button'
                                className='button button-quiet'
                                onClick={() => {
                                    setConfirmDelete(false)
                                }}
                            >
                                Keep
                            </button>
                        </>
                    ) : (
                        <button
                            type='button'
                            className='button button-quiet'
                            onClick={() => {
                                setConfirmDelete(true)
                            }}
                        >
                            Delete campaign
                        </button>
                    )}
                </div>
            </section>
        </main>
    )
}

export default Manage
