// Shared sidebar primitives (documentation/agent-guide.md). Feature panels import from
// '../shell/panel' (or the right relative path) and must not restyle fields themselves.
export { PanelSection, PanelToneCtx, PanelToneProvider } from './PanelSection'
export type { PanelSectionProps, PanelTone } from './PanelSection'
export { ActionBar } from './ActionBar'
export type { ActionBarItem, ActionBarProps } from './ActionBar'
export { Keycap } from './Keycap'
export type { KeycapProps } from './Keycap'
export { RowButton, RowList } from './ListRows'
export type { RowButtonProps, RowListProps } from './ListRows'
export { ChipGroup } from './ChipGroup'
export type { ChipGroupProps, ChipOption } from './ChipGroup'
export { FieldRow } from './FieldRow'
export type { FieldRowProps } from './FieldRow'
export { NumberField } from './NumberField'
export type { NumberFieldProps } from './NumberField'
export { RangeField } from './RangeField'
export type { RangeFieldProps } from './RangeField'
export { TextField } from './TextField'
export type { TextFieldProps } from './TextField'
export { SelectField } from './SelectField'
export type { SelectFieldProps, SelectOption } from './SelectField'
export { CheckboxRow, SwitchRow } from './CheckboxRow'
export type { CheckboxRowProps, SwitchRowProps } from './CheckboxRow'
export { Segmented } from './Segmented'
export type { SegmentedProps, SegmentedOption } from './Segmented'
export { StatGrid } from './StatGrid'
export type { StatGridProps, StatItem, StatTone } from './StatGrid'
export { IconButton } from './IconButton'
export type { IconButtonProps } from './IconButton'
export { BackLink } from './BackLink'
export type { BackLinkProps } from './BackLink'
export { ColorRow } from './ColorRow'
export type { ColorRowProps } from './ColorRow'
export { DangerButton } from './DangerButton'
export type { DangerButtonProps } from './DangerButton'
export { EmptyHint } from './EmptyHint'
export type { EmptyHintProps } from './EmptyHint'
export { formatCmInput, formatDecimal, formatM2, parseDecimal } from './number'
export {
  BAR_CELL,
  BTN,
  BTN_DANGER,
  BTN_PRIMARY,
  ERROR,
  FIELD_GAP,
  HEADING,
  HINT,
  INPUT,
  INPUT_BARE,
  INPUT_INVALID,
  INPUT_NUM,
  LABEL,
  MONO_CAPS,
  MUTED,
  ON_ARMED,
  PANEL_CARD,
  PRESSED,
  ROW,
  ROW_GAP,
  ROW_OFF,
  ROW_ON,
  SECTION_PAD,
  inputGroup,
} from './styles'
