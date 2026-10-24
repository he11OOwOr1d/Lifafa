import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmailSender } from '@/lib/email'

const { createTransport, sendMail } = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}))
vi.mock('nodemailer', () => ({ default: { createTransport } }))

const message = {
  to: 'guest@example.com',
  subject: 'Wedding invitation',
  text: 'Invitation details',
}

beforeEach(() => {
  vi.stubEnv('SMTP_HOST', 'smtp.gmail.com')
  vi.stubEnv('SMTP_PORT', '465')
  vi.stubEnv('SMTP_SECURE', 'true')
  vi.stubEnv('SMTP_USER', 'host@example.com')
  vi.stubEnv('SMTP_PASSWORD', 'test-password')
  vi.stubEnv('SMTP_FROM', 'Lifafa <host@example.com>')
  createTransport.mockReturnValue({ sendMail })
  sendMail.mockResolvedValue({ accepted: [message.to] })
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

describe('SMTP invitation delivery', () => {
  it('rejects missing credentials before opening a transport', () => {
    vi.stubEnv('SMTP_PASSWORD', '')
    expect(createEmailSender).toThrow('Invitation email is not configured')
    expect(createTransport).not.toHaveBeenCalled()
  })

  it('sends plain-text mail through authenticated implicit TLS', async () => {
    await createEmailSender()(message)
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: { user: 'host@example.com', pass: 'test-password' },
        disableFileAccess: true,
        disableUrlAccess: true,
      }),
    )
    expect(sendMail).toHaveBeenCalledWith({ from: 'Lifafa <host@example.com>', ...message })
  })

  it('requires STARTTLS on port 587', async () => {
    vi.stubEnv('SMTP_PORT', '587')
    vi.stubEnv('SMTP_SECURE', 'false')
    await createEmailSender()(message)
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ port: 587, secure: false, requireTLS: true }),
    )
  })

  it.each([
    ['invalid', 'true'],
    ['70000', 'true'],
    ['465', 'false'],
    ['587', 'true'],
  ])('rejects invalid SMTP port/TLS settings (%s, %s)', (port, secure) => {
    vi.stubEnv('SMTP_PORT', port)
    vi.stubEnv('SMTP_SECURE', secure)
    expect(createEmailSender).toThrow()
    expect(createTransport).not.toHaveBeenCalled()
  })

  it('reports authentication failure without exposing provider response or password', async () => {
    sendMail.mockRejectedValue({ code: 'EAUTH', message: 'sensitive provider details' })
    await expect(createEmailSender()(message)).rejects.toThrow('Email authentication failed.')
  })

  it('does not treat a rejected recipient as a successful send', async () => {
    sendMail.mockResolvedValue({ accepted: [], rejected: [message.to] })
    await expect(createEmailSender()(message)).rejects.toThrow('did not accept this recipient')
  })

  it('reports connection timeouts clearly', async () => {
    sendMail.mockRejectedValue({ code: 'ETIMEDOUT' })
    await expect(createEmailSender()(message)).rejects.toThrow(
      'Unable to connect to the email provider.',
    )
  })
})
