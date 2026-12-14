import type { KeyboardEvent } from 'react'
import { useId, useRef, useState } from 'react'
import type { CharacterName } from '../enums'
import { catalogClass } from '../domain/progress'
import { BOXES, DEFAULT_CHARACTERS } from '../k'
import type { Character } from '../types'
import ClassIcon from './class-icon'
import RuneCount from './rune-count'

type Props = {
    selected: CharacterName[]
    onToggle: (name: CharacterName) => void
    /** Roster characters that cannot be picked (already in the campaign). */
    unavailable?: CharacterName[]
}

/** The class line of a roster card: the class, or none for a hero who never takes one. */
const classLabel = (character: Character): string => character.heroClass ?? 'No class'

/** One roster card: a toggle with the name, the class and the default bag of the hero. */
const PickCard = ({
    character,
    isSelected,
    onToggle
}: {
    character: Character
    isSelected: boolean
    onToggle: (name: CharacterName) => void
}) => (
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
        <span className='pick-class'>{classLabel(character)}</span>
        {character.runes ? (
            <span className='character-rune-grid' aria-hidden='true'>
                {character.runes.map((rune) => (
                    <span key={rune.type} className='character-rune'>
                        <RuneCount rune={rune} />
                    </span>
                ))}
            </span>
        ) : (
            <span className='pick-no-bag'>Bag and health from your hero card</span>
        )}
    </button>
)

/** The game roster as grids of toggle cards, one per box. A box with no hero left is hidden. */
export const RosterPicker = ({ selected, onToggle, unavailable = [] }: Props) => {
    const id = useId()
    return (
        <div className='roster-picker'>
            {BOXES.map((box, index) => {
                const heroes = DEFAULT_CHARACTERS.filter(
                    (character) => character.box === box && !unavailable.includes(character.name)
                )
                if (heroes.length === 0) return null
                const headingId = `${id}-box-${index}`
                return (
                    <section key={box} className='roster-box'>
                        <h3 id={headingId} className='roster-box-heading'>
                            {box}
                        </h3>
                        <ul className='character-grid' aria-labelledby={headingId}>
                            {heroes.map((character) => (
                                <li key={character.slug}>
                                    <PickCard
                                        character={character}
                                        isSelected={selected.includes(character.name)}
                                        onToggle={onToggle}
                                    />
                                </li>
                            ))}
                        </ul>
                    </section>
                )
            })}
        </div>
    )
}

/**
 * A small field to add a character that is not in the roster. Not a `<form>`: it sits in the New
 * campaign form; a nested form is invalid HTML and reloaded the page in Chrome (#34). Add and
 * Enter add the name and submit no form.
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
