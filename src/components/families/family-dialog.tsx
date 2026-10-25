'use client'
import { useEffect, useRef } from 'react'
export function FamilyDialog({
  title,
  drawer = false,
  wide = false,
  busy,
  onClose,
  children,
}: {
  title: string
  drawer?: boolean
  wide?: boolean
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
      aria-labelledby="family-dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      className={`event-dialog ${drawer ? 'event-drawer' : ''}`}
      style={wide ? { maxWidth: 1100 } : undefined}
    >
      <div className="border-border flex items-start justify-between gap-4 border-b p-5 sm:p-7">
        <div>
          <p className="text-teal mb-2 text-xs font-semibold tracking-widest uppercase">
            Families & households
          </p>
          <h2 id="family-dialog-title" className="display text-plum text-3xl break-words">
            {title}
          </h2>
        </div>
        <button
          autoFocus
          disabled={busy}
          type="button"
          className="btn-secondary shrink-0"
          onClick={onClose}
          aria-label="Close family panel"
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  )
}
