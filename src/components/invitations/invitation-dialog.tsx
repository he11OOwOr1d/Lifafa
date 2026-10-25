'use client'
import { useEffect, useRef } from 'react'
export function InvitationDialog({
  title,
  busy,
  onClose,
  children,
}: {
  title: string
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
      className="event-dialog"
      aria-labelledby="invitation-dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
    >
      <div className="border-border flex items-start justify-between gap-4 border-b p-5 sm:p-7">
        <div>
          <p className="text-teal mb-2 text-xs font-semibold tracking-widest uppercase">
            Invitation & sharing
          </p>
          <h2 id="invitation-dialog-title" className="display text-plum text-3xl break-words">
            {title}
          </h2>
        </div>
        <button
          autoFocus
          disabled={busy}
          className="btn-secondary shrink-0"
          aria-label="Close invitation panel"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  )
}
