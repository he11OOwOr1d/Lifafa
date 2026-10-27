'use client'
export default function PhotosError({ reset }: { reset: () => void }) {
  return (
    <main className="p-8">
      <h1 className="display text-plum text-3xl">Unable to load photos</h1>
      <p className="text-ink-muted mt-4">Please try again in a moment.</p>
      <button className="btn-primary mt-5" onClick={reset}>
        Retry albums
      </button>
    </main>
  )
}
