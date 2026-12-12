import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Keeps the screen on through the Screen Wake Lock API.
 * The browser releases the lock when the page is hidden, so the hook takes it again when the page comes back.
 */
export const useWakeLock = () => {
    const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
    const [enabled, setEnabled] = useState(false)
    const sentinel = useRef<WakeLockSentinel | null>(null)

    const request = useCallback(async (): Promise<boolean> => {
        try {
            sentinel.current = await navigator.wakeLock.request('screen')
            return true
        } catch (error) {
            console.warn('Could not keep the screen on.', error)
            return false
        }
    }, [])

    const release = useCallback(async () => {
        const current = sentinel.current
        sentinel.current = null
        await current?.release()
    }, [])

    const toggle = useCallback(async () => {
        if (enabled) {
            await release()
            setEnabled(false)
        } else if (await request()) {
            setEnabled(true)
        }
    }, [enabled, release, request])

    useEffect(() => {
        if (!enabled) return
        const onVisible = () => {
            if (document.visibilityState === 'visible') void request()
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
            document.removeEventListener('visibilitychange', onVisible)
            void release()
        }
    }, [enabled, release, request])

    return { supported, enabled, toggle }
}
