import { useState } from 'react'
import { Box } from '../enums'

export const HERO_BOXES_KEY = 'trudvang-legends-companion:heroes-boxes'

/** Every box, in the order of the roster. */
export const ALL_BOXES: readonly Box[] = Object.values(Box)

/**
 * The boxes of a saved value. The value is `{"version":1,"boxes":[...]}`. A value that is missing,
 * damaged, of another version, or with no known box gives every box: the filter never hides every
 * hero because of a bad value. Unknown names are dropped.
 */
export const parseHeroBoxes = (raw: string | null): readonly Box[] => {
    if (raw === null) return ALL_BOXES
    try {
        const value: unknown = JSON.parse(raw)
        if (typeof value !== 'object' || value === null) return ALL_BOXES
        const { version, boxes } = value as { version?: unknown; boxes?: unknown }
        if (version !== 1 || !Array.isArray(boxes)) return ALL_BOXES
        const chosen = ALL_BOXES.filter((box) => boxes.includes(box))
        return chosen.length === 0 ? ALL_BOXES : chosen
    } catch {
        return ALL_BOXES
    }
}

const read = (): readonly Box[] => {
    try {
        return parseHeroBoxes(localStorage.getItem(HERO_BOXES_KEY))
    } catch {
        return ALL_BOXES
    }
}

/**
 * The boxes the Heroes page shows, saved on this device in one local storage key of its own:
 * never in the campaigns, so never in an export or a share link. A storage that refuses the write
 * keeps the choice for this visit only.
 */
export const useHeroBoxes = () => {
    const [boxes, setBoxes] = useState<readonly Box[]>(read)
    const set = (next: readonly Box[]) => {
        const ordered = ALL_BOXES.filter((box) => next.includes(box))
        if (ordered.length === 0) return
        setBoxes(ordered)
        try {
            localStorage.setItem(HERO_BOXES_KEY, JSON.stringify({ version: 1, boxes: ordered }))
        } catch {
            // Private mode or a full storage: the choice lasts until the page closes.
        }
    }
    return [boxes, set] as const
}
