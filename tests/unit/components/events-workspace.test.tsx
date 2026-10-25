import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { EventsWorkspace } from '@/components/events/events-workspace'
import type { WeddingEvent } from '@/lib/event-validation'
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const event: WeddingEvent = {
  id: '012345678901234567890123',
  name: 'Mehendi',
  description: 'Henna and music',
  date: '2027-02-14',
  startTime: '',
  startTimeTbc: true,
  endDate: '',
  endTime: '',
  dressCode: 'Green',
  venue: { name: 'Courtyard', address: 'Jaipur', landmark: '', mapUrl: '' },
  state: 'DRAFT',
  position: 0,
  version: 0,
  startAt: null,
  endAt: null,
}
beforeEach(() => {
  vi.clearAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
describe('Events workspace', () => {
  it('opens the event form from the empty state', async () => {
    render(<EventsWorkspace events={[]} timeZone="Asia/Kolkata" />)
    await userEvent.click(screen.getByRole('button', { name: /Add your first event/ }))
    expect(screen.getByRole('heading', { name: 'Add new celebration' })).toBeInTheDocument()
    expect(screen.getByLabelText('Event name *')).toBeInTheDocument()
  })
  it('saves a draft and refreshes saved data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ event }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<EventsWorkspace events={[]} timeZone="Asia/Kolkata" />)
    await userEvent.click(screen.getByRole('button', { name: /Add your first event/ }))
    await userEvent.type(screen.getByLabelText('Event name *'), 'Mehendi')
    fireEvent.submit(screen.getByRole('button', { name: 'Save draft' }).closest('form')!)
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    const body = JSON.parse(fetchMock.mock.calls[0]![1].body)
    expect(body.name).toBe('Mehendi')
    expect(body.state).toBe('DRAFT')
    expect(body.id).toMatch(/^[a-f0-9]{24}$/)
    expect(screen.getByRole('status')).toHaveTextContent('Draft saved')
  })
  it('shows publication errors and requires explicit cancellation confirmation', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Add a date before publishing.', field: 'date' }),
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<EventsWorkspace events={[event]} timeZone="Asia/Kolkata" />)
    await userEvent.click(screen.getByRole('button', { name: /View details.*Mehendi/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Publish event' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Add a date')
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    await userEvent.click(screen.getByRole('button', { name: /Cancel event.*Mehendi/ }))
    expect(screen.getByRole('button', { name: 'Confirm cancellation' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
