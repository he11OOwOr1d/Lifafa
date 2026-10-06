import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AuthExperience } from '@/components/auth/auth-experience'

describe('AuthExperience', () => {
  it('validates the email address before anything else', async () => {
    const user = userEvent.setup()
    render(<AuthExperience />)
    await user.click(screen.getByRole('button', { name: /email me a sign-in link/i }))
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument()
  })

  it('reports that sign-in is not connected instead of sending mail', async () => {
    const user = userEvent.setup()
    render(<AuthExperience />)
    await user.type(screen.getByLabelText(/email address/i), 'nikhil@example.com')
    await user.click(screen.getByRole('button', { name: /email me a sign-in link/i }))
    expect(await screen.findByRole('status')).toHaveTextContent(/no email was sent/i)
  })
})
