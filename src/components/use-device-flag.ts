import { useState } from 'react'

const read = (key: string, fallback: boolean): boolean => {
    try {
        const value = localStorage.getItem(key)
        return value === null ? fallback : value === 'true'
    } catch {
        return fallback
    }
}

/**
 * A yes or no setting of this device, such as an open panel, in a local storage key of its own:
 * never in the campaigns, so never in an export. A storage that refuses the write keeps the value
 * for this visit only.
 */
export const useDeviceFlag = (key: string, fallback: boolean) => {
    const [value, setValue] = useState(() => read(key, fallback))
    const set = (next: boolean) => {
        setValue(next)
        try {
            localStorage.setItem(key, String(next))
        } catch {
            // Private mode or a full storage: the value lasts until the page closes.
        }
    }
    return [value, set] as const
}
