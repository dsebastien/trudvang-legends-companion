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
        clearMocks: true,
        restoreMocks: true
    }
})
