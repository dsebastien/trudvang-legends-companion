import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Keeps the screen on through the Screen Wake Lock API.
 * The browser releases the lock when the page is hidden, so the hook takes it again when the page comes back.
 */
export const useWakeLock = () => {
    const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
    const [enabled, setEnabled] = useState(false)
    const sentinel = useRef<WakeLockSentinel | null>(null)
    /** True while the user wants the screen on. A request that ends after a switch-off releases its lock. */
    const wanted = useRef(false)

    const release = useCallback(async () => {
        const current = sentinel.current
        sentinel.current = null
        await current?.release()
    }, [])

    const request = useCallback(async (): Promise<boolean> => {
        try {
            await release()
            const lock = await navigator.wakeLock.request('screen')
            if (!wanted.current) {
                await lock.release()
                return false
            }
            sentinel.current = lock
            return true
        } catch (error) {
            console.warn('Could not keep the screen on.', error)
            return false
        }
    }, [release])

    const toggle = useCallback(async () => {
        if (enabled) {
            wanted.current = false
            setEnabled(false)
            await release()
            return
        }
        wanted.current = true
        if (await request()) setEnabled(true)
        else wanted.current = false
    }, [enabled, release, request])

    useEffect(() => {
        if (!enabled) return
        const onVisible = () => {
            if (document.visibilityState !== 'visible') return
            void request().then((ok) => {
                if (!ok && wanted.current) {
                    wanted.current = false
                    setEnabled(false)
                }
            })
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
            document.removeEventListener('visibilitychange', onVisible)
            wanted.current = false
            void release()
        }
    }, [enabled, release, request])

    return { supported, enabled, toggle }
}
