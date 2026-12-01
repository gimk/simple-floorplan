// Page list at the top of the left panel (every mode), like the page list of a drawing set:
// one row per page, the active one marked. A click on a row shows that page, a double-click or
// F2 renames it, and the row menu renames, duplicates, moves up / down and deletes.
// Beton & Verre (light, 0 px radius, no shadows), built from the shared sidebar primitives in
// src/shell/panel. Units: cm.
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { ArrowDown, ArrowUp, Copy, Ellipsis, Pencil, Plus, Trash2 } from 'lucide-react'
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
  ROW,
  ROW_OFF,
  ROW_ON,
  TextField,
} from '../../shell/panel'
import { setActivePage, useActivePageId } from './activePage'
import { addPageWithArtboard, deletePageAndShow, duplicatePageAndShow, movePageBy, renamePageTo } from './pageActions'

/** One row of the row menu: icon, label, action. Same look as the shell "More actions" menu. */
const MENU_ITEM =
  'flex h-8 w-full min-w-0 items-center gap-2 border border-transparent bg-transparent px-2 text-left text-sm text-ink-2 hover:bg-slab-hover hover:text-ink active:bg-slab-press disabled:opacity-50 disabled:hover:bg-transparent pointer-coarse:h-11'

/** Stable empty list, so a document without pages does not re-render on every store change. */
const EMPTY_PAGES: Page[] = []

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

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

/** One page row: the row button, its menu, and the inline delete confirmation. */
function PageRow({
  page,
  index,
  count,
  active,
  lastPage,
  artboards,
  images,
  editing,
  onEdit,
  onStopEdit,
}: {
  page: Page
  index: number
  count: number
  active: boolean
  lastPage: boolean
  artboards: number
  images: number
  editing: boolean
  onEdit: () => void
  onStopEdit: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [refused, setRefused] = useState(false)

  const close = () => {
    setMenuOpen(false)
    setConfirming(false)
    setRefused(false)
  }

  const onRowKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'F2') {
      e.preventDefault()
      onEdit()
    }
  }

  return (
    <li className="flex flex-col gap-1">
      <div className="flex min-w-0 items-center gap-1">
        {editing ? (
          <NameField
            page={page}
            onCommit={(name) => {
              const kept = renamePageTo(page.id, name)
              if (kept) onStopEdit()
              return kept
            }}
            onCancel={onStopEdit}
          />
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
            className={`${ROW} flex min-h-8 min-w-0 flex-1 items-center gap-2 text-left pointer-coarse:min-h-11 ${
              active ? ROW_ON : ROW_OFF
            }`}
          >
            <span className={`min-w-0 flex-1 truncate text-sm text-ink ${active ? 'font-medium' : ''}`}>
              {page.name}
            </span>
            <span className={`shrink-0 font-mono tabular-nums ${MUTED}`}>{artboards}</span>
          </button>
        )}
        <IconButton
          label={`Page menu: ${page.name}`}
          icon={<Ellipsis size={16} strokeWidth={1.25} />}
          pressed={menuOpen}
          onClick={() => {
            setConfirming(false)
            setRefused(false)
            setMenuOpen((open) => !open)
          }}
        />
      </div>

      {menuOpen && (
        <div
          role="menu"
          aria-label={`Page menu: ${page.name}`}
          className="flex flex-col border border-rule bg-paper p-1"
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
              setMenuOpen(false)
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
            disabled={index === 0}
            onClick={() => {
              close()
              movePageBy(page.id, -1)
            }}
          >
            <ArrowUp size={14} strokeWidth={1.25} aria-hidden="true" /> Move up
          </button>
          <button
            type="button"
            role="menuitem"
            className={MENU_ITEM}
            disabled={index >= count - 1}
            onClick={() => {
              close()
              movePageBy(page.id, 1)
            }}
          >
            <ArrowDown size={14} strokeWidth={1.25} aria-hidden="true" /> Move down
          </button>
          <button
            type="button"
            role="menuitem"
            className={MENU_ITEM}
            disabled={lastPage}
            title={lastPage ? 'The project keeps at least one page' : undefined}
            onClick={() => {
              setMenuOpen(false)
              setConfirming(true)
            }}
          >
            <Trash2 size={14} strokeWidth={1.25} aria-hidden="true" className="text-danger" /> Delete
          </button>
        </div>
      )}

      {confirming && (
        <div role="group" aria-label={`Confirm delete page ${page.name}`} className="flex flex-col gap-2 border border-rule p-2">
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

      {refused && <EmptyHint>The project keeps at least one artboard.</EmptyHint>}
    </li>
  )
}

/** The page list of the left panel: header with the add button, then one row per page. */
export function PagesPanel() {
  const pages = useDoc((s) => s.doc.pages) ?? EMPTY_PAGES
  const doc = useDoc((s) => s.doc)
  const activeId = useActivePageId()
  const [editingId, setEditingId] = useState<string | null>(null)

  return (
    <PanelSection
      title="Pages"
      actions={<IconButton label="Add page" icon={<Plus size={14} strokeWidth={1.25} />} onClick={() => addPageWithArtboard()} />}
    >
      {/* The list scrolls on its own and never takes more than about 30% of the panel height. */}
      <ul aria-label="Project pages" className="flex max-h-[30dvh] flex-col gap-1 overflow-y-auto overscroll-contain">
        {pages.map((page, index) => (
          <PageRow
            key={page.id}
            page={page}
            index={index}
            count={pages.length}
            active={page.id === activeId}
            lastPage={pages.length <= 1}
            artboards={artboardsOnPage(doc, page.id).length}
            images={refImagesOnPage(doc, page.id).length}
            editing={editingId === page.id}
            onEdit={() => setEditingId(page.id)}
            onStopEdit={() => setEditingId(null)}
          />
        ))}
      </ul>
    </PanelSection>
  )
}