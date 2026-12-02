// Escape cancels the draft: it must NOT reach `onCommit`.
//
// The trap: Escape blurs the field, and the DOM fires `blur` BEFORE the re-render that clears the
// draft. `onBlur` therefore still sees the typed text in its closure, and without the `cancellingRef`
// flag of TextField.tsx it commits the text the user just cancelled (page rename showed it).
//
// No DOM library (jsdom, happy-dom, @testing-library) is installed in this repo, so the component is
// rendered with a minimal hook runtime: `react` is mocked, `useState` / `useRef` / `useId` work
// outside a renderer, and one "render" is one call of the function component. The element tree it
// returns carries the real handlers (onChange, onKeyDown, onBlur). The DOM node of the ref is a fake
// input whose `blur()` calls `onBlur` at once, exactly like the browser does before React re-renders.
import { describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'

const hooks = vi.hoisted(() => {
  let slot = 0
  const states: unknown[] = []
  const setters: ((value: unknown) => void)[] = []
  const refs: { current: unknown }[] = []
  return {
    /** Start a render: the hook order starts again at the first slot. */
    begin() {
      slot = 0
    },
    reset() {
      slot = 0
      states.length = 0
      setters.length = 0
      refs.length = 0
    },
    useState<T>(init: T): [T, (value: T) => void] {
      const i = slot++
      if (!(i in states)) {
        states[i] = init
        setters[i] = (value: unknown) => {
          states[i] = value
        }
      }
      return [states[i] as T, setters[i] as (value: T) => void]
    },
    useRef<T>(init: T): { current: T } {
      const i = slot++
      if (!(i in refs)) refs[i] = { current: init }
      return refs[i] as { current: T }
    },
    useId(): string {
      slot += 1
      return `field-${slot}`
    },
  }
})

vi.mock('react', () => ({
  useState: hooks.useState,
  useRef: hooks.useRef,
  useId: hooks.useId,
}))

// Imported after the mock so the component gets the hook runtime above.
import { TextField } from './TextField'

/** The props the component puts on its input (or textarea); `ref` stands for the DOM node. */
type FieldProps = {
  value: string
  ref: { current: { blur: () => void } | null }
  onChange: (e: { target: { value: string } }) => void
  onKeyDown: (e: { key: string; preventDefault: () => void }) => void
  onBlur: () => void
}

/** The input (or textarea) element of the tree, at any depth. */
function findField(node: unknown, type: 'input' | 'textarea'): ReactElement<FieldProps> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findField(child, type)
      if (found) return found
    }
    return null
  }
  if (!node || typeof node !== 'object') return null
  const element = node as ReactElement<{ children?: unknown }>
  if (element.type === type) return element as ReactElement<FieldProps>
  if (!element.props) return null
  return findField(element.props.children, type)
}

const STORED = 'Plan A'
const TYPED = 'Kitchen'

/**
 * One render of the field, the way React does it: the hooks replay in order, and the DOM node is
 * attached to the ref (here a fake node whose `blur()` fires the `onBlur` of this same render).
 */
function render(
  props: {
    onCommit: (value: string) => boolean | void
    rows?: number
  },
): FieldProps {
  hooks.begin()
  const tree = TextField({
    value: STORED,
    onCommit: props.onCommit,
    ariaLabel: 'Artboard name',
    rows: props.rows,
  }) as ReactElement
  const field = findField(tree, props.rows ? 'textarea' : 'input')
  if (!field) throw new Error('the field element is missing')
  field.props.ref.current = { blur: () => field.props.onBlur() }
  return field.props
}

/** Type the new name, then re-render so the handlers see the draft (React does the same). */
function typeThenRerender(onCommit: (value: string) => boolean | void, rows?: number): FieldProps {
  render({ onCommit, rows }).onChange({ target: { value: TYPED } })
  const next = render({ onCommit, rows })
  expect(next.value).toBe(TYPED)
  return next
}

describe('TextField Escape', () => {
  it('does not commit the draft when Escape blurs the field', () => {
    hooks.reset()
    const onCommit = vi.fn(() => true)
    const field = typeThenRerender(onCommit)
    // Escape: the field is cancelled, then blurred — and that blur runs onBlur inside this call.
    field.onKeyDown({ key: 'Escape', preventDefault: () => {} })
    expect(onCommit).not.toHaveBeenCalled()
    // The next render shows the stored value again.
    expect(render({ onCommit }).value).toBe(STORED)
  })

  it('does not commit a cancelled draft in a textarea either', () => {
    hooks.reset()
    const onCommit = vi.fn(() => true)
    const field = typeThenRerender(onCommit, 4)
    field.onKeyDown({ key: 'Escape', preventDefault: () => {} })
    expect(onCommit).not.toHaveBeenCalled()
    expect(render({ onCommit, rows: 4 }).value).toBe(STORED)
  })

  it('still commits the draft on a plain blur (the harness sees the difference)', () => {
    hooks.reset()
    const onCommit = vi.fn(() => true)
    const field = typeThenRerender(onCommit)
    field.onBlur()
    expect(onCommit).toHaveBeenCalledExactlyOnceWith(TYPED)
  })

  it('commits on Enter and keeps Escape working afterwards', () => {
    hooks.reset()
    const onCommit = vi.fn(() => true)
    // Enter commits, then blurs: the second commit must stay a no-op for the same text.
    const field = typeThenRerender(onCommit)
    field.onKeyDown({ key: 'Enter', preventDefault: () => {} })
    expect(onCommit).toHaveBeenCalledWith(TYPED)
    // Escape after a committed value: nothing new to commit.
    hooks.reset()
    const afterCommit = vi.fn(() => true)
    const cancelled = render({ onCommit: afterCommit })
    cancelled.onKeyDown({ key: 'Escape', preventDefault: () => {} })
    expect(afterCommit).not.toHaveBeenCalled()
  })
})
