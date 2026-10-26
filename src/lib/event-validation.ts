export type EventState = 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
export type EventInput = {
  name: string
  description: string
  dressCode: string
  date: string
  startTime: string
  startTimeTbc: boolean
  endDate: string
  endTime: string
  venue: { name: string; address: string; landmark: string; mapUrl: string }
}
export type WeddingEvent = EventInput & {
  id: string
  state: EventState
  version: number
  buffet?: import('./buffet-validation').GuestBuffet
  position: number
  startAt: string | null
  endAt: string | null
}
export class EventError extends Error {
  constructor(
    message: string,
    public status = 400,
    public field?: string,
  ) {
    super(message)
  }
}
export function localInstant(date: string, time: string, timeZone: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    throw new EventError('Enter a valid date and time.', 400, 'date')
  const target = new Date(`${date}T${time}:00Z`)
  if (
    !Number.isFinite(target.getTime()) ||
    target.toISOString().slice(0, 16) !== `${date}T${time}` ||
    date < '1900-01-01' ||
    date > '2199-12-31'
  )
    throw new EventError('Enter a valid date between 1900 and 2199.', 400, 'date')
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  let instant = target.getTime()
  for (let i = 0; i < 4; i++) {
    const parts = Object.fromEntries(format.formatToParts(instant).map((p) => [p.type, p.value]))
    const local = Date.parse(
      `${parts['year']}-${parts['month']}-${parts['day']}T${parts['hour']}:${parts['minute']}:00Z`,
    )
    const difference = target.getTime() - local
    if (!difference) return new Date(instant)
    instant += difference
  }
  throw new EventError(
    'This local time does not exist in the wedding time zone. Choose another time.',
    400,
    'startTime',
  )
}
export function validateEvent(body: unknown, timeZone: string, state: EventState) {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const v =
    b['venue'] && typeof b['venue'] === 'object' ? (b['venue'] as Record<string, unknown>) : {}
  function text(source: Record<string, unknown>, field: string, max: number) {
    const value = source[field] == null ? '' : source[field]
    if (typeof value !== 'string' || value.length > max)
      throw new EventError(`Enter ${field} using at most ${max} characters.`, 400, field)
    return value.trim()
  }
  const input: EventInput = {
    name: text(b, 'name', 120),
    description: text(b, 'description', 2000),
    dressCode: text(b, 'dressCode', 200),
    date: text(b, 'date', 10),
    startTime: text(b, 'startTime', 5),
    startTimeTbc: b['startTimeTbc'] === true,
    endDate: text(b, 'endDate', 10),
    endTime: text(b, 'endTime', 5),
    venue: {
      name: text(v, 'name', 200),
      address: text(v, 'address', 500),
      landmark: text(v, 'landmark', 200),
      mapUrl: text(v, 'mapUrl', 2048),
    },
  }
  if (!input.name) throw new EventError('Give your event a name.', 400, 'name')
  if (input.venue.mapUrl) {
    try {
      const u = new URL(input.venue.mapUrl)
      if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) throw Error()
    } catch {
      throw new EventError('Enter a valid http or https map link.', 400, 'mapUrl')
    }
  }
  if (state === 'PUBLISHED' && !input.date)
    throw new EventError('Add a date before publishing.', 400, 'date')
  if (state === 'PUBLISHED' && !input.startTimeTbc && !input.startTime)
    throw new EventError('Add a start time or choose time to be confirmed.', 400, 'startTime')
  if (input.startTimeTbc) input.startTime = ''
  if (input.startTime && !input.date)
    throw new EventError('Add a date for the start time.', 400, 'date')
  if (input.date) localInstant(input.date, '12:00', timeZone)
  const startAt =
    input.date && input.startTime ? localInstant(input.date, input.startTime, timeZone) : null
  if (Boolean(input.endDate) !== Boolean(input.endTime))
    throw new EventError(
      'Provide both an end date and end time, or leave both empty.',
      400,
      'endDate',
    )
  const endAt =
    input.endDate && input.endTime ? localInstant(input.endDate, input.endTime, timeZone) : null
  if (
    endAt &&
    (!input.date ||
      endAt.getTime() <= (startAt ?? localInstant(input.date, '00:00', timeZone)).getTime())
  )
    throw new EventError('The end must be after the start.', 400, 'endTime')
  return { ...input, startAt, endAt }
}
export function eventDateLabel(date: string) {
  return date
    ? new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(`${date}T12:00:00Z`))
    : 'Date to be decided'
}
export function nextPublishedEvent(events: WeddingEvent[], timeZone: string, now = new Date()) {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
  return (
    events
      .filter(
        (e) =>
          e.state === 'PUBLISHED' &&
          e.date &&
          (e.startAt ? new Date(e.startAt) >= now : e.date >= today),
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))[0] ??
    null
  )
}
