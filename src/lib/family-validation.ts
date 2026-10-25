export type FamilyInput = {
  familyName: string
  contactName: string
  phone: string
  email: string
  tags: string[]
  notes: string
  eventIds: string[]
}
export type Family = FamilyInput & {
  id: string
  version: number
  state: 'ACTIVE' | 'ARCHIVED'
  updatedAt: string
}
export type FamilyEvent = { id: string; name: string; state: string }
export type FamilyMatch = {
  id: string
  familyName: string
  contactName: string
  phone: string
  email: string
}
export type FamilyData = { families: Family[]; events: FamilyEvent[]; role: 'ADMIN' | 'ORGANISER' }
export class FamilyError extends Error {
  constructor(
    message: string,
    public status = 400,
    public field?: string,
    public duplicates?: FamilyMatch[],
  ) {
    super(message)
  }
}
export function validateFamily(body: unknown): FamilyInput {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  function text(key: string, max: number) {
    const v = b[key] ?? ''
    if (typeof v !== 'string' || v.length > max)
      throw new FamilyError(`Enter ${key} using at most ${max} characters.`, 400, key)
    return v.trim()
  }
  const phone = text('phone', 40)
    .replace(/^'(?=\+)/, '')
    .replace(/[\s().-]/g, '')
  if (!/^\+[1-9]\d{7,14}$/.test(phone))
    throw new FamilyError(
      'Enter a phone number with country calling code, such as +919876543210.',
      400,
      'phone',
    )
  const email = text('email', 254).toLowerCase()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new FamilyError('Enter a valid email address.', 400, 'email')
  const tags = b['tags'] ?? []
  if (
    !Array.isArray(tags) ||
    tags.length > 12 ||
    tags.some((t) => typeof t !== 'string' || t.length > 40)
  )
    throw new FamilyError('Use at most 12 tags, each up to 40 characters.', 400, 'tags')
  const eventIds = b['eventIds'] ?? []
  if (
    !Array.isArray(eventIds) ||
    eventIds.length > 25 ||
    eventIds.some((id) => typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id))
  )
    throw new FamilyError('Choose valid wedding events.', 400, 'eventIds')
  const input = {
    familyName: text('familyName', 160),
    contactName: text('contactName', 120),
    phone,
    email,
    tags: Array.from(new Set((tags as string[]).map((t) => t.trim()).filter(Boolean))),
    notes: text('notes', 2000),
    eventIds: Array.from(new Set(eventIds as string[])),
  }
  if (!input.familyName)
    throw new FamilyError('Enter the family or salutation name.', 400, 'familyName')
  if (!input.contactName)
    throw new FamilyError('Enter the contact person’s name.', 400, 'contactName')
  return input
}
export type FamilyFilters = {
  search: string
  eventId: string
  tag: string
  state: string
  unassigned: boolean
}
export const emptyFamilyFilters: FamilyFilters = {
  search: '',
  eventId: '',
  tag: '',
  state: 'ACTIVE',
  unassigned: false,
}
export function filterFamilies(families: Family[], f: FamilyFilters) {
  const q = f.search.trim().toLowerCase(),
    phone = q.replace(/[\s().-]/g, '')
  return families.filter(
    (row) =>
      (!q ||
        [row.familyName, row.contactName, row.email].some((v) => v.toLowerCase().includes(q)) ||
        (Boolean(phone) && row.phone.includes(phone))) &&
      (!f.eventId || row.eventIds.includes(f.eventId)) &&
      (!f.tag || row.tags.includes(f.tag)) &&
      (!f.state || row.state === f.state) &&
      (!f.unassigned || !row.eventIds.length),
  )
}
export function familySummary(families: Family[]) {
  return {
    active: families.filter((f) => f.state === 'ACTIVE').length,
    archived: families.filter((f) => f.state === 'ARCHIVED').length,
    unassigned: families.filter((f) => f.state === 'ACTIVE' && !f.eventIds.length).length,
  }
}
export function contactMatches(input: FamilyInput, rows: FamilyMatch[], exceptId?: string) {
  return rows.filter(
    (r) =>
      r.id !== exceptId &&
      (r.phone === input.phone || Boolean(input.email && r.email === input.email)),
  )
}
