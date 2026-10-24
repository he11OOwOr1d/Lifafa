import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { AcceptInvitation } from '@/components/members/accept-invitation'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}))
vi.mock('next-auth/react', () => ({ signIn: mocks.signIn, signOut: mocks.signOut }))
const invitation = {
  email: 'guest@example.com',
  weddingTitle: 'Priya & Arjun',
  invitedBy: 'Priya',
  role: 'ORGANISER',
  existingAccount: false,
}
const response = (body: unknown, ok = true) => ({ ok, json: async () => body })
let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  window.history.replaceState(null, '', `/join#${'a'.repeat(64)}`)
  fetchMock = vi.fn().mockResolvedValue(response(invitation))
  vi.stubGlobal('fetch', fetchMock)
  mocks.signIn.mockResolvedValue({ ok: true })
})
afterEach(() => vi.unstubAllGlobals())

describe('invitation join form', () => {
  it('creates an account and signs in without visiting separate signup or acceptance screens', async () => {
    fetchMock
      .mockResolvedValueOnce(response(invitation))
      .mockResolvedValueOnce(response({ ok: true, email: invitation.email }))
    render(<AcceptInvitation email={null} />)
    fireEvent.change(await screen.findByLabelText('Your name'), { target: { value: 'Nikhil' } })
    expect(screen.getByLabelText('Invited email')).toHaveAttribute('readonly')
    expect(screen.getByText('Joining as Organiser')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Choose a password'), {
      target: { value: 'my-long-password' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Join wedding' }))
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/onboarding/success'))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/member-invitations/register',
      expect.objectContaining({
        body: JSON.stringify({
          token: 'a'.repeat(64),
          name: 'Nikhil',
          password: 'my-long-password',
        }),
      }),
    )
    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/v1/member-invitations/accept',
      expect.anything(),
    )
    expect(sessionStorage.getItem('lifafa-member-invite')).toBeNull()
  })
  it('asks existing users for their password and accepts after signing in', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ ...invitation, existingAccount: true }))
      .mockResolvedValueOnce(response({ ok: true }))
    render(<AcceptInvitation email={null} />)
    fireEvent.change(await screen.findByLabelText('Password'), {
      target: { value: 'existing-password' },
    })
    expect(screen.queryByLabelText('Your name')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Join wedding' }))
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith('/onboarding/success'))
    expect(mocks.signIn).toHaveBeenCalledWith(
      'credentials',
      expect.objectContaining({ email: invitation.email }),
    )
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/member-invitations/accept', expect.anything())
  })
  it('blocks acceptance while signed in to a different account', async () => {
    render(<AcceptInvitation email="other@example.com" />)
    expect(
      await screen.findByRole('button', { name: 'Use the invited account' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join wedding' })).not.toBeInTheDocument()
  })
  it('shows an expired invitation without an account creation form', async () => {
    fetchMock.mockResolvedValue(
      response({ error: 'This invitation is expired, already used, or invalid.' }, false),
    )
    render(<AcceptInvitation email={null} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('expired')
    expect(screen.queryByLabelText('Your name')).not.toBeInTheDocument()
  })
})
