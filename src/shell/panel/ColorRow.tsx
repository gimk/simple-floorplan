// Row of color swatches (28 px): the presets, then the custom colours saved in the project, then a
// "+" swatch that opens the native color picker.
import { useEffect, useId, useRef } from 'react'
import { Plus, X } from 'lucide-react'
import { useDoc } from '../../model/store'

export type ColorRowProps = {
  /** Accessible name of the group, e.g. "Room color". */
  label: string
  colors: readonly string[]
  /** Selected color (any CSS hex), compared without case. */
  value?: string | null
  onChange: (color: string) => void
  /** Hide the custom colours and the "+" picker. */
  noCustom?: boolean
  disabled?: boolean
  className?: string
}

/** One swatch of the row. */
export type ColorSwatch = {
  /** The colour, `#rrggbb`. */
  hex: string
  /** True when the colour is saved in the project palette (it then gets a remove button). */
  saved: boolean
}

/**
 * Swatches of a colour row, in display order: the presets, then the saved custom colours that are
 * not already presets, then the current colour when it is in neither list (so the user still sees
 * the selection).
 */
export function colorRowSwatches(
  colors: readonly string[],
  customColors: readonly string[],
  value?: string | null,
): ColorSwatch[] {
  const out: ColorSwatch[] = colors.map((c) => ({ hex: c, saved: false }))
  const known = (hex: string) => out.some((w) => w.hex.toLowerCase() === hex)
  for (const c of customColors) {
    const hex = c.toLowerCase()
    if (!known(hex)) out.push({ hex, saved: true })
  }
  const current = value?.toLowerCase()
  if (current && !known(current)) out.push({ hex: value as string, saved: false })
  return out
}

/**
 * Save a picked colour once, when the native `change` event fires. React's `onChange` is the
 * `input` event, which fires many times while the user drags in the picker; the native `change`
 * event fires on commit, when the picker closes. Returns the cleanup.
 */
export function watchColorCommit(
  el: Pick<HTMLInputElement, 'addEventListener' | 'removeEventListener'>,
  save: (hex: string) => void,
): () => void {
  const onCommit = (e: Event) => save((e.target as HTMLInputElement).value)
  el.addEventListener('change', onCommit)
  return () => el.removeEventListener('change', onCommit)
}

export function ColorRow({ label, colors, value, onChange, noCustom, disabled, className }: ColorRowProps) {
  const pickerId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const customColors = useDoc((s) => s.doc.customColors)
  const addCustomColor = useDoc((s) => s.addCustomColor)
  const removeCustomColor = useDoc((s) => s.removeCustomColor)
  const current = value?.toLowerCase()
  const saved = noCustom ? [] : (customColors ?? [])
  const swatches = colorRowSwatches(colors, saved, noCustom ? null : value)
  const pickerValue = current ?? (saved.length > 0 ? saved[saved.length - 1] : '#c2410c')

  // The native `change` event fires once, when the picker closes: save the colour there.
  useEffect(() => {
    const el = inputRef.current
    if (!el || noCustom) return
    return watchColorCommit(el, addCustomColor)
  }, [addCustomColor, noCustom])

  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-1.5 ${className ?? ''}`}>
      {swatches.map((w) => {
        const active = w.hex.toLowerCase() === current
        return (
          <div key={w.hex} className="group relative shrink-0">
            <button
              type="button"
              title={w.hex}
              aria-label={w.hex}
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onChange(w.hex)}
              style={{ backgroundColor: w.hex }}
              className={`block h-8 w-8 shrink-0 rounded-none border border-rule disabled:opacity-50 pointer-coarse:h-11 pointer-coarse:w-11 ${
                active ? 'outline outline-2 outline-offset-1 outline-ink' : 'hover:border-ink'
              }`}
            />
            {w.saved && (
              <button
                type="button"
                title="Remove color"
                aria-label={`Remove color ${w.hex}`}
                disabled={disabled}
                onClick={() => removeCustomColor(w.hex)}
                className="absolute -right-1.5 -top-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-none border border-rule bg-paper text-ink-2 opacity-0 hover:border-ink hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:h-5 pointer-coarse:w-5"
              >
                <X size={10} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        )
      })}
      {!noCustom && (
        <label
          htmlFor={pickerId}
          title="Custom color"
          className="relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-none border border-dashed border-rule bg-paper text-ink-2 hover:border-ink focus-within:outline-2 focus-within:outline-ink pointer-coarse:h-11 pointer-coarse:w-11"
        >
          <Plus size={14} strokeWidth={1.25} aria-hidden="true" />
          <input
            ref={inputRef}
            id={pickerId}
            type="color"
            aria-label="Custom color"
            disabled={disabled}
            value={pickerValue}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      )}
    </div>
  )
}
