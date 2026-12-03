// Tests of the dropdown trigger (SelectField). The closed field is a role="combobox" button that
// shows the label of the chosen option and keeps the id, the aria-label, the disabled flag, the
// class, the data-testid and the hidden input of the field. There is no native <select> any more.
//
// The listbox only exists while the field is open: it is a portal at the viewport position of the
// trigger, which needs a DOM. No DOM library (jsdom, happy-dom, @testing-library) is installed in
// this repo, so the rows, the keyboard walk and the popup position are covered on their pure
// functions in selectLogic.test.ts, and the markup here comes from react-dom/server.
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { SelectField, isSelectOptionGroup, type SelectChoice } from './SelectField'

const FLAT: readonly SelectChoice[] = [
  { value: 'door', label: 'Door' },
  { value: 'window', label: 'Window' },
]

const GROUPED: readonly SelectChoice[] = [
  { group: 'Beds', options: [{ value: 'bed', label: 'Bed' }, { value: 'cot', label: 'Baby cot' }] },
  { value: 'plain', label: 'Plain option' },
  { group: 'Rugs', options: [{ value: 'rug', label: 'Rug', disabled: true }] },
]

describe('SelectField trigger', () => {
  it('is a combobox button with the chosen label and no native select', () => {
    const html = renderToStaticMarkup(<SelectField value="door" options={FLAT} onChange={() => {}} />)
    expect(html).toContain('<button')
    expect(html).toContain('type="button"')
    expect(html).toContain('role="combobox"')
    expect(html).toContain('aria-haspopup="listbox"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toMatch(/aria-controls="[^"]+"/)
    expect(html).toContain('data-select-field')
    // The chosen label is the only text of a closed field.
    expect(html).toContain('>Door</span>')
    expect(html).not.toContain('>Window<')
    // The listbox and its options only exist while the field is open.
    expect(html).not.toContain('role="listbox"')
    expect(html).not.toContain('role="option"')
    expect(html).not.toContain('<select')
    expect(html).not.toContain('<option')
    // The chevron points down, and no active option is marked.
    expect(html).toContain('<svg')
    expect(html).not.toContain('rotate-180')
    expect(html).not.toContain('aria-activedescendant')
  })

  it('shows the label of an option that sits in a group, without the group header', () => {
    const html = renderToStaticMarkup(<SelectField value="cot" options={GROUPED} onChange={() => {}} />)
    expect(html).toContain('>Baby cot</span>')
    expect(html).not.toContain('>Bed<')
    expect(html).not.toContain('Beds')
    expect(html).not.toContain('Rugs')
  })

  it('keeps the id, the aria-label, the disabled flag and the class of the field', () => {
    const html = renderToStaticMarkup(
      <SelectField
        id="model"
        ariaLabel="Furniture 3D model"
        disabled
        className="w-full"
        value="bed"
        options={GROUPED}
        onChange={() => {}}
      />,
    )
    expect(html).toContain('id="model"')
    expect(html).toContain('aria-label="Furniture 3D model"')
    expect(html).toContain('disabled=""')
    expect(html).toContain('w-full')
    // The shared field look of the panel primitives.
    expect(html).toContain('border-rule')
    expect(html).toContain('bg-paper')
    expect(html).toContain('pointer-coarse:h-11')
    expect(html).toContain('rounded-none')
  })

  it('takes the aria-label prop spelling and the data-testid of the trigger', () => {
    const html = renderToStaticMarkup(
      <SelectField aria-label="Artboard page" testId="wall-add-opening-kind" value="door" options={FLAT} onChange={() => {}} />,
    )
    expect(html).toContain('aria-label="Artboard page"')
    expect(html).toContain('data-testid="wall-add-opening-kind"')
  })

  it('adds a hidden input when the field has a name, and none without one', () => {
    const named = renderToStaticMarkup(<SelectField name="model" value="cot" options={GROUPED} onChange={() => {}} />)
    expect(named).toContain('<input type="hidden" name="model" value="cot"')
    const plain = renderToStaticMarkup(<SelectField value="cot" options={GROUPED} onChange={() => {}} />)
    expect(plain).not.toContain('type="hidden"')
  })

  it('shows an empty label for a value that matches no option', () => {
    const html = renderToStaticMarkup(<SelectField value="gone" options={FLAT} onChange={() => {}} />)
    expect(html).toContain('<span class="min-w-0 flex-1 truncate"></span>')
  })

  it('tells a group from a plain option', () => {
    expect(isSelectOptionGroup({ group: 'Beds', options: [] })).toBe(true)
    expect(isSelectOptionGroup({ value: 'bed', label: 'Bed' })).toBe(false)
  })

  it('renders the same closed trigger for a searchable field, and no search box', () => {
    const plain = renderToStaticMarkup(<SelectField ariaLabel="Model" value="cot" options={GROUPED} onChange={() => {}} />)
    const searchable = renderToStaticMarkup(
      <SelectField ariaLabel="Model" searchable value="cot" options={GROUPED} onChange={() => {}} />,
    )
    expect(searchable).toBe(plain)
    // The search box lives in the popup, which only exists while the field is open.
    expect(searchable).not.toContain('data-select-search')
    expect(searchable).not.toContain('Search Model')
    expect(searchable).not.toContain('type="text"')
  })
})
