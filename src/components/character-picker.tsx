import type { KeyboardEvent } from 'react'
import { useRef, useState } from 'react'
import type { CharacterName } from '../enums'
import { catalogClass } from '../domain/progress'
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
                                    <ClassIcon heroClass={catalogClass(character.name)} />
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

/**
 * A small field to add a character that is not in the roster. Not a `<form>`: it sits in the New
 * campaign form, and a nested form reloads the page in Chrome (the submit event stops at the outer
 * form, so React never handles it). Add and Enter add the name and submit no form.
 */
export const CustomCharacterForm = ({ onAdd }: { onAdd: (name: string) => void }) => {
    const [name, setName] = useState('')
    const input = useRef<HTMLInputElement>(null)
    const add = () => {
        if (name.trim() === '') return
        onAdd(name.trim())
        setName('')
        // Add turns disabled once the field is empty: keep the focus in the field.
        input.current?.focus()
    }
    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
        // Enter must not submit an ancestor form.
        event.preventDefault()
        add()
    }
    return (
        <div className='inline-form'>
            <label className='form-field'>
                <span>Custom character</span>
                <input
                    ref={input}
                    className='text-input'
                    value={name}
                    maxLength={40}
                    placeholder='Name'
                    onChange={(event) => {
                        setName(event.target.value)
                    }}
                    onKeyDown={onKeyDown}
                />
            </label>
            <button
                type='button'
                className='button button-secondary'
                disabled={name.trim() === ''}
                onClick={add}
            >
                Add
            </button>
        </div>
    )
}
