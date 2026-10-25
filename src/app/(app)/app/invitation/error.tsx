'use client'
export default function InvitationError({ reset }: { reset: () => void }) {
  return (
    <main className="bg-surface min-h-screen p-8">
      <h1 className="display text-plum text-3xl">Your invitation couldn’t load</h1>
      <p className="my-4">Please try again in a moment.</p>
      <button className="btn-primary" onClick={reset}>
        Try again
      </button>
    </main>
  )
}
