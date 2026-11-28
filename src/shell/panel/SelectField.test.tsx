// Tests of the select field's option list: plain options render as before, a group renders as an
// <optgroup label> with its own options, and a change hands its value to onChange.
//
// No DOM library (jsdom, happy-dom, @testing-library) is installed in this repo, so the markup comes
// from react-dom/server. The change handler is checked by calling the function component directly,
// which gives the element tree: its <select> props carry onChange, and a fake event runs it.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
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

describe('SelectField options', () => {
  it('renders a flat list without optgroup', () => {
    const html = renderToStaticMarkup(<SelectField value="door" options={FLAT} onChange={() => {}} />)
    expect(html).not.toContain('<optgroup')
    // The current value carries selected="", the other option does not.
    expect(html).toContain('<option value="door" selected="">Door</option>')
    expect(html).toContain('<option value="window">Window</option>')
  })

  it('renders a group as an optgroup with its label and its options', () => {
    const html = renderToStaticMarkup(<SelectField value="bed" options={GROUPED} onChange={() => {}} />)
    expect(html).toContain('<optgroup label="Beds">')
    expect(html).toContain('<optgroup label="Rugs">')
    // The options of a group stay between its own tags.
    const beds = html.slice(html.indexOf('<optgroup label="Beds">'), html.indexOf('</optgroup>'))
    expect(beds).toContain('<option value="bed" selected="">Bed</option>')
    expect(beds).toContain('<option value="cot">Baby cot</option>')
    // A plain option between two groups is not wrapped.
    expect(html).toContain('</optgroup><option value="plain">Plain option</option><optgroup label="Rugs">')
    // A disabled option keeps its flag.
    expect(html).toContain('<option value="rug" disabled="">Rug</option>')
  })

  it('shows the current value as the selected option', () => {
    const html = renderToStaticMarkup(<SelectField value="cot" options={GROUPED} onChange={() => {}} />)
    expect(html).toContain('<option value="cot" selected="">Baby cot</option>')
    expect(html.match(/selected=""/g)).toHaveLength(1)
  })

  it('tells a group from a plain option', () => {
    expect(isSelectOptionGroup({ group: 'Beds', options: [] })).toBe(true)
    expect(isSelectOptionGroup({ value: 'bed', label: 'Bed' })).toBe(false)
  })

  it('gives the chosen value to onChange', () => {
    const onChange = vi.fn()
    const el = SelectField({ value: 'bed', options: GROUPED, onChange }) as ReactElement<{
      onChange: (e: { target: { value: string } }) => void
    }>
    el.props.onChange({ target: { value: 'rug' } })
    expect(onChange).toHaveBeenCalledExactlyOnceWith('rug')
  })

  it('keeps the id, name, aria-label, disabled and class of the select', () => {
    const html = renderToStaticMarkup(
      <SelectField
        id="model"
        name="model"
        ariaLabel="Furniture 3D model"
        disabled
        className="w-full"
        value="bed"
        options={GROUPED}
        onChange={() => {}}
      />,
    )
    expect(html).toContain('id="model"')
    expect(html).toContain('name="model"')
    expect(html).toContain('aria-label="Furniture 3D model"')
    expect(html).toContain('disabled=""')
    expect(html).toContain('w-full')
  })
})
