import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { serviceWorker } from './pwa/vite-plugin'

// https://vite.dev/config/
export default defineConfig({
    plugins: [react(), serviceWorker()],
    base: '/trudvang-legends-companion/',
    test: {
        environment: 'jsdom',
        setupFiles: ['./src/test/setup.ts'],
        // Return the text of a CSS file imported with ?raw (the style tests read App.css).
        css: { include: [/\.css\?raw$/] },
        clearMocks: true,
        restoreMocks: true,
        // The app-level tests click through whole flows: a busy machine can take more than 5 s.
        testTimeout: 15000
    }
})
