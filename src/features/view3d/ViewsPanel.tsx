// Left panel of View mode: camera presets, live PNG export and the saved views of the active artboard.
// No Three.js import: the 3D work goes through the View3DHandle, so the lazy 3D chunk stays separate.
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Camera, ClipboardCopy, Download, Pencil, RefreshCw, Trash2 } from 'lucide-react'
import { newId } from '../../model/schema'
import { useDoc } from '../../model/store'
import { usePageArtboards } from '../pages/activePage'
import type { Artboard, SavedView } from '../../model/types'
import { ActionBar, BTN_PRIMARY, EmptyHint, IconButton, INPUT, PanelSection, SelectField } from '../../shell/panel'
import { useUi } from '../../shell/uiStore'
import { toast, undoToast } from '../toast'
import type { CameraPreset, CameraSnapshot, View3DHandle } from './cameraPresets'
import { pickArtboard } from './activeArtboard'
import { copyView3DPng, downloadView3DPng } from './exportPng'

const PRESETS: { preset: CameraPreset; label: string; title: string }[] = [
  { preset: 'fit', label: 'Fit', title: 'Fit the whole plan (R)' },
  { preset: 'top', label: 'Top', title: 'Top view' },
  { preset: 'iso-ne', label: 'NE', title: 'Isometric from the north-east' },
  { preset: 'iso-nw', label: 'NW', title: 'Isometric from the north-west' },
  { preset: 'iso-se', label: 'SE', title: 'Isometric from the south-east' },
  { preset: 'iso-sw', label: 'SW', title: 'Isometric from the south-west' },
]

type Props = { handleRef: RefObject<View3DHandle | null> }

const THUMB_DEBOUNCE_MS = 300
const THUMB_RETRY_MS = 400
const THUMB_MAX_RETRIES = 25

/** Everything that changes how a saved view looks from its own data. */
const cameraKey = (v: SavedView) => JSON.stringify([v.position, v.target, v.fov, v.projection, v.wallMode])

/**
 * In-memory preview of each saved view (blob URLs, never stored in the document).
 * Renders one at a time through the 3D handle, debounced when the scene changes, and revokes every URL it replaces.
 */
function useViewThumbnails(handleRef: RefObject<View3DHandle | null>, artboard: Artboard | undefined, views: SavedView[]) {
  const backdrop = useUi((s) => s.viewBackdrop)
  const shadows = useUi((s) => s.viewShadows)
  const simpleFurniture = useUi((s) => s.viewSimpleFurniture)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const cache = useRef(new Map<string, { key: string; url: string }>())
  const [sceneVersion, setSceneVersion] = useState(0)
  const [retry, setRetry] = useState(0)

  // Scene change = any artboard field other than `views` has a new identity (structural sharing keeps the rest equal).
  const prevArtboard = useRef<Artboard | undefined>(undefined)
  useEffect(() => {
    const prev = prevArtboard.current
    prevArtboard.current = artboard
    if (!prev || !artboard) return
    const keys = new Set([...Object.keys(prev), ...Object.keys(artboard)])
    for (const k of keys) {
      if (k === 'views') continue
      if ((prev as Record<string, unknown>)[k] !== (artboard as Record<string, unknown>)[k]) { setSceneVersion((n) => n + 1); return }
    }
  }, [artboard])

  const signature = views.map((v) => `${v.id}:${cameraKey(v)}`).join('|')
  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const store = cache.current
    const sceneKey = `${sceneVersion}|${backdrop}|${shadows}|${simpleFurniture}`

    // Drop thumbnails of deleted views.
    const live = new Set(views.map((v) => v.id))
    let removed = false
    for (const [id, entry] of store) {
      if (!live.has(id)) { URL.revokeObjectURL(entry.url); store.delete(id); removed = true }
    }
    if (removed) setUrls(Object.fromEntries([...store].map(([id, e]) => [id, e.url])))

    const pending = views.filter((v) => store.get(v.id)?.key !== `${cameraKey(v)}|${sceneKey}`)
    if (pending.length === 0) return
    const run = async () => {
      const handle = handleRef.current
      if (!handle) {
        // The lazy 3D chunk is not mounted yet: try again shortly.
        if (retry < THUMB_MAX_RETRIES) timer = setTimeout(() => { if (!cancelled) setRetry((n) => n + 1) }, THUMB_RETRY_MS)
        return
      }
      for (const v of pending) {
        if (cancelled) return
        const snap: CameraSnapshot = { position: v.position, target: v.target, fov: v.fov ?? 45, projection: v.projection ?? 'perspective', wallMode: v.wallMode }
        let url: string | null = null
        try { url = await handle.captureThumbnail(snap) } catch { url = null }
        if (!url) continue
        if (cancelled) { URL.revokeObjectURL(url); return }
        const old = store.get(v.id)
        if (old) URL.revokeObjectURL(old.url)
        store.set(v.id, { key: `${cameraKey(v)}|${sceneKey}`, url })
        setUrls(Object.fromEntries([...store].map(([id, e]) => [id, e.url])))
      }
    }
    timer = setTimeout(() => { void run() }, THUMB_DEBOUNCE_MS)
    return () => { cancelled = true; if (timer) clearTimeout(timer) }
    // `views` is covered by `signature` (and the ids it lists).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, sceneVersion, backdrop, shadows, simpleFurniture, retry, handleRef])

  useEffect(() => {
    const store = cache.current
    return () => { for (const e of store.values()) URL.revokeObjectURL(e.url); store.clear() }
  }, [])

  return urls
}

export function ViewsPanel({ handleRef }: Props) {
  const activeId = useUi((s) => s.activeArtboardId)
  const setUi = useUi((s) => s.set)
  // Only the artboards of the active page: the page list panel above switches pages.
  const artboards = usePageArtboards()
  const artboard = pickArtboard(artboards, activeId)
  const views = artboard?.views ?? []
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const thumbs = useViewThumbnails(handleRef, artboard, views)
  // Set when Enter or Escape ends a rename, so the blur caused by the input unmounting does not run it a second time.
  const renameDoneRef = useRef(false)

  const patchViews = (fn: (views: SavedView[]) => SavedView[]) => {
    if (!artboard) return
    const id = artboard.id
    useDoc.getState().update((d) => {
      const a = d.artboards.find((x) => x.id === id)
      if (a) a.views = fn(a.views ?? [])
    })
  }

  const liveName = `${artboard?.name || 'Plan'} 3D view`

  /** Run one PNG export at a time; a second click during the async work is ignored. */
  const runExport = async (view: SavedView | undefined, copy: boolean, name: string) => {
    if (busy) return
    setBusy(true)
    try {
      const blob = await handleRef.current?.capturePngBlob(view ? { view } : undefined)
      if (!blob) { toast('The 3D view is not ready', { kind: 'error' }); return }
      if (copy) await copyView3DPng(blob)
      else downloadView3DPng(blob, name)
    } catch (err) {
      toast(`Export failed: ${err instanceof Error ? err.message : String(err)}`, { kind: 'error' })
    } finally {
      setBusy(false)
    }
  }
  const exportLive = (copy: boolean) => runExport(undefined, copy, liveName)
  const exportSaved = (view: SavedView, copy: boolean) => runExport(view, copy, `${artboard?.name ?? ''} ${view.name}`)

  const saveCurrent = () => {
    const snap = handleRef.current?.getSnapshot()
    if (!snap) { toast('The 3D view is not ready', { kind: 'error' }); return }
    const name = `View ${views.length + 1}`
    patchViews((list) => [...list, { id: newId(), name, ...snap }])
    toast(`Saved "${name}"`, { kind: 'success' })
  }

  const updateCamera = (view: SavedView) => {
    const snap = handleRef.current?.getSnapshot()
    if (!snap) return
    patchViews((list) => list.map((v) => (v.id === view.id ? { ...v, ...snap } : v)))
    toast(`Updated "${view.name}"`, { kind: 'success' })
  }

  const remove = (view: SavedView) => {
    patchViews((list) => list.filter((v) => v.id !== view.id))
    undoToast(`Deleted "${view.name}"`, () => useDoc.getState().undo())
  }

  const commitRename = (view: SavedView) => {
    if (renameDoneRef.current) return
    renameDoneRef.current = true
    const name = draft.trim()
    setEditingId(null)
    if (name && name !== view.name) patchViews((list) => list.map((v) => (v.id === view.id ? { ...v, name } : v)))
  }

  return (
    <>
      {artboards.length > 1 && artboard && (
        <PanelSection title="Artboard">
          <SelectField
            ariaLabel="Artboard"
            value={artboard.id}
            options={artboards.map((a) => ({ value: a.id, label: a.name || 'Artboard' }))}
            onChange={(id) => { setEditingId(null); setUi({ activeArtboardId: id }) }}
          />
        </PanelSection>
      )}
      <PanelSection title="Camera" description="Fly to a standard angle">
        {/* Full-bleed bars, like the other panel lists: two rows of 3 camera angles, then the PNG
            export row, edge to edge and down to the bottom of the section, one rule between rows. */}
        <div className="-mb-3 flex flex-col">
          <div data-testid="camera-presets" className="flex flex-col">
            {[PRESETS.slice(0, 3), PRESETS.slice(3)].map((row, r) => (
              <ActionBar
                key={r}
                bleed
                columns={3}
                ariaLabel={r === 0 ? 'Camera presets' : 'Isometric camera presets'}
                className={r > 0 ? 'border-t-0' : ''}
                items={row.map((p) => ({
                  key: p.preset,
                  label: p.label,
                  title: p.title,
                  ariaLabel: p.title,
                  testId: `camera-preset-${p.preset}`,
                  onClick: () => handleRef.current?.applyPreset(p.preset),
                }))}
              />
            ))}
          </div>
          <ActionBar
            bleed
            columns={2}
            ariaLabel="Export the current view"
            className="border-t-0 border-b-0"
            items={[
              { key: 'export', label: 'Export PNG', icon: <Download size={13} strokeWidth={1.25} aria-hidden="true" />, disabled: busy, testId: 'export-png-live', onClick: () => void exportLive(false) },
              { key: 'copy', label: 'Copy PNG', icon: <ClipboardCopy size={13} strokeWidth={1.25} aria-hidden="true" />, disabled: busy, testId: 'copy-png-live', onClick: () => void exportLive(true) },
            ]}
          />
        </div>
      </PanelSection>
      <PanelSection title="Saved views" description="Camera angles of this artboard">
        <button type="button" className={BTN_PRIMARY} data-testid="save-view" onClick={saveCurrent}>
          <Camera size={14} strokeWidth={1.25} aria-hidden="true" /> Save current view
        </button>
        {views.length === 0 ? (
          <EmptyHint>No saved view yet. Move the camera, then save it.</EmptyHint>
        ) : (
          // Full-bleed list, like the other panel lists: edge to edge, one ink rule above, hairlines between views.
          <ul className="-mx-3 -mb-3 flex flex-col divide-y divide-rule-hair border-t border-rule bg-slab" data-testid="saved-views">
            {views.map((v, i) => (
              <li key={v.id} data-testid="saved-view" className="flex flex-col">
                {/* The thumbnail is a sharp, full-width plate: no frame, no radius, no shadow. A click on
                    it flies to the view, like the name. It is a mouse shortcut only: the name button
                    below is the one keyboard and screen reader target, so this one is hidden from both. */}
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  title={`Go to ${v.name}`}
                  onClick={() => handleRef.current?.flyTo(v)}
                  className="block aspect-video w-full cursor-pointer overflow-hidden rounded-none bg-slab-inset p-0 hover:outline-2 hover:-outline-offset-2 hover:outline-ink"
                  data-testid="saved-view-thumb"
                >
                  {thumbs[v.id] ? (
                    <img src={thumbs[v.id]} alt="" draggable={false} className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full animate-pulse bg-slab-inset" />
                  )}
                </button>
                <div className="flex items-center gap-1 pl-1 pr-1 pt-1">
                  {editingId === v.id ? (
                    <input
                      autoFocus
                      aria-label={`Rename ${v.name}`}
                      value={draft}
                      maxLength={60}
                      className={`${INPUT} min-w-0 flex-1`}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => commitRename(v)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); commitRename(v) }
                        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); renameDoneRef.current = true; setEditingId(null) }
                      }}
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        title={`Go to ${v.name}`}
                        aria-label={`Go to ${v.name}`}
                        className="flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-none px-2 text-left text-sm font-medium text-ink hover:bg-slab-hover active:bg-slab-press pointer-coarse:min-h-11"
                        onClick={() => handleRef.current?.flyTo(v)}
                      >
                        <span className="min-w-0 truncate">{v.name}</span>
                      </button>
                      <IconButton
                        label={`Rename ${v.name}`}
                        icon={<Pencil size={14} strokeWidth={1.25} aria-hidden="true" />}
                        onClick={() => { setDraft(v.name); renameDoneRef.current = false; setEditingId(v.id) }}
                      />
                    </>
                  )}
                </div>
                <div className="flex items-center gap-0.5 pb-1 pl-3 pr-1">
                  {/* Caption: mono, one line, tabular figures for the view number. */}
                  <span className="min-w-0 flex-1 truncate font-mono text-[11px] tabular-nums text-ink-3">
                    {String(i + 1).padStart(2, '0')} · {v.projection === 'ortho' ? 'ISO' : 'PER'}
                  </span>
                  <IconButton label={`Update camera of ${v.name}`} icon={<RefreshCw size={14} strokeWidth={1.25} aria-hidden="true" />} onClick={() => updateCamera(v)} />
                  <IconButton label={`Download PNG of ${v.name}`} icon={<Download size={14} strokeWidth={1.25} aria-hidden="true" />} onClick={() => void exportSaved(v, false)} />
                  <IconButton label={`Copy PNG of ${v.name}`} icon={<ClipboardCopy size={14} strokeWidth={1.25} aria-hidden="true" />} onClick={() => void exportSaved(v, true)} />
                  <IconButton label={`Delete ${v.name}`} variant="danger" icon={<Trash2 size={14} strokeWidth={1.25} aria-hidden="true" />} onClick={() => remove(v)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </PanelSection>
    </>
  )
}
