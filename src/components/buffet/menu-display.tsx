import type { GuestBuffet } from '@/lib/buffet-validation'
export function MenuSections({ menu }: { menu: GuestBuffet }) {
  return (
    <div className="space-y-4">
      {menu.sections.map((s, i) => (
        <section key={i} className="bg-surface-low min-w-0 rounded-lg p-4">
          <h4 className="text-plum text-sm font-semibold [overflow-wrap:anywhere]">{s.title}</h4>
          <ul className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {s.dishes.map((name, j) => (
              <li key={j} className="flex min-w-0 gap-2 [overflow-wrap:anywhere]">
                <span aria-hidden="true" className="text-teal">
                  •
                </span>
                <span className="min-w-0">{name}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
export function BuffetDisclosure({ menu }: { menu: GuestBuffet }) {
  if (!menu.sections.length) return null
  return (
    <details className="group border-border mt-5 rounded-lg border">
      <summary className="text-plum cursor-pointer rounded-lg p-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2">
        <span className="group-open:hidden">View buffet menu</span>
        <span className="hidden group-open:inline">Hide buffet menu</span>
        <span className="text-ink-muted ml-2 text-xs font-normal">
          {menu.sections.length} sections · {menu.sections.reduce((n, s) => n + s.dishes.length, 0)}{' '}
          dishes
        </span>
      </summary>
      <div className="border-border border-t p-3 sm:p-4">
        <MenuSections menu={menu} />
      </div>
    </details>
  )
}
