export default function PhotosLoading() {
  return (
    <main className="bg-surface min-h-screen p-8" aria-busy="true">
      <h1 className="display text-plum text-3xl">Photos & memories</h1>
      <p role="status" className="mt-4">
        Loading your albums…
      </p>
    </main>
  )
}
