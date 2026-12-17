import { useContext } from 'react'
import { AppContext } from '../store/app-context'
import type { Campaign } from '../types'
import FoldHeading from './fold-heading'
import { CAMPAIGN_NOTES_OPEN_KEY } from './fold-keys'
import { useDeviceFlag } from './use-device-flag'

/** The campaign notes on the play page: the same text as the Manage page, for the whole party. */
const CampaignNotes = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    const [open, setOpen] = useDeviceFlag(CAMPAIGN_NOTES_OPEN_KEY, false)
    return (
        <section
            className={`rune-panel campaign-notes${open ? '' : ' is-folded'}`}
            aria-labelledby='campaign-notes-heading'
        >
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Whole party</span>
                    <FoldHeading
                        id='campaign-notes-heading'
                        bodyId='campaign-notes-body'
                        open={open}
                        onToggle={() => {
                            setOpen(!open)
                        }}
                    >
                        Campaign notes
                    </FoldHeading>
                </div>
                {!open && (
                    <span className='panel-count'>
                        {campaign.notes.trim() === '' ? 'Empty' : 'Has notes'}
                    </span>
                )}
            </div>
            {open && (
                <textarea
                    id='campaign-notes-body'
                    className='text-input notes-area'
                    aria-label='Campaign notes'
                    placeholder='Scenario, progress, rules to remember'
                    value={campaign.notes}
                    onChange={(event) => {
                        dispatch({
                            type: 'campaign/update',
                            campaignId: campaign.id,
                            changes: { notes: event.target.value }
                        })
                    }}
                />
            )}
        </section>
    )
}

export default CampaignNotes
