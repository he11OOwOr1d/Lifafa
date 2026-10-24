'use client'

import { useState } from 'react'
import { Glyph } from '@/components/ui/icons'

export function DemoRsvpChoice() {
  const [response, setResponse] = useState<'attending' | 'blessings' | null>(null)

  return (
    <div className="mt-4 space-y-2.5">
      <button
        type="button"
        aria-pressed={response === 'attending'}
        onClick={() => setResponse('attending')}
        className="bg-plum flex w-full items-center justify-between rounded-xl px-5 py-4 text-base font-semibold text-white"
      >
        हम पहुँच रहे हैं (Attending with Love)
        <Glyph name="checkCircle" className="size-6" />
      </button>
      <button
        type="button"
        aria-pressed={response === 'blessings'}
        onClick={() => setResponse('blessings')}
        className="border-border-strong text-ink flex w-full items-center justify-between rounded-xl border px-5 py-3.5 text-sm font-medium"
      >
        आशीर्वाद भेज रहे हैं (Sending Blessings)
        <Glyph name="favoriteBorder" className="size-5" />
      </button>
      <p role="status" aria-live="polite" className="text-ink-subtle text-center text-xs">
        {response === 'attending'
          ? 'Demo response: attending with love.'
          : response === 'blessings'
            ? 'Demo response: sending blessings.'
            : 'Try the sample invitation response.'}
      </p>
    </div>
  )
}
