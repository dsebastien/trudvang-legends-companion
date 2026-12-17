/**
 * Functions that run inside the page, through Runtime.callFunctionOn. Each is self-contained:
 * the tool sends its source text, so it must not use anything from outside its body.
 */

export type Offender = { element: string; right: number }

export type Measure = {
    /** The box of the element in document coordinates, in CSS pixels. */
    box: { x: number; y: number; width: number; height: number }
    page: { overflows: boolean; scrollWidth: number; clientWidth: number; scrollHeight: number }
    element: { overflows: boolean; scrollWidth: number; clientWidth: number }
    /** Descendants that stick out past the right edge of the element, or of the page. */
    offenders: Offender[]
}

/** Measures `this` (an element) and the horizontal overflow of the page and of the element. */
export function measure(this: Element): Measure {
    const root = document.documentElement
    const isPage = this === root
    const rect = this.getBoundingClientRect()
    const limit = isPage ? root.clientWidth : Math.min(rect.right, root.clientWidth)
    const left = isPage ? 0 : Math.max(rect.left, 0)
    // A descendant inside a box that clips or scrolls does not stick out of the page.
    const clipped = (element: Element): boolean => {
        for (let node = element.parentElement; node && node !== this; node = node.parentElement)
            if (getComputedStyle(node).overflowX !== 'visible') return true
        return false
    }
    const describe = (element: Element): string => {
        const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`)
        const text = (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)
        return `${element.tagName.toLowerCase()}${classes.join('')}${text ? ` "${text}"` : ''}`
    }
    const sticking: Element[] = []
    for (const element of this.querySelectorAll('*')) {
        const box = element.getBoundingClientRect()
        if (box.width === 0 || box.height === 0) continue
        if ((box.right > limit + 1 || box.left < left - 1) && !clipped(element))
            sticking.push(element)
    }
    // The deepest ones name the cause: their ancestors only stick out because of them.
    const offenders: Offender[] = sticking
        .filter(
            (element) => !sticking.some((other) => other !== element && element.contains(other))
        )
        .slice(0, 5)
        .map((element) => ({
            element: describe(element),
            right: Math.round(element.getBoundingClientRect().right)
        }))
    const elementOverflows =
        this.scrollWidth > this.clientWidth + 1 ||
        rect.right > root.clientWidth + 1 ||
        rect.left < -1 ||
        offenders.length > 0
    return {
        box: {
            x: Math.max(0, rect.left + window.scrollX),
            y: Math.max(0, rect.top + window.scrollY),
            width: Math.ceil(isPage ? root.clientWidth : Math.min(rect.width, root.clientWidth)),
            height: Math.ceil(isPage ? root.scrollHeight : rect.height)
        },
        page: {
            overflows: root.scrollWidth > root.clientWidth + 1,
            scrollWidth: root.scrollWidth,
            clientWidth: root.clientWidth,
            scrollHeight: root.scrollHeight
        },
        element: {
            overflows: elementOverflows,
            scrollWidth: this.scrollWidth,
            clientWidth: this.clientWidth
        },
        offenders
    }
}

/** Waits for the web fonts and the images of the page, then for two frames. */
export async function settle(): Promise<void> {
    await document.fonts.ready
    await Promise.all(
        [...document.images]
            .filter((image) => !image.complete)
            .map(
                (image) =>
                    new Promise((resolve) => {
                        image.addEventListener('load', resolve, { once: true })
                        image.addEventListener('error', resolve, { once: true })
                    })
            )
    )
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}

export type SmallTarget = { element: string; width: number; height: number }

/**
 * The controls inside `this` that are less high or less wide than `floor` CSS pixels: the tap
 * targets that are too small. A check box or a radio button counts through its label, which the
 * player taps; a hidden control counts for nothing. The absolute `::after` box of a control counts
 * as its hit area.
 */
export function smallTargets(this: Element, floor: number): SmallTarget[] {
    const describe = (element: Element): string => {
        const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`)
        const name =
            element.getAttribute('aria-label') ??
            (element.textContent || '').trim().replace(/\s+/g, ' ')
        const text = name.slice(0, 30)
        return `${element.tagName.toLowerCase()}${classes.join('')}${text ? ` "${text}"` : ''}`
    }
    const seen = new Set<Element>()
    const found: SmallTarget[] = []
    const selector = 'button, a[href], input, select, textarea, summary, [role="button"]'
    for (const control of this.querySelectorAll(selector)) {
        if (control instanceof HTMLInputElement && control.type === 'hidden') continue
        const choice =
            control instanceof HTMLInputElement &&
            (control.type === 'checkbox' || control.type === 'radio')
        const target = choice ? (control.closest('label') ?? control) : control
        if (seen.has(target)) continue
        seen.add(target)
        const box = target.getBoundingClientRect()
        if (box.width === 0 || box.height === 0) continue
        if (getComputedStyle(target).visibility === 'hidden') continue
        // A small control may have an absolute ::after box around it that is its hit area: it must
        // contain the control, and take the taps.
        const after = getComputedStyle(target, '::after')
        let width = box.width
        let height = box.height
        if (
            after.content !== 'none' &&
            after.position === 'absolute' &&
            after.pointerEvents !== 'none' &&
            getComputedStyle(target).position !== 'static'
        ) {
            // The matrix of a translate, "matrix(a, b, c, d, e, f)": e and f move the box.
            const moved = /matrix\(([^)]*)\)/.exec(after.transform)?.[1]?.split(',').map(Number)
            const shiftX = moved?.[4] ?? 0
            const shiftY = moved?.[5] ?? 0
            const style = getComputedStyle(target)
            const left =
                box.left +
                (parseFloat(style.borderLeftWidth) || 0) +
                parseFloat(after.left) +
                shiftX
            const top =
                box.top + (parseFloat(style.borderTopWidth) || 0) + parseFloat(after.top) + shiftY
            const right = left + parseFloat(after.width)
            const bottom = top + parseFloat(after.height)
            if (
                left <= box.left + 0.5 &&
                top <= box.top + 0.5 &&
                right >= box.right - 0.5 &&
                bottom >= box.bottom - 0.5
            ) {
                width = right - left
                height = bottom - top
            }
        }
        if (height < floor - 0.5 || width < floor - 0.5)
            found.push({
                element: describe(target),
                width: Math.round(width),
                height: Math.round(height)
            })
    }
    return found
}

export type SmallText = { element: string; size: number }

/**
 * The elements inside `this` whose own text has a computed font size under `floor` CSS pixels:
 * the text too small to read. White space, hidden text and text with no box count for nothing.
 * Only text nodes count: not the values or placeholders of fields, ::before and ::after content,
 * or the inside of a closed details element (it has no box).
 */
export function smallText(this: Element, floor: number): SmallText[] {
    const describe = (element: Element): string => {
        const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`)
        const text = (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)
        return `${element.tagName.toLowerCase()}${classes.join('')}${text ? ` "${text}"` : ''}`
    }
    const skipped = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'])
    const seen = new Set<Element>()
    const found: SmallText[] = []
    const walker = document.createTreeWalker(this, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const element = node.parentElement
        if (!element || seen.has(element) || !(node.textContent ?? '').trim()) continue
        seen.add(element)
        if (skipped.has(element.tagName)) continue
        const box = element.getBoundingClientRect()
        if (box.width === 0 || box.height === 0) continue
        const style = getComputedStyle(element)
        if (style.visibility === 'hidden') continue
        const size = parseFloat(style.fontSize)
        if (size < floor - 0.005) found.push({ element: describe(element), size })
    }
    return found
}
