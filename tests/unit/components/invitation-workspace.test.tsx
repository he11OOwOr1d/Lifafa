import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { InvitationWorkspace } from '@/components/invitations/invitation-workspace'
import { ShareDialog } from '@/components/invitations/share-dialog'
import { GuestExperience } from '@/components/invitations/guest-experience'
import { defaultInvitation, type InvitationWorkspaceData } from '@/lib/invitation-validation'
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('qrcode', () => ({ default: { toDataURL: async () => 'data:image/png;base64,cXI=' } }))
const data: InvitationWorkspaceData = {
  input: defaultInvitation,
  cover: null,
  published: false,
  version: 0,
  role: 'ADMIN',
  readiness: { names: true, dateCity: true, publishedEvents: true },
  general: {
    ...defaultInvitation,
    brideName: 'Asha',
    groomName: 'Dev',
    date: '2027-02-14',
    city: 'Jaipur',
    timeZone: 'Asia/Kolkata',
    familyName: '',
    events: [],
    cover: null,
  },
  families: [],
}
beforeEach(() => {
  vi.clearAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
  window.history.replaceState(null, '', '/')
})
describe('Invitation workspace', () => {
  it('requires explicit confirmation to publish and reloads saved status', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...data, published: true, version: 1 }),
      })
    vi.stubGlobal('fetch', fetchMock)
    render(<InvitationWorkspace initialData={data} />)
    await userEvent.click(screen.getByRole('button', { name: 'Publish invitation' }))
    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.click(screen.getAllByRole('button', { name: 'Publish invitation' })[1]!)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('ready to share'))
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/app/invitation/publish')
  })
  it('allows Organiser editing but offers no publication action', async () => {
    render(<InvitationWorkspace initialData={{ ...data, role: 'ORGANISER' }} />)
    expect(screen.queryByRole('button', { name: 'Publish invitation' })).toBeNull()
    await userEvent.type(screen.getByLabelText('Invitation heading'), '!')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
  })
  it('requires confirmation before disabling an active private link', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({
          state: 'ACTIVE',
          version: 0,
          urlToken: 'a'.repeat(43),
          eligible: true,
          reason: '',
          keyChanged: false,
          markedSentAt: null,
        }),
      })
    vi.stubGlobal('fetch', fetchMock)
    render(
      <ShareDialog
        familyId="family"
        familyName="The Sharma Family"
        coupleNames="Asha & Dev"
        onClose={vi.fn()}
      />,
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Disable link' }))
    expect(
      screen.getByRole('heading', { name: 'Disable this invitation link?' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await userEvent.click(screen.getByRole('button', { name: 'Disable link' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3))
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body).action).toBe('revoke')
  })
  it('renders a neutral unavailable page without a token or private data', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    render(<GuestExperience />)
    expect(
      await screen.findByRole('heading', { name: 'Invitation currently unavailable' }),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.queryByText('Asha')).toBeNull()
  })
})
