import Link from 'next/link'
export function SuccessRedirect() {
  return (
    <div className="mt-7 text-center">
      <Link href="/" replace className="btn-primary min-h-12 w-full">
        Back to homepage →
      </Link>
    </div>
  )
}
