import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'

type Props = {
    /** The name of the group, and of the number field: "Attack total", "Number of Draugr". */
    label: string
    /** The words of the buttons: "One less Dark rune", "One more Dark rune". */
    unit: string
    value: number
    min: number
    /** No top by default. */
    max?: number
    onChange: (value: number) => void
    /** Shown before the number: a rune, a label. */
    children?: ReactNode
    /** A stepper on a row of its own. */
    wide?: boolean
    /**
     * A tap on the number opens a number field, for a value too big to reach with +. With no
     * tap, no field shows: the phone keyboard stays closed.
     */
    typeable?: boolean
    /** The number button of a typeable stepper, for the focus after a step of a form. */
    valueRef?: Ref<HTMLButtonElement>
    /** Puts the focus on the number button of a typeable stepper when it shows. */
    autoFocus?: boolean
    /** The id of a hint about the number. */
    describedBy?: string
}

/**
 * A minus button, the number shown large and a plus button, each at least 44 px high: the shared
 * stepper of the panels used at the table with one hand. Each button stops at its limit.
 */
const Stepper = ({
    label,
    unit,
    value,
    min,
    max = Number.POSITIVE_INFINITY,
    onChange,
    children,
    wide = false,
    typeable = false,
    valueRef,
    autoFocus = false,
    describedBy
}: Props) => {
    // The text of the number field while the player types: null while it is closed.
    const [typed, setTyped] = useState<string | null>(null)
    // The value before the field opened, for Escape.
    const before = useRef(value)
    const group = useRef<HTMLDivElement>(null)
    // Set when the field closes with Enter or Escape: the focus goes back to the number button
    // after the next render.
    const focusNumber = useRef(false)
    useEffect(() => {
        if (!focusNumber.current || typed !== null) return
        focusNumber.current = false
        group.current?.querySelector<HTMLButtonElement>('.stepper-number')?.focus()
    })
    const clamp = (number: number) => Math.min(max, Math.max(min, number))
    const close = (focus: boolean) => {
        focusNumber.current = focus
        setTyped(null)
    }
    const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Escape') {
            // Escape closes the field only, not the form around it.
            event.preventDefault()
            event.stopPropagation()
            onChange(before.current)
            close(true)
        } else if (event.key === 'Enter' && event.currentTarget.form === null) {
            event.preventDefault()
            close(true)
        }
    }
    return (
        <div
            ref={group}
            className={`stepper${wide ? ' is-wide' : ''}`}
            role='group'
            aria-label={label}
        >
            <button
                type='button'
                className='rune-adjust-button stepper-button'
                aria-label={`One less ${unit}`}
                disabled={value <= min}
                onClick={() => {
                    onChange(value - 1)
                }}
            >
                <span aria-hidden='true'>−</span>
            </button>
            <span className='stepper-value'>
                {children}
                {!typeable ? (
                    <strong>{value}</strong>
                ) : typed === null ? (
                    <button
                        ref={valueRef}
                        type='button'
                        className='stepper-number'
                        aria-label={`${label}: ${value}`}
                        aria-describedby={describedBy}
                        title='Tap to type the number'
                        autoFocus={autoFocus}
                        onClick={() => {
                            before.current = value
                            setTyped(String(value))
                        }}
                    >
                        {value}
                    </button>
                ) : (
                    <input
                        className='stepper-number stepper-field'
                        type='number'
                        inputMode='numeric'
                        aria-label={label}
                        aria-describedby={describedBy}
                        min={min}
                        max={Number.isFinite(max) ? max : undefined}
                        step={1}
                        value={typed}
                        autoFocus
                        onFocus={(event) => {
                            event.currentTarget.select()
                        }}
                        onChange={(event) => {
                            const text = event.target.value
                            // An empty field keeps the last number: the next digit gives the new one.
                            if (!/^\d+$/.test(text.trim())) {
                                setTyped(text)
                                return
                            }
                            // A number past a limit shows the limit at once, in the field too.
                            const number = clamp(Number(text))
                            setTyped(number === Number(text) ? text : String(number))
                            onChange(number)
                        }}
                        onKeyDown={onKey}
                        onBlur={() => {
                            close(false)
                        }}
                    />
                )}
            </span>
            <button
                type='button'
                className='rune-adjust-button stepper-button'
                aria-label={`One more ${unit}`}
                disabled={value >= max}
                onClick={() => {
                    onChange(value + 1)
                }}
            >
                <span aria-hidden='true'>+</span>
            </button>
        </div>
    )
}

export default Stepper
