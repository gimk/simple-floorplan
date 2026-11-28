// The app is always light (Beton & Verre): no theme toggle, the stored preference and the system
// setting are ignored. The theme is set as data-theme on <html> (see index.css).

/** Set data-theme='light' and color-scheme: light on <html>. */
export function applyTheme(): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = 'light'
  document.documentElement.style.colorScheme = 'light'
}

/** Call once at app startup (module scope of App and of ShareViewer) so the first paint is light. */
export function initTheme(): void {
  applyTheme()
}
