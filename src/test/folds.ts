import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import {
    ATTACK_DECK_OPEN_KEY,
    CAMPAIGN_NOTES_OPEN_KEY,
    ENEMY_KINDS_OPEN_KEY,
    HERO_NOTES_OPEN_KEY,
    LUCK_OPEN_KEY,
    ODDS_OPEN_KEY,
    RECENT_DRAWS_OPEN_KEY
} from '../components/fold-keys'

/** The "Experience and feats" panel, folded by default. */
export const featsPanel = () => screen.getByRole('region', { name: 'Experience and feats' })

/** The button of the panel heading that folds and opens it. */
export const featsToggle = () =>
    within(featsPanel()).getByRole('button', { name: 'Experience and feats' })

/** Opens the "Experience and feats" panel when it is folded, and returns it. */
export const openFeats = async (user: UserEvent) => {
    if (featsToggle().getAttribute('aria-expanded') !== 'true') await user.click(featsToggle())
    return featsPanel()
}

/** The keys of the panels that start folded, for a test that needs them open (see fold-keys.ts). */
const FOLDED_PANEL_KEYS = [
    CAMPAIGN_NOTES_OPEN_KEY,
    ENEMY_KINDS_OPEN_KEY,
    ATTACK_DECK_OPEN_KEY,
    RECENT_DRAWS_OPEN_KEY,
    HERO_NOTES_OPEN_KEY,
    ODDS_OPEN_KEY,
    LUCK_OPEN_KEY
]

/** Sets the device flag of each panel that starts folded, as if the players had opened it. */
export const openFoldedPanels = () => {
    for (const key of FOLDED_PANEL_KEYS) localStorage.setItem(key, 'true')
}
