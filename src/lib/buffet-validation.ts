import { EventError } from './event-validation'
export type BuffetSection = { id: string; title: string; dishes: { id: string; name: string }[] }
export type BuffetMenu = { sections: BuffetSection[] }
export type GuestBuffet = { sections: { title: string; dishes: string[] }[] }
export type BuffetData = {
  event: {
    id: string
    name: string
    state: string
    date: string
    startTime: string
    venue: string
    version: number
  }
  menu: BuffetMenu
  readOnly: boolean
  timeZone: string
}
export function validateBuffet(body: unknown): BuffetMenu {
  const b = body as Record<string, unknown> | null
  if (!b || !Array.isArray(b['sections']) || !b['sections'].length || b['sections'].length > 20)
    throw new EventError('Add between 1 and 20 menu sections.', 400, 'sections')
  const ids = new Set<string>()
  function id(value: unknown) {
    if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value) || ids.has(value.toLowerCase()))
      throw new EventError('Menu items need unique valid identifiers. Reload the menu.')
    ids.add(value.toLowerCase())
    return value.toLowerCase()
  }
  function text(value: unknown, max: number, field: string) {
    if (typeof value !== 'string' || !value.trim() || value.length > max)
      throw new EventError(
        `Enter ${field.includes('title') ? 'a section title (up to 120 characters)' : 'a dish name (up to 160 characters)'}.`,
        400,
        field,
      )
    return value.trim()
  }
  return {
    sections: b['sections'].map((raw: unknown, i: number) => {
      const s = (raw || {}) as Record<string, unknown>,
        sectionId = id(s['id']),
        title = text(s['title'], 120, `sections.${i}.title`)
      if (!Array.isArray(s['dishes']) || !s['dishes'].length || s['dishes'].length > 50)
        throw new EventError(
          'Add between 1 and 50 dishes per section.',
          400,
          `sections.${i}.dishes`,
        )
      return {
        id: sectionId,
        title,
        dishes: s['dishes'].map((raw: unknown, j: number) => {
          const dish = (raw || {}) as Record<string, unknown>
          return {
            id: id(dish['id']),
            name: text(dish['name'], 160, `sections.${i}.dishes.${j}.name`),
          }
        }),
      }
    }),
  }
}
// Whitelist stored data; manager IDs, audit metadata and unknown fields never reach guests.
export function guestBuffet(value: unknown): GuestBuffet | undefined {
  const b = value as {
    enabled?: boolean
    sections?: { title?: unknown; dishes?: { name?: unknown }[] }[]
  } | null
  if (b?.enabled !== true || !Array.isArray(b.sections) || !b.sections.length) return undefined
  const sections = b.sections
    .slice(0, 20)
    .flatMap((s) =>
      typeof s.title === 'string' && Array.isArray(s.dishes)
        ? [
            {
              title: s.title,
              dishes: s.dishes
                .slice(0, 50)
                .flatMap((d) => (typeof d.name === 'string' && d.name.trim() ? [d.name] : [])),
            },
          ]
        : [],
    )
    .filter((s) => s.title.trim() && s.dishes.length)
  return sections.length ? { sections } : undefined
}
export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const to = index + direction
  if (to < 0 || to >= items.length) return items
  const result = [...items]
  ;[result[index], result[to]] = [result[to]!, result[index]!]
  return result
}
