// Width check for the desktop layout (Tailwind `md`: 768 px and wider).
import { useSyncExternalStore } from 'react'

export const DESKTOP_QUERY = '(min-width: 768px)'

/**
 * Phone viewer: a narrow window, or a coarse-pointer device that is short (a phone held sideways).
 * The app is a read-only viewer there. At 768 px and wider the full editor stays.
 */
export const MOBILE_VIEWER_QUERY = '(max-width: 767px), (pointer: coarse) and (max-height: 500px)'

/** Current answer to MOBILE_VIEWER_QUERY. Without matchMedia (server render, test) the answer is false. */
export const isMobileViewerNow = (): boolean =>
  typeof window === 'undefined' || typeof window.matchMedia !== 'function' ? false : window.matchMedia(MOBILE_VIEWER_QUERY).matches

/** Subscribe to changes of MOBILE_VIEWER_QUERY. Returns the unsubscribe function. */
export function subscribeMobileViewer(onChange: (viewer: boolean) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const mq = window.matchMedia(MOBILE_VIEWER_QUERY)
  const handler = () => onChange(mq.matches)
  mq.addEventListener('change', handler)
  return () => mq.removeEventListener('change', handler)
}

/** True while the app runs as the phone read-only viewer. Updates with the window. */
export function useIsMobileViewer(): boolean {
  return useSyncExternalStore(
    (onChange) => subscribeMobileViewer(onChange),
    isMobileViewerNow,
    () => false,
  )
}

/**
 * Pure part: is this media query result a desktop one?
 * Without a result (server render, test, old browser) the answer is "desktop".
 */
export const isDesktopMatch = (mq: { matches: boolean } | null | undefined): boolean => (mq ? mq.matches : true)

const getMedia = (): MediaQueryList | null =>
  typeof window === 'undefined' || typeof window.matchMedia !== 'function' ? null : window.matchMedia(DESKTOP_QUERY)

const subscribe = (onChange: () => void) => {
  const mq = getMedia()
  if (!mq) return () => {}
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

/** True at 768 px and wider. Updates when the window is resized across the limit. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, () => isDesktopMatch(getMedia()), () => true)
}

/** Reusable media query hook. Without matchMedia (server render, test) the result is false. */
export function useMediaQuery(query: string): boolean {
  const getMq = () =>
    typeof window === 'undefined' || typeof window.matchMedia !== 'function' ? null : window.matchMedia(query)
  return useSyncExternalStore(
    (onChange) => {
      const mq = getMq()
      if (!mq) return () => {}
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => getMq()?.matches ?? false,
    () => false,
  )
}
