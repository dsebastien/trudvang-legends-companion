import { Component, Suspense, type ReactNode } from 'react'

type Props = { children: ReactNode }

/**
 * A page that loads on demand. When its code cannot load (offline with no cached copy, or an old
 * tab after a deploy), it says so instead of leaving the whole app blank.
 * https://react.dev/reference/react/lazy#troubleshooting
 */
/** The code of the page did not arrive: a dynamic import that failed, or a bundler chunk error. */
const isChunkLoadError = (error: unknown): boolean =>
    error instanceof Error &&
    (error.name === 'ChunkLoadError' || error.message.includes('dynamically imported module'))

type State = { failed: false } | { failed: true; chunk: boolean }

class LoadError extends Component<Props, State> {
    override state: State = { failed: false }

    static getDerivedStateFromError(error: unknown): State {
        return { failed: true, chunk: isChunkLoadError(error) }
    }

    override render() {
        if (!this.state.failed) return this.props.children
        return (
            <main className='page-content'>
                <p className='notice is-error' role='alert'>
                    {this.state.chunk
                        ? 'This page could not load. Check the network, then reload.'
                        : 'Something went wrong on this page. Reload to try again.'}
                </p>
                <div className='form-footer'>
                    <button
                        type='button'
                        className='button button-primary'
                        onClick={() => {
                            window.location.reload()
                        }}
                    >
                        Reload
                    </button>
                </div>
            </main>
        )
    }
}

const LazyPage = ({ children }: Props) => (
    <LoadError>
        <Suspense fallback={<main className='page-content' />}>{children}</Suspense>
    </LoadError>
)

export default LazyPage
