import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ResponseForm } from '@/components/rsvp/response-form'
import type { RsvpResponse } from '@/lib/rsvp-validation'
const row: RsvpResponse = {
  eventId: '000000000000000000000001',
  eventName: 'Haldi',
  eventState: 'PUBLISHED',
  date: '2027-02-13',
  startTime: '10:00',
  venue: 'Garden',
  response: 'AWAITING',
  adults: 0,
  children: 0,
  message: '',
  version: 0,
  source: '',
  updatedAt: null,
  updatedBy: '',
  needsReview: false,
}
function props() {
  return {
    responses: [row],
    busy: false,
    error: '',
    conflict: false,
    onReload: vi.fn(),
    onSave: vi.fn().mockResolvedValue(undefined),
    onCancel: vi.fn(),
  }
}
describe('RSVP review journey', () => {
  it('requires a positive count before reviewing an attending response', async () => {
    render(<ResponseForm {...props()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Attending' }))
    await userEvent.click(screen.getByRole('button', { name: 'Review response' }))
    expect(screen.getByRole('alert')).toHaveTextContent('at least one guest')
    expect(screen.getByLabelText('Adults for Haldi')).toHaveValue(0)
  })
  it('shows large counts explicitly and requires confirmation before saving', async () => {
    const p = props()
    render(<ResponseForm {...p} />)
    await userEvent.click(screen.getByRole('button', { name: 'Attending' }))
    fireEvent.change(screen.getByLabelText('Adults for Haldi'), { target: { value: '16' } })
    await userEvent.click(screen.getByRole('button', { name: 'Review response' }))
    expect(screen.getByText('16 adults and 0 children — 16 guests')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Confirm response' })).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox'))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm response' }))
    expect(p.onSave).toHaveBeenCalledWith(
      [expect.objectContaining({ adults: 16, confirmLarge: true })],
      'MANUAL',
    )
  })
  it('confirms zeroing existing attendance before decline', async () => {
    render(
      <ResponseForm
        {...props()}
        responses={[{ ...row, response: 'ATTENDING', adults: 4, children: 1 }]}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Unable to attend' }))
    await userEvent.click(screen.getByRole('button', { name: 'Review response' }))
    expect(
      screen.getByText('Declining Haldi sets its adult and child counts to zero.'),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Confirm response' })).toBeDisabled()
  })
  it('preserves drafts on errors and offers reload on conflict', async () => {
    const p = props(),
      { rerender } = render(<ResponseForm {...p} />)
    await userEvent.click(screen.getByRole('button', { name: 'Attending' }))
    fireEvent.change(screen.getByLabelText('Adults for Haldi'), { target: { value: '3' } })
    rerender(<ResponseForm {...p} error="Modified elsewhere" conflict />)
    expect(screen.getByLabelText('Adults for Haldi')).toHaveValue(3)
    expect(screen.getByRole('button', { name: 'Review response' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Load latest counts' }))
    expect(p.onReload).toHaveBeenCalled()
  })
  it('saves only the edited event so another event’s response stays independent', async () => {
    const p = props()
    render(
      <ResponseForm
        {...p}
        responses={[
          { ...row, response: 'ATTENDING', adults: 2 },
          {
            ...row,
            eventId: '000000000000000000000002',
            eventName: 'Reception',
            response: 'DECLINED',
          },
        ]}
      />,
    )
    expect(screen.getByRole('button', { name: 'Review response' })).toBeDisabled()
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Adults for Haldi' }), {
      target: { value: '3' },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Review response' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirm response' }))
    expect(p.onSave).toHaveBeenCalledWith(
      [expect.objectContaining({ eventId: row.eventId, adults: 3 })],
      'MANUAL',
    )
  })
})
