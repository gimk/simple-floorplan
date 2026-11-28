// Row of color swatches (28 px) plus a "+" swatch that opens the native color picker.
import { useId } from 'react'
import { Plus } from 'lucide-react'

export type ColorRowProps = {
  /** Accessible name of the group, e.g. "Room color". */
  label: string
  colors: readonly string[]
  /** Selected color (any CSS hex), compared without case. */
  value?: string | null
  onChange: (color: string) => void
  /** Hide the custom "+" picker. */
  noCustom?: boolean
  disabled?: boolean
  className?: string
}

export function ColorRow({ label, colors, value, onChange, noCustom, disabled, className }: ColorRowProps) {
  const pickerId = useId()
  const current = value?.toLowerCase()
  const isCustom = !!current && !colors.some((c) => c.toLowerCase() === current)
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-1.5 ${className ?? ''}`}>
      {colors.map((c) => {
        const active = c.toLowerCase() === current
        return (
          <button
            key={c}
            type="button"
            title={c}
            aria-label={c}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(c)}
            style={{ backgroundColor: c }}
            className={`h-8 w-8 shrink-0 rounded-none border border-rule disabled:opacity-50 pointer-coarse:h-11 pointer-coarse:w-11 ${
              active ? 'outline outline-2 outline-offset-1 outline-ink' : 'hover:border-ink'
            }`}
          />
        )
      })}
      {!noCustom && (
        <label
          htmlFor={pickerId}
          title="Custom color"
          className={`relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-none border border-dashed border-rule bg-paper text-ink-2 hover:border-ink focus-within:outline-2 focus-within:outline-ink pointer-coarse:h-11 pointer-coarse:w-11 ${
            isCustom ? 'outline outline-2 outline-offset-1 outline-ink' : ''
          }`}
          style={isCustom ? { backgroundColor: value ?? undefined } : undefined}
        >
          {!isCustom && <Plus size={14} strokeWidth={1.25} aria-hidden="true" />}
          <input
            id={pickerId}
            type="color"
            aria-label="Custom color"
            disabled={disabled}
            value={isCustom && value ? value : '#c2410c'}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      )}
    </div>
  )
}
