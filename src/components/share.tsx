import qrcode from 'qrcode-generator'
import {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type RefObject
} from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router'
import { AppContext } from '../store/app-context'
import { decodeShare, encodeShare, parseShared, shareUrl } from '../store/share'
import type { Campaign } from '../types'
import { HeroClassIcon } from './class-icon'
import { CampaignNotFound } from './play'

const PRIVACY = 'Anyone with this link can read the campaign.'
/**
 * Import replaces the entry of the link in the history of the tab, but the browser keeps the
 * address in its global history, payload included.
 */
const HISTORY = 'The link stays in the browser history.'

/** The quiet zone around a QR code: 4 modules (ISO/IEC 18004). */
const QR_MARGIN = 4

type QrMatrix = { size: number; path: string }

/**
 * The QR code of a text, as one SVG path, or null when the text is too long for any QR code.
 * Level L holds the most data: the link is long, and a screen has no stains to recover from.
 * API: https://github.com/kazuhikoarase/qrcode-generator/blob/master/js/README.md
 */
const qrMatrix = (text: string): QrMatrix | null => {
    try {
        // Type number 0: the library picks the smallest version that holds the data.
        const qr = qrcode(0, 'L')
        qr.addData(text, 'Byte')
        qr.make()
        const count = qr.getModuleCount()
        let path = ''
        for (let row = 0; row < count; row++)
            for (let col = 0; col < count; col++)
                if (qr.isDark(row, col)) path += `M${col + QR_MARGIN} ${row + QR_MARGIN}h1v1h-1z`
        return { size: count + QR_MARGIN * 2, path }
    } catch {
        return null
    }
}

const QrSvg = ({ matrix, className }: { matrix: QrMatrix; className: string }) => (
    <svg
        className={className}
        role='img'
        aria-label='QR code of the share link'
        viewBox={`0 0 ${String(matrix.size)} ${String(matrix.size)}`}
        shapeRendering='crispEdges'
    >
        <rect width={matrix.size} height={matrix.size} fill='#fff' />
        <path d={matrix.path} fill='#000' />
    </svg>
)

type FullScreenQrProps = {
    matrix: QrMatrix
    onClose: () => void
    /** The button that opened the overlay: it gets the focus back on close. */
    opener: RefObject<HTMLButtonElement | null>
}

/**
 * The code as wide as the shorter side of the screen, over the page, for a camera across the
 * table. A modal dialog: the page behind is inert and does not scroll; Esc or a tap anywhere
 * closes it, and the focus goes back to the button that opened it.
 */
const FullScreenQr = ({ matrix, onClose, opener }: FullScreenQrProps) => {
    const overlay = useRef<HTMLDivElement>(null)
    const close = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        const back = opener.current
        const root = document.documentElement
        const overflow = root.style.overflow
        root.style.overflow = 'hidden'
        // What a native modal dialog does: the rest of the page leaves the focus order and the
        // reading order of a screen reader.
        const others = Array.from(document.body.children).filter(
            (element) => element !== overlay.current && !element.hasAttribute('inert')
        )
        for (const element of others) element.setAttribute('inert', '')
        close.current?.focus()
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            onClose()
        }
        document.addEventListener('keydown', onKeyDown)
        return () => {
            document.removeEventListener('keydown', onKeyDown)
            for (const element of others) element.removeAttribute('inert')
            root.style.overflow = overflow
            back?.focus()
        }
    }, [onClose, opener])

    return createPortal(
        <div
            ref={overlay}
            className='share-qr-full'
            role='dialog'
            aria-modal='true'
            aria-label='Full-screen QR code'
            onClick={onClose}
        >
            <QrSvg matrix={matrix} className='share-qr-full-code' />
            {/* The tap on the overlay closes it: this button is the target of the focus and of
                the keyboard, and its click goes up to the overlay. */}
            <button ref={close} type='button' className='button button-quiet share-qr-full-close'>
                Close
            </button>
        </div>,
        document.body
    )
}

const QrCode = ({ text }: { text: string }) => {
    const matrix = useMemo(() => qrMatrix(text), [text])
    const [full, setFull] = useState(false)
    const open = useRef<HTMLButtonElement>(null)
    const onClose = useCallback(() => {
        setFull(false)
    }, [])
    if (!matrix)
        return (
            <p className='notice is-error'>
                This campaign is too big for a QR code. Send the link, or export it as JSON.
            </p>
        )
    return (
        <>
            <QrSvg matrix={matrix} className='share-qr' />
            <button
                ref={open}
                type='button'
                className='button button-secondary share-qr-open'
                onClick={() => {
                    setFull(true)
                }}
            >
                Full-screen code
            </button>
            {full && <FullScreenQr matrix={matrix} onClose={onClose} opener={open} />}
        </>
    )
}

const SharePanel = ({ campaign }: { campaign: Campaign }) => {
    const [link, setLink] = useState<string | null>(null)
    const [failed, setFailed] = useState(false)
    const [copied, setCopied] = useState<string | null>(null)

    useEffect(() => {
        let current = true
        encodeShare(campaign).then(
            (payload) => {
                if (current) setLink(shareUrl(window.location.href, payload))
            },
            (error: unknown) => {
                console.error('Could not make the share link.', error)
                if (current) setFailed(true)
            }
        )
        return () => {
            current = false
        }
    }, [campaign])

    const copy = async () => {
        if (link === null) return
        // Empty first: a screen reader announces the message again on each copy.
        setCopied(null)
        try {
            await navigator.clipboard.writeText(link)
            setCopied('Link copied.')
        } catch {
            setCopied('Could not copy: select the link and copy it.')
        }
    }

    return (
        <section className='rune-panel manage-panel share-panel' aria-labelledby='share-heading'>
            <div className='panel-heading'>
                <div>
                    <span className='section-kicker'>No file, no server</span>
                    <h2 id='share-heading'>Share campaign</h2>
                </div>
            </div>
            <p className='share-privacy'>{PRIVACY}</p>
            <p className='odds-caption'>
                Open the link, or scan the code, on another device to import the campaign. The draw
                logs and the undo steps stay on this device.
            </p>
            {failed ? (
                <p className='notice is-error'>Could not make the share link.</p>
            ) : link === null ? (
                <p className='odds-caption'>Making the link…</p>
            ) : (
                <>
                    <QrCode text={link} />
                    <div className='share-link-row'>
                        <input
                            className='text-input'
                            readOnly
                            value={link}
                            aria-label='Share link'
                            onFocus={(event) => {
                                event.currentTarget.select()
                            }}
                        />
                        <button
                            type='button'
                            className='button button-primary'
                            onClick={() => void copy()}
                        >
                            Copy link
                        </button>
                    </div>
                    <p className='odds-caption'>{`${link.length.toLocaleString()} characters`}</p>
                    <p className='odds-caption' role='status'>
                        {copied}
                    </p>
                </>
            )}
        </section>
    )
}

/** The share page of a campaign: its link and the QR code of the link. */
export const SharePage = () => {
    const { campaignId } = useParams()
    const [state] = useContext(AppContext)
    const campaign = state.campaigns.find((item) => item.id === campaignId)
    if (!campaign) return <CampaignNotFound />
    return (
        <main className='page-content'>
            <nav className='page-nav' aria-label='Page navigation'>
                <Link className='text-link' to={`/c/${campaign.id}`}>
                    ← Back to the table
                </Link>
                <Link className='text-link' to='/'>
                    All campaigns
                </Link>
            </nav>
            <section className='page-intro'>
                <p className='eyebrow'>Share</p>
                <h1>{campaign.name}</h1>
            </section>
            <SharePanel campaign={campaign} />
        </main>
    )
}

type Decoded = { raw: string } | { error: string } | null

/**
 * A share link opened on this device: a preview of the campaign it holds, and Import. The link
 * is untrusted input: it goes through the validation of a JSON import, and an error imports
 * nothing.
 */
export const SharedCampaign = () => {
    const { payload = '' } = useParams()
    const [state, dispatch] = useContext(AppContext)
    const navigate = useNavigate()
    const [decoded, setDecoded] = useState<Decoded>(null)
    const imported = useRef(false)
    const [importing, setImporting] = useState(false)

    useEffect(() => {
        let current = true
        decodeShare(payload).then(
            (raw) => {
                if (current) setDecoded({ raw })
            },
            (error: unknown) => {
                if (current)
                    setDecoded({
                        error: error instanceof Error ? error.message : 'The link is not valid.'
                    })
            }
        )
        return () => {
            current = false
        }
    }, [payload])

    const campaignIds = useMemo(
        () => state.campaigns.map((campaign) => campaign.id),
        [state.campaigns]
    )
    // Parsed with the ids of this device: a campaign whose id is in use shows with the new name
    // it gets on import.
    const result = useMemo((): { campaign: Campaign } | { error: string } | null => {
        if (decoded === null || 'error' in decoded) return decoded
        try {
            return { campaign: parseShared(decoded.raw, campaignIds) }
        } catch (error) {
            return { error: error instanceof Error ? error.message : 'The link is not valid.' }
        }
    }, [decoded, campaignIds])

    return (
        <main className='page-content'>
            <nav className='page-nav' aria-label='Page navigation'>
                <Link className='text-link' to='/'>
                    ← All campaigns
                </Link>
            </nav>
            <section className='page-intro'>
                <p className='eyebrow'>A shared campaign</p>
                <h1>Import a campaign</h1>
            </section>
            {result === null ? (
                <p className='odds-caption'>Reading the link…</p>
            ) : 'error' in result ? (
                <p className='notice is-error' role='alert'>
                    {result.error} Nothing was imported.
                </p>
            ) : (
                <section
                    className='rune-panel manage-panel share-panel'
                    aria-label='Shared campaign'
                >
                    <div className='panel-heading'>
                        <div>
                            <span className='section-kicker'>Campaign</span>
                            <h2>{result.campaign.name}</h2>
                        </div>
                    </div>
                    <ul className='share-heroes'>
                        {result.campaign.characters.map((hero) => (
                            <li key={hero.id} className='hero-with-class'>
                                <HeroClassIcon character={hero} size={16} />
                                {hero.name}
                            </li>
                        ))}
                    </ul>
                    <p className='share-privacy'>
                        {PRIVACY} {HISTORY}
                    </p>
                    <div className='share-link-row share-actions'>
                        <button
                            type='button'
                            className='button button-primary'
                            disabled={importing}
                            onClick={() => {
                                // Once: a double click must not import the campaign twice.
                                if (imported.current) return
                                imported.current = true
                                setImporting(true)
                                const { campaign } = result
                                dispatch({ type: 'campaign/import', campaigns: [campaign] })
                                // Replace: the link leaves the history of this tab (not the
                                // global history of the browser).
                                void navigate(`/c/${campaign.id}`, { replace: true })
                            }}
                        >
                            Import
                        </button>
                        <Link className='button button-quiet' to='/'>
                            Cancel
                        </Link>
                    </div>
                </section>
            )}
        </main>
    )
}
