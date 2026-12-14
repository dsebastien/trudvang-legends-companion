type Option<T extends string> = {
    value: T
    label: string
    /** A chip that cannot be chosen now: it shows, dimmed, and the arrow keys skip it. */
    disabled?: boolean
}

type Props<T extends string> = {
    /** The id of the visible label of the group: its accessible name. */
    labelledBy: string
    /** The name of the radio buttons, one per group on the page. */
    name: string
    options: Option<T>[]
    value: T
    onChange: (value: T) => void
    /** The chosen chip takes the focus when the group shows. */
    autoFocus?: boolean
}

/**
 * One choice among a few, as chips in a row that wraps: the chosen one is highlighted. Each chip
 * holds a radio button, so the group keeps the behavior of a radio group: its name, one tab stop,
 * and the arrow keys to move the choice.
 */
const ChoiceChips = <T extends string>({
    labelledBy,
    name,
    options,
    value,
    onChange,
    autoFocus = false
}: Props<T>) => (
    <div className='choice-chips' role='radiogroup' aria-labelledby={labelledBy}>
        {options.map((option) => {
            const chosen = option.value === value
            return (
                <label key={option.value} className={`choice-chip${chosen ? ' is-on' : ''}`}>
                    <input
                        type='radio'
                        className='choice-chip-input'
                        name={name}
                        checked={chosen}
                        disabled={option.disabled}
                        autoFocus={autoFocus && chosen}
                        onChange={() => {
                            onChange(option.value)
                        }}
                    />
                    <span>{option.label}</span>
                </label>
            )
        })}
    </div>
)

export default ChoiceChips
