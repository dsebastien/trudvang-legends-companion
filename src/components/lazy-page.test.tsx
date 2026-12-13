import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import LazyPage from './lazy-page'

const Throws = ({ error }: { error: Error }): never => {
    throw error
}

const chunkLoadError = () => {
    const error = new Error('Loading chunk 3 failed.')
    error.name = 'ChunkLoadError'
    return error
}

describe('LazyPage', () => {
    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
    })

    it.each([
        [
            'a dynamic import that failed',
            new TypeError('Failed to fetch dynamically imported module: x.js')
        ],
        ['a ChunkLoadError', chunkLoadError()]
    ])('asks to check the network after %s', (_name, error) => {
        render(
            <LazyPage>
                <Throws error={error} />
            </LazyPage>
        )
        expect(screen.getByRole('alert')).toHaveTextContent(
            'This page could not load. Check the network, then reload.'
        )
        expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    })

    it('says something went wrong for any other error', () => {
        render(
            <LazyPage>
                <Throws error={new Error('Cannot read properties of undefined')} />
            </LazyPage>
        )
        expect(screen.getByRole('alert')).toHaveTextContent(
            'Something went wrong on this page. Reload to try again.'
        )
        expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    })
})
