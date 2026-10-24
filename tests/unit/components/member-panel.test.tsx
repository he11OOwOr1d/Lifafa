import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemberPanel } from '@/components/members/member-panel'
const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => router }))
const roster = {
  role: 'ADMIN',
  currentMemberId: 'admin-id',
  invitations: [],
  members: [
    { id: 'admin-id', email: 'admin@example.com', role: 'ADMIN', version: 0 },
    { id: 'organiser-id', email: 'organiser@example.com', role: 'ORGANISER', version: 3 },
  ],
}
let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  vi.clearAllMocks()
  fetchMock = vi.fn().mockImplementation(async () => ({ ok: true, json: async () => roster }))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())
describe('member management controls', () => {
  it('protects the last Admin and allows cancelling without sending a mutation', async () => {
    render(<MemberPanel />)
    const admin = (await screen.findByText('admin@example.com')).closest('li')!
    expect(within(admin).getByRole('button', { name: 'Make Organiser' })).toBeDisabled()
    expect(within(admin).getByRole('button', { name: 'Remove' })).toBeDisabled()
    const organiser = screen.getByText('organiser@example.com').closest('li')!
    fireEvent.click(within(organiser).getByRole('button', { name: 'Remove' }))
    expect(screen.getByRole('group', { name: 'Confirm member change' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('group', { name: 'Confirm member change' })).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('requires confirmation and sends the roster version when promoting a member', async () => {
    render(<MemberPanel />)
    fireEvent.click(await screen.findByRole('button', { name: 'Make Admin' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm change' }))
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/v1/app/members/organiser-id',
        expect.objectContaining({
          method: 'PATCH',
          headers: expect.objectContaining({ 'If-Match': '"3"' }),
          body: JSON.stringify({ role: 'ADMIN' }),
        }),
      ),
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Member role updated.')
  })
  it('hides management and invitation controls from Organisers', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ ...roster, role: 'ORGANISER' }) })
    render(<MemberPanel />)
    await screen.findByText('admin@example.com')
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Make Admin' })).toBeNull()
    expect(screen.queryByLabelText('Invite by email')).toBeNull()
  })
})
