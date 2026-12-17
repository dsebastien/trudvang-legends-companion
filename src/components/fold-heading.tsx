import type { Ref } from 'react'

type Props = {
    id: string
    /** The id of the body that the toggle shows and hides. */
    bodyId: string
    open: boolean
    onToggle: () => void
    children: string
    /** A ref and a tab index let code focus the heading, for example after a removal. */
    headingRef?: Ref<HTMLHeadingElement>
    focusable?: boolean
}

/** The heading of a panel that folds: its title is a button with the "Show ▾" / "Hide ▴" mark. */
const FoldHeading = ({ id, bodyId, open, onToggle, children, headingRef, focusable }: Props) => (
    <h2 id={id} className='fold-heading' ref={headingRef} tabIndex={focusable ? -1 : undefined}>
        <button
            type='button'
            className='fold-toggle'
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={onToggle}
        >
            {children}
            <span className='fold-state' aria-hidden='true'>
                {open ? 'Hide ▴' : 'Show ▾'}
            </span>
        </button>
    </h2>
)

export default FoldHeading
