import Link from 'next/link'
import { EnvelopeMark } from '@/components/ui/brand'
import { ArrowBackIcon, HelpIcon } from '@/components/ui/icons'

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="bg-surface flex min-h-screen flex-col">
      <a className="skip-link" href="#main-content">
        Skip to sign-in
      </a>
      <header className="bg-surface/90 border-border border-b backdrop-blur">
        <div className="mx-auto flex min-h-20 w-full max-w-7xl items-center justify-between gap-4 px-4 md:px-8">
          <Link href="/" className="inline-flex items-center gap-2" aria-label="Lifafa home">
            <EnvelopeMark className="size-7" />
            <span className="display text-plum text-xl font-medium tracking-tight">Lifafa</span>
          </Link>
          <div className="flex items-center gap-6">
            <span className="text-ink-muted hidden items-center gap-1.5 text-[13px] sm:inline-flex">
              <HelpIcon />
              Need assistance?
            </span>
            <Link
              href="/"
              className="text-ink-muted hover:text-plum inline-flex min-h-11 items-center gap-1.5 text-[13px]"
            >
              <ArrowBackIcon />
              Back to Lifafa
            </Link>
          </div>
        </div>
      </header>

      {children}

      <footer className="bg-surface-container/50 w-full py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-[11px] sm:flex-row md:px-8">
          <p className="text-ink-subtle">
            © 2025 Lifafa Atelier. Curated Celebrations &amp; Heritage Logistics.
          </p>
          <div className="text-ink-subtle flex items-center gap-3">
            <span>Privacy Policy</span>
            <span aria-hidden="true">•</span>
            <span>Terms of Service</span>
            <span aria-hidden="true">•</span>
            <span>Security &amp; Encryption</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
