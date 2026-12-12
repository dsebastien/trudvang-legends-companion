import type { SubmitEvent } from 'react'
import { useState } from 'react'
import type { CharacterName } from '../enums'
import { HERO_FEATS } from '../data/feats'
import { DEFAULT_CHARACTERS } from '../k'
import ClassIcon from './class-icon'
import RuneCount from './rune-count'

type Props = {
    selected: CharacterName[]
    onToggle: (name: CharacterName) => void
    /** Roster characters that cannot be picked (already in the campaign). */
    unavailable?: CharacterName[]
}

/** The game roster as a grid of toggle cards. */
export const RosterPicker = ({ selected, onToggle, unavailable = [] }: Props) => (
    <ul className='character-grid roster-picker'>
        {DEFAULT_CHARACTERS.filter((character) => !unavailable.includes(character.name)).map(
            (character) => {
                const isSelected = selected.includes(character.name)
                return (
                    <li key={character.slug}>
                        <button
                            type='button'
                            className={`character-card pick-card ${isSelected ? 'is-selected' : ''}`}
                            aria-pressed={isSelected}
                            onClick={() => {
                                onToggle(character.name)
                            }}
                        >
                            <span className='character-card-heading'>
                                <span className='hero-with-class'>
                                    <ClassIcon
                                        heroClass={HERO_FEATS[character.name]?.heroClass ?? null}
                                    />
                                    {character.name}
                                </span>
                                <span className='pick-mark' aria-hidden='true'>
                                    {isSelected ? '✓ Picked' : '+ Pick'}
                                </span>
                            </span>
                            <span className='character-rune-grid' aria-hidden='true'>
                                {character.runes.map((rune) => (
                                    <span key={rune.type} className='character-rune'>
                                        <RuneCount rune={rune} />
                                    </span>
                                ))}
                            </span>
                        </button>
                    </li>
                )
            }
        )}
    </ul>
)

/** A small form to add a character that is not in the roster. */
export const CustomCharacterForm = ({ onAdd }: { onAdd: (name: string) => void }) => {
    const [name, setName] = useState('')
    const submit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()
        if (name.trim() === '') return
        onAdd(name.trim())
        setName('')
    }
    return (
        <form className='inline-form' onSubmit={submit}>
            <label className='form-field'>
                <span>Custom character</span>
                <input
                    className='text-input'
                    value={name}
                    maxLength={40}
                    placeholder='Name'
                    onChange={(event) => {
                        setName(event.target.value)
                    }}
                />
            </label>
            <button type='submit' className='button button-secondary' disabled={name.trim() === ''}>
                Add
            </button>
        </form>
    )
}
