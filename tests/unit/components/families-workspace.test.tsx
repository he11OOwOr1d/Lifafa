import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { FamiliesWorkspace } from '@/components/families/families-workspace'
import { FamilyImport } from '@/components/families/family-import'
import type { FamilyData, Family } from '@/lib/family-validation'
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const family: Family = {
  id: '012345678901234567890123',
  familyName: 'The Sharma Family',
  contactName: 'Neha',
  phone: '+919876543210',
  email: '',
  tags: [],
  notes: 'Private team note',
  eventIds: [],
  state: 'ACTIVE',
  version: 0,
  updatedAt: '2026-10-25T00:00Z',
}
const empty: FamilyData = { families: [], events: [], role: 'ADMIN' }
beforeEach(() => {
  vi.clearAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
describe('Families workspace', () => {
  it('creates a family and explicitly confirms duplicates without overwriting', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, json: async () => ({ duplicates: [{ ...family }] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<FamiliesWorkspace data={empty} />)
    await userEvent.click(screen.getByRole('button', { name: 'Add your first family' }))
    await userEvent.type(screen.getByLabelText('Family/salutation name *'), 'Sharma siblings')
    await userEvent.type(screen.getByLabelText('Contact person *'), 'Neha')
    await userEvent.type(screen.getByLabelText('Phone with country calling code *'), family.phone)
    await userEvent.click(screen.getByRole('button', { name: 'Add family' }))
    expect(
      await screen.findByRole('heading', { name: 'Possible duplicate household' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Save as separate family' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body).allowDuplicate).toBe(true)
  })
  it('hides export for Organisers and confirms archiving', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<FamiliesWorkspace data={{ ...empty, role: 'ORGANISER', families: [family] }} />)
    expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull()
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Details for The Sharma Family' })[0]!,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Archive family' }))
    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Archive family' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).state).toBe('ARCHIVED')
  })
  it('requires duplicate row acknowledgement before import and displays server-confirmed counts', async () => {
    const row = {
      row: 2,
      input: { ...family },
      errors: [],
      warnings: ['Matches existing family'],
      familyName: family.familyName,
      contactName: family.contactName,
      phone: family.phone,
      email: '',
    }
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'preview', rows: [row] }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          imported: 1,
          skipped: 0,
          failed: 0,
          details: [{ row: 2, state: 'IMPORTED', message: 'Created' }],
        }),
      })
    vi.stubGlobal('fetch', fetchMock)
    render(<FamilyImport busy={false} setBusy={vi.fn()} onClose={vi.fn()} />)
    const file = new File(['familyName,contactName,phone\nA,Neha,+919876543210'], 'families.csv', {
      type: 'text/csv',
    })
    Object.defineProperty(file, 'text', {
      value: async () => 'familyName,contactName,phone\nA,Neha,+919876543210',
    })
    await userEvent.upload(screen.getByLabelText('Choose CSV file'), file)
    await userEvent.click(screen.getByRole('button', { name: 'Preview CSV' }))
    const confirm = await screen.findByRole('button', { name: 'Confirm & import 1 record' })
    expect(confirm).toBeDisabled()
    await userEvent.click(
      screen.getByRole('checkbox', {
        name: 'Import CSV row 2 as a separate family despite duplicate warnings',
      }),
    )
    await userEvent.click(confirm)
    expect(await screen.findByRole('status')).toHaveTextContent('1 imported · 0 skipped · 0 failed')
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toMatchObject({
      rows: [2],
      duplicateRows: [2],
    })
  })
  it('previews pasted CSV through the same server validation path', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ id: 'paste-preview', rows: [] }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<FamilyImport busy={false} setBusy={vi.fn()} onClose={vi.fn()} />)
    await userEvent.click(screen.getByText('Or paste CSV text'))
    const csv = 'familyName,contactName,phone\nA,Neha,+12025550101'
    await userEvent.type(screen.getByLabelText('CSV content'), csv)
    await userEvent.click(screen.getByRole('button', { name: 'Preview CSV' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[0]![1].body).csv).toBe(csv)
  })
})
