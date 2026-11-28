// Checkbox row and switch row: 44 px target on coarse pointers, one muted description line.
import { useId } from 'react'
import { MUTED } from './styles'

export type CheckboxRowProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  id?: string
  /** Passed to the input, e.g. `layer-notes` (kept for tests and other code). */
  name?: string
  disabled?: boolean
  /** Muted line under the label. */
  description?: string
  className?: string
}

/** Plain checkbox with its label. */
export function CheckboxRow({ label, checked, onChange, id, name, disabled, description, className }: CheckboxRowProps) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <div className={className}>
      <label htmlFor={inputId} className="relative flex min-h-8 cursor-pointer items-center gap-2 text-sm text-ink pointer-coarse:min-h-11">
        <input
          id={inputId}
          name={name}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 shrink-0 cursor-pointer rounded-none accent-ink disabled:cursor-not-allowed pointer-coarse:h-5 pointer-coarse:w-5"
        />
        <span className="min-w-0">{label}</span>
      </label>
      {description && <p className={`mt-0.5 pl-6 ${MUTED}`}>{description}</p>}
    </div>
  )
}

export type SwitchRowProps = CheckboxRowProps

/** Same state as a checkbox, drawn as a switch (`role="switch"`). */
export function SwitchRow({ label, checked, onChange, id, name, disabled, description, className }: SwitchRowProps) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <div className={className}>
      <label htmlFor={inputId} className="relative flex min-h-8 cursor-pointer items-center gap-2 text-sm text-ink pointer-coarse:min-h-11">
        <input
          id={inputId}
          name={name}
          type="checkbox"
          role="switch"
          aria-checked={checked}
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-3.5 w-7 shrink-0 rounded-none border border-ink bg-paper peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink peer-disabled:opacity-50 after:absolute after:left-px after:top-px after:h-2.5 after:w-2.5 after:rounded-none after:bg-ink after:content-[''] peer-checked:after:translate-x-3.5 peer-checked:after:bg-paper"
        />
        <span className="min-w-0">{label}</span>
      </label>
      {description && <p className={`mt-0.5 pl-9 ${MUTED}`}>{description}</p>}
    </div>
  )
}
