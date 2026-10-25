import {
  FamilyError,
  validateFamily,
  type FamilyInput,
  type Family,
  type FamilyEvent,
} from '@/lib/family-validation'
export const CSV_HEADERS = ['familyName', 'contactName', 'phone', 'email', 'tags', 'notes']
export type ImportRow = {
  row: number
  input: FamilyInput | null
  errors: string[]
  warnings: string[]
  familyName: string
  contactName: string
  phone: string
  email: string
}
export function parseCsv(text: string): string[][] {
  if (new TextEncoder().encode(text).length > 1_048_576)
    throw new FamilyError('CSV files must be at most 1 MB.', 413)
  const rows: string[][] = []
  let row: string[] = [],
    field = '',
    quoted = false,
    closed = false
  text = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          quoted = false
          closed = true
        }
      } else field += c
      continue
    }
    if (c === '"') {
      if (field || closed)
        throw new FamilyError('Invalid CSV quoting. Use the template and try again.')
      quoted = true
      continue
    }
    if (c === ',' || c === '\n' || c === '\r') {
      row.push(field)
      field = ''
      closed = false
      if (c !== ',') {
        if (c === '\r' && text[i + 1] === '\n') i++
        if (row.some((v) => v.trim())) rows.push(row)
        row = []
        if (rows.length > 1001) throw new FamilyError('Import at most 1,000 rows at a time.')
      }
    } else {
      if (closed) throw new FamilyError('Unexpected text after a quoted CSV field.')
      field += c
    }
  }
  if (quoted) throw new FamilyError('A quoted CSV field is not closed.')
  row.push(field)
  if (row.some((v) => v.trim())) rows.push(row)
  if (rows.length > 1001) throw new FamilyError('Import at most 1,000 rows at a time.')
  return rows
}
export function previewCsv(text: string): ImportRow[] {
  const rows = parseCsv(text),
    headers = rows.shift()?.map((s) => s.trim()) ?? []
  if (
    !headers.length ||
    new Set(headers).size !== headers.length ||
    headers.some((h) => !CSV_HEADERS.includes(h)) ||
    ['familyName', 'contactName', 'phone'].some((h) => !headers.includes(h))
  )
    throw new FamilyError(
      'Use the CSV template headers: familyName, contactName, phone, email, tags, notes. The first three are required.',
    )
  if (!rows.length) throw new FamilyError('The CSV has no family rows.')
  const seenPhone = new Map<string, number>(),
    seenEmail = new Map<string, number>()
  return rows.map((cells, index) => {
    const b = Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ''])),
      display = {
        familyName: b['familyName'] || '',
        contactName: b['contactName'] || '',
        phone: b['phone'] || '',
        email: b['email'] || '',
      }
    let input: FamilyInput | null = null
    const errors: string[] = [],
      warnings: string[] = []
    if (cells.length !== headers.length) errors.push('Column count does not match the header.')
    try {
      input = validateFamily({
        ...b,
        tags: (b['tags'] || '')
          .split('|')
          .map((t) => t.trim())
          .filter(Boolean),
        eventIds: [],
      })
    } catch (error) {
      errors.push(error instanceof FamilyError ? error.message : 'Invalid family row.')
    }
    if (input && !errors.length) {
      const priorPhone = seenPhone.get(input.phone),
        priorEmail = input.email ? seenEmail.get(input.email) : undefined
      if (priorPhone) warnings.push(`Phone also used in CSV row ${priorPhone}.`)
      if (priorEmail) warnings.push(`Email also used in CSV row ${priorEmail}.`)
      seenPhone.set(input.phone, index + 2)
      if (input.email) seenEmail.set(input.email, index + 2)
    }
    return { row: index + 2, input: errors.length ? null : input, errors, warnings, ...display }
  })
}
export function csvCell(value: string) {
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}
export function familiesCsv(rows: Family[], events: FamilyEvent[]) {
  const names = new Map(events.map((e) => [e.id, e.name]))
  return (
    '\uFEFF' +
    [
      'familyName,contactName,phone,email,tags,assignedEvents,state',
      ...rows.map((f) =>
        [
          f.familyName,
          f.contactName,
          f.phone,
          f.email,
          f.tags.join('|'),
          f.eventIds.map((id) => names.get(id) || 'Unavailable event').join(' | '),
          f.state,
        ]
          .map(csvCell)
          .join(','),
      ),
    ].join('\r\n')
  )
}
export const familyCsvTemplate =
  'familyName,contactName,phone,email,tags,notes\r\n"The Sharma Family","Neha Sharma","+919876543210","neha@example.invalid","Relatives|Bride’s side","Optional team note"\r\n'
