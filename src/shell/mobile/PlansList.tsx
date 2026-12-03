// Plans list of the phone viewer: plans on this device, cloud plans, sign in / sign out.
// It only opens plans (hydrate). No new, rename, delete or duplicate.
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Cloud, Loader2, LogIn, LogOut } from 'lucide-react'
import { toast } from '../../features/toast'
import { useDoc } from '../../model/store'
import { getDoc } from '../../sync/idb'
import {
  CloudUnauthorizedError,
  clearCloudToken,
  getCloudToken,
  listCloudProjects,
  loadProjectFromCloud,
  setCloudToken,
  type CloudProjectSummary,
} from '../../sync/cloud'
import { markCloudSynced, resumeCloudAutosave } from '../../sync/cloudAutosave'
import { relativeTime } from '../../sync/relativeTime'
import { BTN_PRIMARY, INPUT } from '../panel'
import { useUi } from '../uiStore'
import { duplicateSuffixes, listLocalPlans, planCounts, type LocalPlan } from './plans'

const HEAD = 'px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-[0.08em] text-ink-2'
const ROW =
  'flex min-h-14 w-full min-w-0 flex-col justify-center border-b border-rule-hair px-3 py-2 text-left active:bg-slab-press disabled:opacity-50'

type Cloud = { state: 'loading' } | { state: 'ready'; projects: CloudProjectSummary[] } | { state: 'locked' } | { state: 'unavailable' }

/** Full local date and time of an ISO string; empty when unreadable. */
const fullTime = (iso: string): string => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

/** Reset the UI around a freshly opened plan. */
const resetUiForNewPlan = () =>
  useUi.getState().set({ activeArtboardId: null, selection: { kind: 'none' }, pinnedTape: null, walkMode: false, walkPointerLocked: false })

export function PlansList({ onOpened }: { onOpened?: () => void }) {
  const docId = useDoc((s) => s.doc.id)
  const [local, setLocal] = useState<LocalPlan[] | null>(null)
  const [cloud, setCloud] = useState<Cloud>({ state: 'loading' })
  const [busy, setBusy] = useState(false)
  const [passcode, setPasscode] = useState('')
  const [rejected, setRejected] = useState(false)
  const [signedIn, setSignedIn] = useState(() => getCloudToken() !== null)

  /** Fetch the cloud list. The state is already "loading" on first render and after a refresh. */
  const fetchCloud = useCallback(async () => {
    try {
      setCloud({ state: 'ready', projects: await listCloudProjects() })
    } catch (err) {
      setCloud(err instanceof CloudUnauthorizedError ? { state: 'locked' } : { state: 'unavailable' })
    }
  }, [])

  const localSuffix = useMemo(() => duplicateSuffixes((local ?? []).map((p) => ({ title: p.title || 'Untitled plan', time: p.savedAt }))), [local])
  const cloudProjects = cloud.state === 'ready' ? cloud.projects : null
  const cloudSuffix = useMemo(() => duplicateSuffixes((cloudProjects ?? []).map((p) => ({ title: p.title || 'Untitled', time: p.updatedAt }))), [cloudProjects])

  useEffect(() => {
    let alive = true
    void listLocalPlans().then((l) => { if (alive) setLocal(l) })
    void fetchCloud()
    return () => { alive = false }
  }, [fetchCloud])

  const openLocal = async (id: string) => {
    if (busy) return
    setBusy(true)
    try {
      const doc = await getDoc(id)
      if (!doc) { toast('Could not open this plan', { kind: 'error' }); return }
      useDoc.getState().hydrate(doc)
      resetUiForNewPlan()
      onOpened?.()
    } finally {
      setBusy(false)
    }
  }

  const openCloud = async (id: string) => {
    if (busy) return
    setBusy(true)
    try {
      const { doc, version } = await loadProjectFromCloud(id)
      useDoc.getState().hydrate(doc)
      markCloudSynced(useDoc.getState().doc, version)
      resetUiForNewPlan()
      onOpened?.()
    } catch (err) {
      if (err instanceof CloudUnauthorizedError) setCloud({ state: 'locked' })
      else toast(`Cloud load failed: ${err instanceof Error ? err.message : 'unknown error'}`, { kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const signIn = async (e: FormEvent) => {
    e.preventDefault()
    const value = passcode.trim()
    if (!value || busy) return
    setBusy(true)
    setCloudToken(value)
    try {
      setCloud({ state: 'ready', projects: await listCloudProjects() })
      setRejected(false)
      setPasscode('')
      setSignedIn(true)
      resumeCloudAutosave()
    } catch (err) {
      clearCloudToken()
      setSignedIn(false)
      if (err instanceof CloudUnauthorizedError) { setCloud({ state: 'locked' }); setRejected(true) }
      else setCloud({ state: 'unavailable' })
    } finally {
      setBusy(false)
    }
  }

  const signOut = () => {
    clearCloudToken()
    setSignedIn(false)
    setRejected(false)
    setCloud({ state: 'loading' })
    void fetchCloud()
  }

  return (
    <div data-testid="mobile-plans-list" aria-busy={busy}>
      <h3 className={HEAD}>On this device</h3>
      {local === null ? (
        <p role="status" className="px-3 py-2 text-sm text-ink-3">Loading…</p>
      ) : local.length === 0 ? (
        <p className="px-3 py-2 text-sm text-ink-3">No plan saved on this device.</p>
      ) : (
        <ul>
          {local.map((p, i) => (
            <li key={p.id}>
              <button type="button" disabled={busy} className={ROW} onClick={() => void openLocal(p.id)} aria-current={p.id === docId ? 'true' : undefined}>
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-ink">{(p.title || 'Untitled plan') + localSuffix[i]}</span>
                  {p.id === docId && <span className="shrink-0 border border-ink px-1 font-mono text-xs uppercase text-ink">Open</span>}
                </span>
                <span className="font-mono text-xs text-ink-3">
                  {relativeTime(p.savedAt)} · {planCounts(p.floors, p.rooms)}
                </span>
                <span className="font-mono text-xs text-ink-3">{fullTime(p.savedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between pr-2">
        <h3 className={HEAD}>Cloud</h3>
        {signedIn && (
          <button type="button" className="flex h-11 items-center gap-1.5 px-2 text-xs text-ink-2 active:bg-slab-press" onClick={signOut}>
            <LogOut size={16} strokeWidth={1.25} aria-hidden="true" /> Sign out
          </button>
        )}
      </div>
      {cloud.state === 'loading' ? (
        <p role="status" className="flex items-center gap-2 px-3 py-2 text-sm text-ink-3">
          <Loader2 size={16} strokeWidth={1.25} className="animate-spin" aria-hidden="true" /> Loading…
        </p>
      ) : cloud.state === 'locked' ? (
        <form className="space-y-2 px-3 py-2" onSubmit={(e) => void signIn(e)}>
          <p className="text-sm text-ink-3">Sign in to see your saved plans.</p>
          <input
            type="password"
            value={passcode}
            disabled={busy}
            placeholder="Passcode"
            aria-label="Cloud passcode"
            aria-invalid={rejected}
            autoComplete="current-password"
            onChange={(e) => { setPasscode(e.target.value); setRejected(false) }}
            className={INPUT}
          />
          <button type="submit" disabled={busy || passcode.trim() === ''} className={`${BTN_PRIMARY} w-full`}>
            <LogIn size={16} strokeWidth={1.25} aria-hidden="true" /> Sign in
          </button>
          {rejected && <p role="alert" className="text-xs text-danger">Wrong passcode</p>}
        </form>
      ) : cloud.state === 'unavailable' ? (
        <p className="flex items-center gap-2 px-3 py-2 text-sm text-ink-2">
          <Cloud size={16} strokeWidth={1.25} aria-hidden="true" /> Cloud is not available.
        </p>
      ) : cloud.projects.length === 0 ? (
        <p className="px-3 py-2 text-sm text-ink-3">No cloud plan yet.</p>
      ) : (
        <ul>
          {cloud.projects.map((p, i) => (
            <li key={p.id}>
              <button type="button" disabled={busy} className={ROW} onClick={() => void openCloud(p.id)}>
                <span className="truncate text-sm font-medium text-ink">{(p.title || 'Untitled') + cloudSuffix[i]}</span>
                <span className="font-mono text-xs text-ink-3">
                  {relativeTime(p.updatedAt)}{p.version !== undefined ? ` · v${p.version}` : ''}
                </span>
                <span className="font-mono text-xs text-ink-3">{fullTime(p.updatedAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
