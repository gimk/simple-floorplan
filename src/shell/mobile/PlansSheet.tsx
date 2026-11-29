// Full-screen "Plans" sheet of the phone viewer.
import { useRef } from 'react'
import { X } from 'lucide-react'
import { useDialogFocus } from '../useDialogFocus'
import { PlansList } from './PlansList'

export function PlansSheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useDialogFocus(true, ref)
  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label="Plans"
      data-testid="mobile-plans-sheet"
      className="fixed inset-0 z-[60] flex flex-col bg-slab text-ink"
    >
      <div className="flex h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center justify-between border-b border-ink pl-3 pr-1 pt-[env(safe-area-inset-top)]">
        <h2 className="text-base font-semibold tracking-tight">Plans</h2>
        <button type="button" aria-label="Close plans" className="flex h-12 w-12 items-center justify-center text-ink-2 active:bg-slab-press" onClick={onClose}>
          <X size={20} strokeWidth={1.25} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        <PlansList onOpened={onClose} />
      </div>
    </div>
  )
}
