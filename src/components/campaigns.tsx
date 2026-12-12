import type { ChangeEvent } from 'react'
import { Fragment, useContext, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AppContext } from '../store/app-context'
import { downloadJson, exportFile, exportFileName, parseImport } from '../store/storage'
import type { Campaign } from '../types'
import { HeroClassIcon } from './class-icon'
import { formatDate } from './utils'

type Notice = { kind: 'ok' | 'error'; text: string }

const CampaignCard = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const [confirming, setConfirming] = useState(false)

    return (
        <li className='campaign-card'>
            <Link className='campaign-link' to={`/c/${campaign.id}`}>
                <div className='campaign-card-heading'>
                    <h3>{campaign.name}</h3>
                    <span className='character-card-action' aria-hidden='true'>
                        Resume <span>→</span>
                    </span>
                </div>
                <p className='campaign-meta'>
                    {campaign.characters.length === 0
                        ? 'No characters yet'
                        : campaign.characters.map((character, index) => (
                              <Fragment key={character.id}>
                                  {index > 0 && ', '}
                                  <span className='campaign-hero'>
                                      <HeroClassIcon character={character} size={14} />
                                      {character.name}
                                  </span>
                              </Fragment>
                          ))}
                </p>
                <p className='campaign-date'>Last played {formatDate(campaign.updatedAt)}</p>
            </Link>
            <div className='campaign-actions'>
                <button
                    type='button'
                    className='button button-quiet button-small'
                    onClick={() => {
                        downloadJson(exportFileName(campaign.name), exportFile([campaign]))
                    }}
                >
                    Export JSON
                </button>
                {confirming ? (
                    <>
                        <button
                            type='button'
                            className='button button-danger button-small'
                            onClick={() => {
                                dispatch({ type: 'campaign/delete', campaignId: campaign.id })
                            }}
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
                        Delete
                    </button>
                )}
            </div>
        </li>
    )
}

const Campaigns = () => {
    const [state, dispatch] = useContext(AppContext)
    const fileInput = useRef<HTMLInputElement>(null)
    const [notice, setNotice] = useState<Notice | null>(null)
    const campaigns = [...state.campaigns].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

    const onImport = async (event: ChangeEvent<HTMLInputElement>) => {
        const input = event.currentTarget
        const file = input.files?.[0]
        if (!file) return
        try {
            const imported = parseImport(
                await file.text(),
                state.campaigns.map((campaign) => campaign.id)
            )
            dispatch({ type: 'campaign/import', campaigns: imported })
            setNotice({
                kind: 'ok',
                text: `Imported ${imported.map((campaign) => campaign.name).join(', ')}.`
            })
        } catch (error) {
            setNotice({
                kind: 'error',
                text: error instanceof Error ? error.message : 'The import failed.'
            })
        } finally {
            input.value = ''
        }
    }

    return (
        <main className='page-content'>
            <section className='page-intro'>
                <p className='eyebrow'>The rune keeper</p>
                <h1>Your campaigns</h1>
                <p className='page-description'>
                    Start a campaign, pick your heroes, and keep every rune bag where you left it.
                </p>
            </section>
            <div className='toolbar'>
                <Link className='button button-primary' to='/new'>
                    <span aria-hidden='true'>✦</span> New campaign
                </Link>
                <button
                    type='button'
                    className='button button-secondary'
                    onClick={() => fileInput.current?.click()}
                >
                    Import JSON
                </button>
                <button
                    type='button'
                    className='button button-quiet'
                    disabled={campaigns.length === 0}
                    onClick={() => {
                        downloadJson(exportFileName('all-campaigns'), exportFile(campaigns))
                    }}
                >
                    Export all
                </button>
                <input
                    ref={fileInput}
                    className='visually-hidden'
                    type='file'
                    accept='application/json,.json'
                    aria-label='Import campaigns from a JSON file'
                    onChange={(event) => void onImport(event)}
                />
            </div>
            {notice && (
                <p className={`notice ${notice.kind === 'error' ? 'is-error' : ''}`} role='status'>
                    {notice.text}
                </p>
            )}
            {campaigns.length === 0 ? (
                <div className='empty-runes empty-campaigns'>
                    <span className='empty-runes-mark' aria-hidden='true'>
                        ✧
                    </span>
                    <p>No campaign yet</p>
                    <span>Create one, or import a JSON export.</span>
                </div>
            ) : (
                <>
                    <div className='roster-heading'>
                        <h2>Campaigns</h2>
                        <span>{campaigns.length} saved on this device</span>
                    </div>
                    <ul className='campaign-grid'>
                        {campaigns.map((campaign) => (
                            <CampaignCard key={campaign.id} campaign={campaign} />
                        ))}
                    </ul>
                </>
            )}
        </main>
    )
}

export default Campaigns
