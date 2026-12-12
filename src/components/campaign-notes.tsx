import { useContext } from 'react'
import { AppContext } from '../store/app-context'
import type { Campaign } from '../types'

/** The campaign notes on the play page: the same text as the Manage page, for the whole party. */
const CampaignNotes = ({ campaign }: { campaign: Campaign }) => {
    const [, dispatch] = useContext(AppContext)
    return (
        <section className='rune-panel campaign-notes' aria-labelledby='campaign-notes-heading'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>Whole party</span>
                    <h2 id='campaign-notes-heading'>Campaign notes</h2>
                </div>
            </div>
            <textarea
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
        </section>
    )
}

export default CampaignNotes
