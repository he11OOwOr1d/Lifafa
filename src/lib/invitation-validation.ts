export const invitationThemes = {
  PLUM: 'Plum heritage',
  TEAL: 'Teal patina',
  IVORY: 'Warm ivory',
} as const
export type InvitationInput = {
  heading: string
  message: string
  theme: keyof typeof invitationThemes
  contactName: string
  contactPhone: string
}
export const defaultInvitation: InvitationInput = {
  heading: 'Together with our families',
  message:
    'We would be honoured by your presence and blessings as we celebrate our wedding together.',
  theme: 'PLUM',
  contactName: '',
  contactPhone: '',
}
export type GuestEvent = {
  buffet?: import('./buffet-validation').GuestBuffet
  name: string
  description: string
  date: string
  startTime: string
  startTimeTbc: boolean
  endDate: string
  endTime: string
  venue: { name: string; address: string; landmark: string; mapUrl: string }
  dressCode: string
}
export type GuestInvitation = InvitationInput & {
  brideName: string
  groomName: string
  date: string
  city: string
  timeZone: string
  familyName: string
  events: GuestEvent[]
  cover: string | null
}
export type Readiness = { names: boolean; dateCity: boolean; publishedEvents: boolean }
export type InvitationWorkspaceData = {
  input: InvitationInput
  cover: string | null
  version: number
  published: boolean
  role: 'ADMIN' | 'ORGANISER'
  readiness: Readiness
  general: GuestInvitation
  families: {
    id: string
    name: string
    contactName: string
    state: string
    events: { name: string; state: string }[]
    linkState: string
    linkVersion: number
    markedSentAt: string | null
  }[]
}
export class InvitationError extends Error {
  constructor(
    message: string,
    public status = 400,
    public field?: string,
  ) {
    super(message)
  }
}
export function validateInvitation(body: unknown): InvitationInput {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  function text(key: string, max: number) {
    const v = b[key] ?? ''
    if (typeof v !== 'string' || v.length > max)
      throw new InvitationError(`Enter ${key} using at most ${max} characters.`, 400, key)
    return v.trim()
  }
  const input = {
    heading: text('heading', 180),
    message: text('message', 2000),
    theme: b['theme'] as InvitationInput['theme'],
    contactName: text('contactName', 120),
    contactPhone: text('contactPhone', 40),
  }
  if (!input.heading) throw new InvitationError('Add an invitation heading.', 400, 'heading')
  if (!Object.hasOwn(invitationThemes, input.theme))
    throw new InvitationError('Choose an invitation theme.', 400, 'theme')
  if (input.contactPhone) {
    input.contactPhone = input.contactPhone.replace(/[\s().-]/g, '')
    if (!/^\+[1-9]\d{7,14}$/.test(input.contactPhone))
      throw new InvitationError(
        'Enter a contact phone with country calling code.',
        400,
        'contactPhone',
      )
  }
  if (Boolean(input.contactName) !== Boolean(input.contactPhone))
    throw new InvitationError(
      'Provide both a contact name and phone, or leave both empty.',
      400,
      'contactName',
    )
  return input
}
export function invitationReady(
  wedding: {
    couple?: { brideName?: string; groomName?: string }
    startDate?: unknown
    primaryCity?: { displayName?: string }
  },
  eventCount: number,
): Readiness {
  return {
    names: Boolean(wedding.couple?.brideName && wedding.couple?.groomName),
    dateCity: Boolean(wedding.startDate && wedding.primaryCity?.displayName),
    publishedEvents: eventCount > 0,
  }
}
export function canPublish(readiness: Readiness) {
  return Object.values(readiness).every(Boolean)
}
