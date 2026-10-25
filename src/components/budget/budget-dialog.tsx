'use client'
import { useEffect, useRef } from 'react'
export function BudgetDialog({
  title,
  drawer = false,
  busy,
  onClose,
  children,
}: {
  title: string
  drawer?: boolean
  busy: boolean
  onClose: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current
    node?.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      node?.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="budget-dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      className={`event-dialog ${drawer ? 'event-drawer' : ''}`}
    >
      <div className="border-border flex items-start justify-between gap-4 border-b p-5 sm:p-7">
        <div>
          <p className="text-teal mb-2 text-xs font-semibold tracking-widest uppercase">
            Budget & commitments
          </p>
          <h2 id="budget-dialog-title" className="display text-plum text-3xl break-words">
            {title}
          </h2>
        </div>
        <button
          autoFocus
          disabled={busy}
          className="btn-secondary shrink-0"
          type="button"
          onClick={onClose}
          aria-label="Close budget panel"
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  )
}
