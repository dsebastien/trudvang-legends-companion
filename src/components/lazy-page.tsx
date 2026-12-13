import { Component, Suspense, type ReactNode } from 'react'

type Props = { children: ReactNode }

/**
 * A page that loads on demand. When its code cannot load (offline with no cached copy, or an old
 * tab after a deploy), it says so instead of leaving the whole app blank.
 * https://react.dev/reference/react/lazy#troubleshooting
 */
class LoadError extends Component<Props, { failed: boolean }> {
    override state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    override render() {
        if (!this.state.failed) return this.props.children
        return (
            <main className='page-content'>
                <p className='notice is-error' role='alert'>
                    This page could not load. Check the network, then reload.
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
