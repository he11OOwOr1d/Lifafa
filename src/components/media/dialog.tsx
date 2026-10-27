'use client'
import { useEffect, useId, useRef } from 'react'
export function MediaDialog({
  title,
  busy = false,
  onClose,
  children,
  wide = false,
  onKeyDown,
}: {
  title: string
  busy?: boolean
  onClose: () => void
  children: React.ReactNode
  wide?: boolean
  onKeyDown?: React.KeyboardEventHandler<HTMLDialogElement>
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId()
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      d?.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="event-dialog"
      style={wide ? { maxWidth: 1100 } : undefined}
      aria-labelledby={id}
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
    >
      <header className="border-border flex items-start justify-between gap-4 border-b p-5 sm:p-7">
        <div className="min-w-0">
          <p className="text-teal text-xs font-semibold tracking-widest uppercase">
            Photos & memories
          </p>
          <h2 id={id} className="display text-plum mt-3 text-3xl [overflow-wrap:anywhere]">
            {title}
          </h2>
        </div>
        <button
          autoFocus
          className="btn-secondary shrink-0"
          disabled={busy}
          onClick={onClose}
          aria-label="Close photo panel"
        >
          ×
        </button>
      </header>
      {children}
    </dialog>
  )
}
