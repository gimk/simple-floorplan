// Page list at the top of the left panel (every mode), like the page list of a drawing set:
// one row per page, the active one marked. A click on a row shows that page, a double-click or
// F2 renames it, a drag on the row moves it in the list, and the row menu renames, duplicates and
// deletes. The row menu floats OUTSIDE the panel frame (a portal at the viewport position of its
// trigger), so it is never clipped by the panel scroll box.
// Beton & Verre (light, 0 px radius, no shadows), built from the shared sidebar primitives in
// src/shell/panel. Units: cm.
import { useEffect, useRef, useState } from 'react'
import type { DragEvent, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Ellipsis, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react'
import { artboardsOnPage, refImagesOnPage } from '../../model/pages'
import { useDoc } from '../../model/store'
import type { Page } from '../../model/types'
import {
  BTN,
  DangerButton,
  EmptyHint,
  IconButton,
  MUTED,
  PanelSection,
  TextField,
} from '../../shell/panel'
import { setActivePage, useActivePageId } from './activePage'
import { addPageWithArtboard, deletePageAndShow, duplicatePageAndShow, movePageTo, renamePageTo, reorderTargetIndex } from './pageActions'
import { pageIndex } from './pageNav'

/** One row of the row menu: icon, label, action. Same look as the shell "More actions" menu. */
const MENU_ITEM =
  'flex h-8 w-full min-w-0 items-center gap-2 border border-transparent bg-transparent px-2 text-left text-sm text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press disabled:opacity-50 disabled:hover:bg-transparent pointer-coarse:h-11'

/** The floating menu: square, paper filled, 1 px ink rule. No shadow, no radius (Beton & Verre). */
const MENU_BOX = 'fixed z-50 flex min-w-36 flex-col border border-ink bg-paper p-1'

/** Room that the floating menu needs below its trigger, and that the viewport clamp keeps. */
const MENU_WIDTH = 150
const MENU_HEIGHT = 132

/** Stable empty list, so a document without pages does not re-render on every store change. */
const EMPTY_PAGES: Page[] = []

/** Half of a row means one interface: the top half drops before the row, the bottom half after. */
type DropEdge = 'before' | 'after'

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/**
 * Viewport position of the floating menu, from the box of its trigger. It floats to the RIGHT of
 * the trigger (so it leaves the left panel frame), and drops BELOW it when the viewport is too
 * narrow. The result keeps 8 px of viewport on every side.
 */
function menuPosition(rect: { top: number; bottom: number; right: number }): { top: number; left: number } {
  const below = rect.right + 6 + MENU_WIDTH > window.innerWidth
  const left = below ? Math.max(8, rect.right - 144) : rect.right + 6
  const top = below ? Math.min(rect.bottom + 4, window.innerHeight - MENU_HEIGHT) : Math.min(rect.top, window.innerHeight - MENU_HEIGHT)
  return { top: Math.max(8, top), left }
}

/** True when `node` holds the event target: a press inside the menu (or its trigger) keeps it open. */
function holds(node: Element | null, target: EventTarget | null): boolean {
  return !!node && !!target && target instanceof Node && node.contains(target)
}

/**
 * The rename field of one row: the shared text field, focused and selected as soon as it appears,
 * on Enter or blur it saves, on Escape it gives up (the shared field reverts its own draft, this
 * wrapper asks the row to go back to the plain button).
 */
function NameField({ page, onCommit, onCancel }: { page: Page; onCommit: (name: string) => boolean | void; onCancel: () => void }): ReactNode {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const input = box.current?.querySelector('input')
    input?.focus()
    input?.select()
  }, [])
  return (
    <div
      ref={box}
      className="min-w-0 flex-1"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          onCancel()
        }
      }}
    >
      <TextField ariaLabel={`Name of ${page.name}`} value={page.name} onCommit={onCommit} />
    </div>
  )
}

/** What the drag of one row needs: the panel owns `draggingId` / `dropTarget`, the row draws them. */
type RowDrag = {
  /** The `<li>` can start a drag: only when the row is not renaming and there are 2+ pages. */
  draggable: boolean
  /** This row is the one being dragged. */
  dragging: boolean
  /** Where the drop lands when this row is the hovered one, else null. */
  edge: DropEdge | null
  onStart: (e: DragEvent<HTMLLIElement>) => void
  onOver: (e: DragEvent<HTMLLIElement>) => void
  onDrop: (e: DragEvent<HTMLLIElement>) => void
  onEnd: () => void
}

/** One page row: the row button, its floating menu, and the inline delete confirmation. */
function PageRow({
  page,
  count,
  active,
  lastPage,
  artboards,
  images,
  editing,
  menuOpen,
  drag,
  onEdit,
  onStopEdit,
  onOpenMenu,
  onCloseMenu,
}: {
  page: Page
  count: number
  active: boolean
  lastPage: boolean
  artboards: number
  images: number
  editing: boolean
  menuOpen: boolean
  drag: RowDrag
  onEdit: () => void
  onStopEdit: () => void
  onOpenMenu: () => void
  onCloseMenu: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [refused, setRefused] = useState(false)
  /** Fixed viewport spot of the open menu; null before it opens. */
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null)
  const triggerRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = () => {
    setMenuPos(null)
    setConfirming(false)
    setRefused(false)
    onCloseMenu()
  }

  const toggleMenu = () => {
    setConfirming(false)
    setRefused(false)
    if (menuOpen) {
      close()
      return
    }
    const rect = triggerRef.current?.getBoundingClientRect()
    if (!rect) return
    setMenuPos(menuPosition(rect))
    onOpenMenu()
  }

  // The portal sits at the end of `body`, so Tab would reach the menu only after the whole page:
  // the first item takes the focus as soon as the menu opens.
  useEffect(() => {
    if (!menuOpen) return
    menuRef.current?.querySelector<HTMLButtonElement>('button:not([disabled])')?.focus()
  }, [menuOpen])

  // An open floating menu closes on Escape, on a press outside itself and its trigger, and on a
  // scroll or a resize: its fixed spot would drift away from the row it belongs to.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      close()
    }
    const onDown = (e: PointerEvent) => {
      if (holds(menuRef.current, e.target) || holds(triggerRef.current, e.target)) return
      close()
    }
    const onMove = () => close()
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  })

  const onRowKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'F2') {
      e.preventDefault()
      onEdit()
    }
  }

  const menu =
    menuOpen && menuPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Page menu: ${page.name}`}
            className={MENU_BOX}
            style={{ top: menuPos.top, left: menuPos.left }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                close()
              }
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close()
            }}
          >
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM}
              onClick={() => {
                setMenuPos(null)
                onCloseMenu()
                onEdit()
              }}
            >
              <Pencil size={14} strokeWidth={1.25} aria-hidden="true" /> Rename
            </button>
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM}
              onClick={() => {
                close()
                duplicatePageAndShow(page.id)
              }}
            >
              <Copy size={14} strokeWidth={1.25} aria-hidden="true" /> Duplicate
            </button>
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM}
              disabled={lastPage}
              title={lastPage ? 'The project keeps at least one page' : undefined}
              onClick={() => {
                setMenuPos(null)
                onCloseMenu()
                setConfirming(true)
              }}
            >
              <Trash2 size={14} strokeWidth={1.25} aria-hidden="true" className="text-danger" /> Delete
            </button>
          </div>,
          document.body,
        )
      : null

  return (
    <li
      className={`relative flex flex-col ${drag.dragging ? 'opacity-40' : ''}`}
      draggable={drag.draggable}
      onDragStart={drag.onStart}
      onDragOver={drag.onOver}
      onDrop={drag.onDrop}
      onDragEnd={drag.onEnd}
    >
      {/* Crisp 2 px accent line on the half of the row where the dragged page lands. */}
      {drag.edge === 'before' && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-0.5 z-10 h-0.5 bg-accent" />}
      {drag.edge === 'after' && <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-0.5 z-10 h-0.5 bg-accent" />}

      <div className="flex min-w-0 items-stretch">
        {editing ? (
          <div className="flex min-w-0 flex-1 items-center px-3 py-1">
            <NameField
              page={page}
              onCommit={(name) => {
                const kept = renamePageTo(page.id, name)
                if (kept) onStopEdit()
                return kept
              }}
              onCancel={onStopEdit}
            />
          </div>
        ) : (
          <button
            type="button"
            data-page-id={page.id}
            aria-current={active ? 'true' : undefined}
            aria-label={`Show page ${page.name}`}
            title={`Show ${page.name}`}
            onClick={() => setActivePage(page.id)}
            onDoubleClick={onEdit}
            onKeyDown={onRowKey}
            className={`flex min-h-8 min-w-0 flex-1 items-center gap-2 border-l-2 px-3 py-1.5 text-left pointer-coarse:min-h-11 ${
              active
                ? 'border-l-accent bg-accent-tint text-ink'
                : 'border-l-transparent bg-transparent text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press'
            }`}
          >
            {count > 1 && (
              <GripVertical
                size={12}
                strokeWidth={1.25}
                aria-hidden="true"
                className="shrink-0 cursor-grab text-ink-3 active:cursor-grabbing"
              />
            )}
            <span className={`min-w-0 flex-1 truncate text-sm ${active ? 'font-medium text-ink' : 'text-ink'}`}>
              {page.name}
            </span>
            <span className={`shrink-0 font-mono tabular-nums ${MUTED}`}>{artboards}</span>
          </button>
        )}
        <div ref={triggerRef} className="flex shrink-0 items-center pr-1">
          <IconButton
            label={`Page menu: ${page.name}`}
            icon={<Ellipsis size={16} strokeWidth={1.25} />}
            pressed={menuOpen}
            onClick={toggleMenu}
          />
        </div>
      </div>

      {menu}

      {confirming && (
        <div role="group" aria-label={`Confirm delete page ${page.name}`} className="mx-3 mt-1 mb-2 flex flex-col gap-2 border border-rule p-2">
          <p className="text-sm text-ink">Delete {page.name}?</p>
          <EmptyHint>
            {`This also deletes its ${plural(artboards, 'artboard')} and ${plural(images, 'reference image')}. You can undo it.`}
          </EmptyHint>
          <div className="flex gap-2">
            <DangerButton
              className="flex-1"
              onClick={() => {
                if (!deletePageAndShow(page.id)) {
                  setConfirming(false)
                  setRefused(true)
                } else {
                  close()
                }
              }}
            >
              Yes
            </DangerButton>
            <button type="button" className={`${BTN} flex-1`} onClick={close}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {refused && <EmptyHint className="px-3 pb-2">The project keeps at least one artboard.</EmptyHint>}
    </li>
  )
}

/**
 * The page list of the left panel: header with the add button, then one row per page. A drag on a
 * row moves that page: the panel keeps the row that is dragged and the row (and half of it) under
 * the pointer, the rows only draw them.
 */
export function PagesPanel() {
  const pages = useDoc((s) => s.doc.pages) ?? EMPTY_PAGES
  const doc = useDoc((s) => s.doc)
  const activeId = useActivePageId()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [menuPageId, setMenuPageId] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<{ pageId: string; edge: DropEdge } | null>(null)

  /** Half of the hovered row that the pointer is on. */
  const edgeOf = (e: DragEvent<HTMLLIElement>): DropEdge => {
    const rect = e.currentTarget.getBoundingClientRect()
    return e.clientY < rect.top + rect.height / 2 ? 'before' : 'after'
  }

  const dragOf = (page: Page): RowDrag => ({
    draggable: !editingId && pages.length > 1,
    dragging: draggingId === page.id,
    edge: dropTarget?.pageId === page.id && draggingId !== page.id ? dropTarget.edge : null,
    onStart: (e) => {
      if (editingId || pages.length <= 1) return
      setMenuPageId(null)
      setDraggingId(page.id)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', page.id)
    },
    onOver: (e) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      const edge = edgeOf(e)
      setDropTarget((cur) => (cur?.pageId === page.id && cur.edge === edge ? cur : { pageId: page.id, edge }))
    },
    onDrop: (e) => {
      e.preventDefault()
      const dragId = draggingId || e.dataTransfer.getData('text/plain')
      const from = pageIndex(pages, dragId)
      const target = pageIndex(pages, page.id)
      const toIndex = reorderTargetIndex(from, target, edgeOf(e))
      if (from >= 0 && target >= 0 && toIndex !== from) movePageTo(dragId, toIndex)
      setDraggingId(null)
      setDropTarget(null)
    },
    onEnd: () => {
      setDraggingId(null)
      setDropTarget(null)
    },
  })

  return (
    <PanelSection
      title="Pages"
      actions={<IconButton label="Add page" className="-mr-3" icon={<Plus size={16} strokeWidth={1.5} aria-hidden="true" />} onClick={() => addPageWithArtboard()} />}
    >
      {/* The list scrolls on its own and never takes more than about 30% of the panel height. */}
      {/* Full-bleed rows: the list spans the panel edge to edge, one hairline between pages. */}
      <ul
        aria-label="Project pages"
        className="-mx-3 -mt-3 -mb-3 flex max-h-[30dvh] flex-col divide-y divide-rule-hair overflow-y-auto overscroll-contain border-b-0"
      >
        {pages.map((page) => (
          <PageRow
            key={page.id}
            page={page}
            count={pages.length}
            active={page.id === activeId}
            lastPage={pages.length <= 1}
            artboards={artboardsOnPage(doc, page.id).length}
            images={refImagesOnPage(doc, page.id).length}
            editing={editingId === page.id}
            menuOpen={menuPageId === page.id}
            drag={dragOf(page)}
            onEdit={() => {
              setMenuPageId(null)
              setEditingId(page.id)
            }}
            onStopEdit={() => setEditingId(null)}
            onOpenMenu={() => setMenuPageId(page.id)}
            onCloseMenu={() => setMenuPageId((cur) => (cur === page.id ? null : cur))}
          />
        ))}
      </ul>
    </PanelSection>
  )
}
