import Link from 'next/link'

export function EnvelopeMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" role="img" aria-label="Lifafa envelope">
      <rect width="40" height="40" rx="10" fill="#4a2835" />
      <path d="M8 13h24v17H8z" fill="#ffffff" />
      <path
        d="m8 13 12 9.5L32 13M8 30l9.5-8.5M32 30l-9.5-8.5"
        fill="none"
        stroke="#2b6862"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="22" r="3.5" fill="#4a2835" />
    </svg>
  )
}

export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2" aria-label="Lifafa home">
      <EnvelopeMark className="size-8" />
      <span className="display text-plum text-[22px] leading-none font-medium tracking-tight">
        Lifafa
      </span>
    </Link>
  )
}

export function BrandAtelier({ href = '/app' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-3" aria-label="Lifafa home">
      <EnvelopeMark className="size-9" />
      <span className="flex flex-col">
        <span className="display text-plum text-xl leading-none font-medium tracking-tight">
          Lifafa
          <span className="ml-1 align-super text-[9px] font-semibold tracking-[0.14em] uppercase">
            Atelier
          </span>
        </span>
        <span className="text-ink-subtle mt-0.5 text-[10px] tracking-wide uppercase">
          Wedding Workspace
        </span>
      </span>
    </Link>
  )
}
