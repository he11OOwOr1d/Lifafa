import { signOut } from '@/auth'
import { Brand } from '@/components/ui/brand'
import { WeddingMembers } from '@/components/members/wedding-members'

export function SetupHeader({
  email,
  showMembers = false,
}: {
  email: string
  showMembers?: boolean
}) {
  return (
    <header className="border-border bg-surface-white border-b">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
        <Brand />
        <div className="flex min-w-0 flex-wrap items-center gap-3 sm:gap-4">
          {showMembers && <WeddingMembers />}
          <span className="text-ink-muted max-w-48 truncate text-xs sm:max-w-sm">{email}</span>
          <form
            action={async () => {
              'use server'
              await signOut({ redirectTo: '/sign-in' })
            }}
          >
            <button className="text-plum min-h-11 text-sm font-semibold">Sign out</button>
          </form>
        </div>
      </div>
    </header>
  )
}
