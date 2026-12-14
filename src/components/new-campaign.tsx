import type { SubmitEvent } from 'react'
import { useContext, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { CharacterName } from '../enums'
import { charMap } from '../k'
import { characterFromTemplate, createCampaign, customCharacter } from '../domain/campaign'
import { AppContext } from '../store/app-context'
import { CustomCharacterForm, RosterPicker } from './character-picker'

/** The list of the steps still missing before the campaign can start. */
const MISSING_STEPS_ID = 'new-campaign-missing-steps'

const NewCampaign = () => {
    const [, dispatch] = useContext(AppContext)
    const navigate = useNavigate()
    const [name, setName] = useState('')
    const [picked, setPicked] = useState<CharacterName[]>([])
    const [customNames, setCustomNames] = useState<string[]>([])

    const total = picked.length + customNames.length
    const missingSteps = [
        ...(name.trim() === '' ? ['Name the campaign'] : []),
        ...(total === 0 ? ['Pick at least 1 hero'] : [])
    ]
    const canCreate = missingSteps.length === 0

    const toggle = (character: CharacterName) => {
        setPicked((current) =>
            current.includes(character)
                ? current.filter((item) => item !== character)
                : [...current, character]
        )
    }

    const submit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (!canCreate) return
        const characters = [
            ...picked.flatMap((character) => {
                const template = charMap.get(character)
                return template ? [characterFromTemplate(template)] : []
            }),
            ...customNames.map((customName) => customCharacter(customName))
        ]
        const campaign = createCampaign(name, characters)
        dispatch({ type: 'campaign/create', campaign })
        void navigate(`/c/${campaign.id}`)
    }

    return (
        <main className='page-content'>
            <nav className='page-nav' aria-label='Page navigation'>
                <Link className='text-link' to='/'>
                    ← All campaigns
                </Link>
            </nav>
            <section className='page-intro'>
                <p className='eyebrow'>A new saga</p>
                <h1>New campaign</h1>
                <p className='page-description'>
                    Name your campaign and pick the heroes of your party.
                </p>
            </section>
            <form className='new-campaign-form' onSubmit={submit}>
                <label className='form-field'>
                    <span>Campaign name</span>
                    <input
                        className='text-input'
                        value={name}
                        maxLength={60}
                        placeholder='For example: The Winter of the Giants'
                        required
                        onChange={(event) => {
                            setName(event.target.value)
                        }}
                    />
                </label>
                <div className='roster-heading'>
                    <h2>Pick your characters</h2>
                    <span>{total} picked</span>
                </div>
                <RosterPicker selected={picked} onToggle={toggle} />
                <div className='custom-characters'>
                    <CustomCharacterForm
                        onAdd={(customName) => {
                            setCustomNames((current) => [...current, customName])
                        }}
                    />
                    {customNames.length > 0 && (
                        <ul className='chip-list' aria-label='Custom characters'>
                            {customNames.map((customName, index) => (
                                <li key={`${customName}-${index}`} className='chip'>
                                    {customName}
                                    <button
                                        type='button'
                                        className='chip-remove'
                                        aria-label={`Remove ${customName}`}
                                        onClick={() => {
                                            setCustomNames((current) =>
                                                current.filter((_, i) => i !== index)
                                            )
                                        }}
                                    >
                                        ×
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className='edit-hint'>
                        A custom character starts with an empty bag. Fill it on the campaign page.
                    </p>
                </div>
                <div className='form-footer'>
                    <button
                        type='submit'
                        className='button button-primary'
                        disabled={!canCreate}
                        aria-describedby={canCreate ? undefined : MISSING_STEPS_ID}
                    >
                        Start the campaign <span aria-hidden='true'>→</span>
                    </button>
                    {!canCreate && (
                        <ul
                            id={MISSING_STEPS_ID}
                            className='missing-steps'
                            aria-label='Missing steps'
                        >
                            {missingSteps.map((step) => (
                                <li key={step}>{step}</li>
                            ))}
                        </ul>
                    )}
                </div>
            </form>
        </main>
    )
}

export default NewCampaign
