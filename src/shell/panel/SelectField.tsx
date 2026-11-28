// Native select with the shared field look. Commits on change (one undo step).
// The options are flat by default; a group renders as <optgroup label> with its own options.
import { INPUT } from './styles'

export type SelectOption = { value: string; label: string; disabled?: boolean }

/** Options under one <optgroup> label. */
export type SelectOptionGroup = { group: string; options: readonly SelectOption[] }

/** One choice of a select: a plain option, or a group of options. */
export type SelectChoice = SelectOption | SelectOptionGroup

export type SelectFieldProps = {
  value: string
  options: readonly SelectChoice[]
  onChange: (value: string) => void
  id?: string
  name?: string
  ariaLabel?: string
  'aria-label'?: string
  disabled?: boolean
  className?: string
}

/** True when the choice is a group, not a plain option. */
export function isSelectOptionGroup(choice: SelectChoice): choice is SelectOptionGroup {
  return 'group' in choice
}

export function SelectField({ value, options, onChange, id, name, ariaLabel, 'aria-label': ariaLabelProp, disabled, className }: SelectFieldProps) {
  return (
    <select
      id={id}
      name={name}
      aria-label={ariaLabel ?? ariaLabelProp}
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`${INPUT} ${className ?? ''}`}
    >
      {options.map((choice) =>
        isSelectOptionGroup(choice) ? (
          <optgroup key={choice.group} label={choice.group}>
            {choice.options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ) : (
          <option key={choice.value} value={choice.value} disabled={choice.disabled}>
            {choice.label}
          </option>
        ),
      )}
    </select>
  )
}
