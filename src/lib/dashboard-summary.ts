/** Date-only wedding values are formatted without shifting them across time zones. */
export function weddingDateLabel(date: string | null) {
  return date
    ? new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(`${date}T00:00:00Z`))
    : 'Date to be decided'
}

export function weddingCountdown(date: string | null, timeZone = 'Asia/Kolkata', now = new Date()) {
  if (!date) return { value: '—', label: 'Choose your wedding date when you’re ready' }
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: string) => parts.find((item) => item.type === type)?.value
  const today = `${part('year')}-${part('month')}-${part('day')}`
  const days = Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000,
  )
  if (days === 0) return { value: 'Today', label: 'Your wedding day is here' }
  return {
    value: String(Math.abs(days)),
    label:
      days < 0
        ? `day${days === -1 ? '' : 's'} since your wedding`
        : `day${days === 1 ? '' : 's'} to your wedding`,
  }
}

export const dashboardSections = [
  {
    id: 'events',
    label: 'Events',
    title: 'Your celebration schedule',
    copy: 'Your wedding date is saved. Add the ceremonies, timings, and venues here when event planning is available.',
    detail: 'No ceremony schedule has been set up.',
  },
  {
    id: 'tasks',
    label: 'Tasks',
    title: 'Room for every little detail',
    copy: 'Keep responsibilities and deadlines together so everyone knows what comes next.',
    detail: 'Task planning is not available yet.',
  },
  {
    id: 'families',
    label: 'Families & RSVP',
    title: 'Bring your families together',
    copy: 'Households, guest invitations, and attendance responses will come together here.',
    detail: 'Share private invitations and track each family’s response per event.',
  },
  {
    id: 'budget',
    label: 'Budget',
    title: 'A clear view of your wedding budget',
    copy: 'Plan expenses, track commitments, and keep payments in one shared place.',
    detail: 'A wedding budget has not been set up.',
  },
  {
    id: 'invitation',
    label: 'Invitation',
    title: 'An invitation with your story',
    copy: 'Your guest-facing wedding invitation will appear here once invitation publishing is available.',
    detail: 'No guest invitation has been published.',
  },
  {
    id: 'photos',
    label: 'Photos',
    title: 'Make space for the memories',
    copy: 'Collect and share photographs from your celebrations with the people who matter.',
    detail: 'Create albums and share separate private viewing and upload links.',
  },
] as const
