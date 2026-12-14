import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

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
