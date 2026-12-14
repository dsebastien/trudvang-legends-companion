/** The input types that take no typed text: a key press on them may go to the app shortcuts. */
const NOT_TEXT = ['checkbox', 'radio']

/** True when a key press goes to a text field, so the app shortcuts must not react to it. */
export const isTyping = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement &&
    (target.isContentEditable ||
        ['TEXTAREA', 'SELECT'].includes(target.tagName) ||
        (target instanceof HTMLInputElement && !NOT_TEXT.includes(target.type)))

/** True for a radio button: its arrow keys move the choice of its group. */
export const isRadio = (target: EventTarget | null): boolean =>
    target instanceof HTMLInputElement && target.type === 'radio'
