// One labelled slider with its own numeric readout.
//   - top row: label left, compact number input (and unit) right
//   - bottom row: full-width range input, accent thumb
//   - both inputs write the same store value: the slider clamps nothing, the text clamps to [min, max]
import { INPUT_NUM, LABEL, MUTED } from './styles'

export interface RangeFieldProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
  disabled?: boolean
  testId?: string
  ariaLabel?: string
}

/** Range input plus a compact numeric field, kept in sync through `onChange`. */
export function RangeField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  disabled,
  testId,
  ariaLabel,
}: RangeFieldProps) {
  /** Text field: accept finite numbers only, then clamp to the slider bounds. */
  const commitNumber = (text: string) => {
    const parsed = Number(text)
    if (!Number.isFinite(parsed)) return
    onChange(Math.min(max, Math.max(min, parsed)))
  }

  return (
    <div data-testid={testId} className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <span className={`${LABEL} min-w-0 flex-1 truncate`}>{label}</span>
        <div className="flex w-24 shrink-0 items-center gap-1">
          <input
            type="number"
            data-testid={testId === undefined ? undefined : `${testId}-number`}
            aria-label={ariaLabel ?? label}
            value={value}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            onChange={(e) => commitNumber(e.target.value)}
            className={`${INPUT_NUM} text-right`}
          />
          {unit && <span className={`${MUTED} shrink-0 font-mono tabular-nums`}>{unit}</span>}
        </div>
      </div>
      <input
        type="range"
        data-testid={testId === undefined ? undefined : `${testId}-range`}
        aria-label={ariaLabel ?? label}
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer accent-accent disabled:cursor-not-allowed disabled:opacity-40"
      />
    </div>
  )
}
