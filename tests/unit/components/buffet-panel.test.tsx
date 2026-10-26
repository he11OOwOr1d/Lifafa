import { beforeEach, describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BuffetPanel } from '@/components/buffet/buffet-panel'
import type { BuffetData } from '@/lib/buffet-validation'
const data: BuffetData = {
  event: {
    id: '000000000000000000000001',
    name: 'Haldi',
    state: 'PUBLISHED',
    date: '2027-02-13',
    startTime: '10:00',
    venue: 'Garden',
    version: 0,
  },
  menu: { sections: [] },
  readOnly: false,
  timeZone: 'Asia/Kolkata',
}
const saved: BuffetData = {
  ...data,
  menu: {
    sections: [
      {
        id: '000000000000000000000002',
        title: 'Drinks',
        dishes: [
          { id: '000000000000000000000003', name: 'Jaljeera' },
          { id: '000000000000000000000004', name: 'Rose sherbet' },
        ],
      },
    ],
  },
}
function response(value: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => value }
}
beforeEach(() => {
  vi.restoreAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
describe('buffet menu editor', () => {
  it('validates new menus and confirms before discarding drafts', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(data)))
    const close = vi.fn()
    render(<BuffetPanel eventId={data.event.id} onClose={close} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Add menu' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save menu' }))
    expect(screen.getByRole('alert')).toHaveTextContent('section title')
    await userEvent.type(screen.getByLabelText('Section 1 title'), 'Welcome drinks')
    await userEvent.click(screen.getByRole('button', { name: 'Close buffet panel' }))
    expect(close).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(close).toHaveBeenCalledOnce()
  })
  it('saves the reordered dishes and confirms section deletion', async () => {
    const fetcher = vi.fn().mockResolvedValue(response(saved))
    vi.stubGlobal('fetch', fetcher)
    render(<BuffetPanel eventId={data.event.id} onClose={vi.fn()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit menu' }))
    await userEvent.click(screen.getByRole('button', { name: 'Move dish 2 in section 1 up' }))
    expect(screen.getByLabelText('Dish 1 in section 1')).toHaveValue('Rose sherbet')
    await userEvent.click(screen.getByRole('button', { name: 'Remove section 1' }))
    expect(screen.getByRole('region', { name: 'Menu confirmation' })).toHaveTextContent(
      'all its dishes',
    )
    await userEvent.click(
      screen.getByRole('region', { name: 'Menu confirmation' }).querySelector('button')!,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Save menu' }))
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3))
    const call = fetcher.mock.calls.find((c) => c[1]?.method === 'PUT')!
    expect(JSON.parse(call[1].body).sections[0].dishes[0].name).toBe('Rose sherbet')
    expect(call[1].headers['If-Match']).toBe('"0"')
  })
  it('retains the draft and request key after a network failure, and confirms conflict reload', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(response(saved))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(
        response({ error: 'Another organiser updated this event or menu.' }, false, 409),
      )
      .mockResolvedValue(response(saved))
    vi.stubGlobal('fetch', fetcher)
    render(<BuffetPanel eventId={data.event.id} onClose={vi.fn()} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit menu' }))
    fireEvent.change(screen.getByLabelText('Section 1 title'), {
      target: { value: 'Updated drinks' },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Save menu' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('draft is kept')
    expect(screen.getByLabelText('Section 1 title')).toHaveValue('Updated drinks')
    await userEvent.click(screen.getByRole('button', { name: 'Save menu' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Load latest menu' }))
    expect(screen.getByRole('region', { name: 'Menu confirmation' })).toHaveTextContent(
      'replaces your unsaved draft',
    )
    expect(fetcher.mock.calls[1]![1].headers['Idempotency-Key']).toBe(
      fetcher.mock.calls[2]![1].headers['Idempotency-Key'],
    )
    await userEvent.click(screen.getByRole('button', { name: 'Replace draft and reload' }))
    await screen.findByRole('button', { name: 'Edit menu' })
    expect(screen.queryByLabelText('Section 1 title')).not.toBeInTheDocument()
  })
  it('shows cancelled/archived menus read-only', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ ...saved, readOnly: true })))
    render(<BuffetPanel eventId={data.event.id} onClose={vi.fn()} />)
    await screen.findByText(/menu is read-only/)
    expect(screen.queryByRole('button', { name: 'Edit menu' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove menu' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Preview' })).toBeInTheDocument()
  })
})
