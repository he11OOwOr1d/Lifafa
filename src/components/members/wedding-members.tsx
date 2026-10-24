'use client'

import { useEffect, useRef, useState } from 'react'
import { MemberPanel } from './member-panel'

export function WeddingMembers() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal()
          setOpen(true)
        }}
        className="text-plum border-border bg-surface-low hover:bg-plum-soft focus-visible:outline-plum inline-flex min-h-11 items-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <circle cx="9" cy="8" r="3" />
          <path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2" />
        </svg>
        Wedding members
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="wedding-members-title"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close()
        }}
        className="text-ink border-border fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border bg-[#fbf8f4] p-0 shadow-xl backdrop:bg-[#321320]/40 backdrop:backdrop-blur-sm"
      >
        <div className="p-5 sm:p-8">
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <p className="text-teal mb-2 text-xs font-semibold tracking-widest uppercase">
                Your celebration, together
              </p>
              <h2 id="wedding-members-title" className="display text-plum text-3xl">
                Wedding members
              </h2>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">
                The people helping bring your wedding together, and the access they share.
              </p>
            </div>
            <button
              type="button"
              autoFocus
              aria-label="Close wedding members"
              onClick={() => dialog.current?.close()}
              className="text-plum border-border bg-surface-white focus-visible:outline-plum flex size-11 shrink-0 items-center justify-center rounded-full border text-xl focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              ×
            </button>
          </div>
          <div className="mb-5 grid gap-3 sm:grid-cols-2" aria-label="Wedding member roles">
            <div className="rounded-xl border border-[#e6d7df] bg-[#f4ebef] p-4">
              <h3 className="text-plum text-sm font-semibold">Admin</h3>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">
                Can view the team and invite trusted people as Admins or Organisers.
              </p>
            </div>
            <div className="rounded-xl border border-[#d3e3de] bg-[#edf3ef] p-4">
              <h3 className="text-teal text-sm font-semibold">Organiser</h3>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">
                Can view the team. Invitations and member access stay with Admins.
              </p>
            </div>
          </div>
          {open && <MemberPanel />}
          <p className="text-ink-subtle text-center text-xs leading-relaxed">
            Wedding guests use their invitation links and don’t need to join your organising team.
          </p>
        </div>
      </dialog>
    </>
  )
}
