/**
 * Day/night mode.
 *
 * The theme is an explicit opt-in: the `<html>` element carries the `dark`
 * class, the CSS does the rest, and the choice is remembered per browser. The
 * app never flips on its own when the operating system changes scheme.
 */

export const THEME_STORAGE_KEY = 'electrocalc-theme'

export type Theme = 'light' | 'dark'

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

export function nextTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark'
}

/**
 * Theme to apply on boot. Anything unreadable falls back to light, which is the
 * app's original look.
 */
export function resolveInitialTheme(stored: string | null | undefined): Theme {
  return isTheme(stored) ? stored : 'light'
}

/**
 * Label for the toggle, describing the action, not the current state.
 */
export function toggleLabel(theme: Theme): string {
  return theme === 'dark' ? 'Cambiar a modo día' : 'Cambiar a modo noche'
}
