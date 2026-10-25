import { InvitationError } from './invitation-validation'
export type ResponseState = 'AWAITING' | 'ATTENDING' | 'DECLINED'
export type RsvpResponse = {
  eventId: string
  eventName: string
  eventState: string
  date: string
  startTime: string
  venue: string
  response: ResponseState
  adults: number
  children: number
  message: string
  version: number
  source: string
  updatedAt: string | null
  updatedBy: string
  needsReview: boolean
}
export type RsvpSettings = { deadline: string; closed: boolean; version: number; timeZone: string }
export type GuestRsvp = { settings: RsvpSettings; responses: RsvpResponse[] }
export type ManagerRsvp = {
  settings: RsvpSettings
  role: 'ADMIN' | 'ORGANISER'
  readOnly: boolean
  events: { id: string; name: string; state: string }[]
  families: {
    id: string
    name: string
    contact: string
    phone: string
    notes: string
    state: string
    responses: RsvpResponse[]
  }[]
}
export type ResponseInput = {
  eventId: string
  version: number
  response: 'ATTENDING' | 'DECLINED'
  adults: number
  children: number
  message: string
  confirmLarge: boolean
  confirmDecline: boolean
}
export function validateResponses(body: unknown): ResponseInput[] {
  const b = body as { responses?: unknown } | null
  if (!b || !Array.isArray(b.responses) || !b.responses.length || b.responses.length > 25)
    throw new InvitationError('Choose at least one event response.')
  const seen = new Set<string>()
  return b.responses.map((raw: unknown) => {
    const r = (raw || {}) as Record<string, unknown>
    if (
      typeof r['eventId'] !== 'string' ||
      !/^[a-f0-9]{24}$/i.test(r['eventId']) ||
      seen.has(r['eventId'].toLowerCase())
    )
      throw new InvitationError('Choose each assigned event only once.')
    seen.add(r['eventId'].toLowerCase())
    if (!Number.isSafeInteger(r['version']) || (r['version'] as number) < 0)
      throw new InvitationError('Reload the latest response.', 428)
    if (!['ATTENDING', 'DECLINED'].includes(r['response'] as string))
      throw new InvitationError('Choose attending or unable to attend for each event.')
    const adults = r['adults'] as number,
      children = r['children'] as number
    if (
      !Number.isSafeInteger(adults) ||
      adults < 0 ||
      !Number.isSafeInteger(children) ||
      children < 0 ||
      !Number.isSafeInteger(adults + children)
    )
      throw new InvitationError('Enter non-negative whole numbers for adults and children.')
    if (r['response'] === 'ATTENDING' && adults + children < 1)
      throw new InvitationError('An attending response needs at least one guest.')
    if (r['response'] === 'DECLINED' && adults + children !== 0)
      throw new InvitationError('Declined responses must have zero adults and children.')
    if (adults + children >= 15 && r['confirmLarge'] !== true)
      throw new InvitationError('Please confirm the large guest count before saving.', 422)
    if (typeof r['message'] !== 'string' || r['message'].length > 1000)
      throw new InvitationError('Use at most 1,000 characters for each message.')
    return {
      eventId: r['eventId'],
      version: r['version'] as number,
      response: r['response'] as ResponseInput['response'],
      adults,
      children,
      message: r['message'].trim(),
      confirmLarge: r['confirmLarge'] === true,
      confirmDecline: r['confirmDecline'] === true,
    }
  })
}
export function validateDeadline(value: unknown) {
  if (value === '') return ''
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new InvitationError('Choose a valid RSVP deadline.')
  return value
}
export function rsvpTotals(responses: RsvpResponse[]) {
  return responses.reduce(
    (s, r) => ({
      awaiting: s.awaiting + Number(r.response === 'AWAITING'),
      adults: s.adults + (r.response === 'ATTENDING' ? r.adults : 0),
      children: s.children + (r.response === 'ATTENDING' ? r.children : 0),
    }),
    { awaiting: 0, adults: 0, children: 0 },
  )
}

export function rsvpTimeLabel(value: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value))
}
