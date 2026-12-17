/**
 * The tap targets of the panels used at the table with one hand (combat, test, hero board): the
 * CSS keeps each one at least 44 px high (and 44 px wide for a square one) at every width, which
 * tap-targets.test.ts checks in App.css. A test of a panel checks that each of its controls is
 * one of them.
 */
export const TAP_FLOOR = 44

export type TapTarget = {
    /** A selector of the control: a class, or a class and an element inside it. */
    selector: string
    /** A square control (a − or + button): its width has the floor too. */
    square?: boolean
    /**
     * A control that looks smaller than the floor: its hit area is an `::after` of the floor size
     * around it, inside its card, and the CSS declares that box instead of a floor on the control.
     */
    hitArea?: boolean
}

export const TAP_TARGETS: TapTarget[] = [
    { selector: '.button' },
    { selector: '.button-small' },
    { selector: '.feat-discard', hitArea: true },
    { selector: '.rune-adjust-button', square: true },
    { selector: '.rune-slot.is-button', square: true },
    { selector: '.stepper-button', square: true },
    { selector: '.stepper-number' },
    { selector: '.choice-chip' },
    { selector: '.feat-choice' },
    { selector: '.test-type' },
    { selector: '.target-stepper button', square: true },
    { selector: '.free-draw-count' },
    { selector: '.status-choice' },
    { selector: '.status-remove', square: true },
    { selector: '.segmented button' },
    { selector: '.feat-mode-select' },
    { selector: '.combat-start-hero .check-field' },
    { selector: '.combat-start-map .check-field' },
    { selector: '.fold-toggle' },
    { selector: '.text-link', square: true },
    { selector: '.check-field' },
    { selector: '.title-check' }
]

/** True when the element is one of the tap targets that the CSS keeps at 44 px at least. */
export const isTapTarget = (element: Element): boolean =>
    TAP_TARGETS.some(({ selector }) => element.matches(selector))

/** The accessible names (or text) of the controls that are not such tap targets. */
export const smallControls = (controls: HTMLElement[]): string[] =>
    controls
        .filter((control) => !isTapTarget(control))
        .map(
            (control) =>
                `${control.getAttribute('aria-label') ?? control.textContent} (${control.className})`
        )
