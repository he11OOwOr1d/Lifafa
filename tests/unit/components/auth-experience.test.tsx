import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthExperience } from '@/components/auth/auth-experience'
const mocks = vi.hoisted(() => ({ signIn: vi.fn(), replace: vi.fn(), refresh: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}))
vi.mock('next-auth/react', () => ({ signIn: mocks.signIn }))
beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
})
describe('AuthExperience', () => {
  it('validates email before contacting authentication', async () => {
    const user = userEvent.setup()
    render(<AuthExperience />)
    await user.click(screen.getByRole('button', { name: /^sign in$/i }))
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument()
    expect(mocks.signIn).not.toHaveBeenCalled()
  })
  it('shows invalid credentials and stays on the sign-in form', async () => {
    mocks.signIn.mockResolvedValue({ ok: false, error: 'CredentialsSignin' })
    const user = userEvent.setup()
    render(<AuthExperience />)
    await user.type(screen.getByLabelText(/email address/i), 'nikhil@example.com')
    await user.type(screen.getByLabelText(/^password$/i), 'incorrect-password')
    await user.click(screen.getByRole('button', { name: /^sign in$/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/email or password is incorrect/i)
    expect(mocks.replace).not.toHaveBeenCalled()
  })
})
