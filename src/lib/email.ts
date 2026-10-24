import nodemailer from 'nodemailer'

export class EmailError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message)
  }
}

/** Validate configuration before creating an invitation record or opening a connection. */
export function createEmailSender() {
  const host = process.env['SMTP_HOST']?.trim()
  const user = process.env['SMTP_USER']?.trim()
  const pass = process.env['SMTP_PASSWORD']
  const from = process.env['SMTP_FROM']?.trim()
  if (!host || !user || !pass || !from) {
    throw new EmailError(
      'Invitation email is not configured. Ask your administrator to configure SMTP.',
      503,
    )
  }
  const portValue = process.env['SMTP_PORT']?.trim() || '465'
  const port = Number(portValue)
  const secureValue = process.env['SMTP_SECURE']?.trim() || String(port === 465)
  if (
    !/^\d+$/.test(portValue) ||
    port < 1 ||
    port > 65535 ||
    !['true', 'false'].includes(secureValue)
  ) {
    throw new EmailError(
      'Invitation email has invalid SMTP settings. Check SMTP_PORT and SMTP_SECURE.',
      503,
    )
  }
  const secure = secureValue === 'true'
  if ((port === 465 && !secure) || (port === 587 && secure)) {
    throw new EmailError(
      'Use SMTP_SECURE=true for port 465 or SMTP_SECURE=false for port 587.',
      503,
    )
  }
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    auth: { user, pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  })

  return async function sendEmail(message: { to: string; subject: string; text: string }) {
    try {
      const result = await transporter.sendMail({ from, ...message })
      if (!result.accepted?.length) {
        throw new EmailError(
          'The email provider did not accept this recipient. Check the address and try again.',
        )
      }
    } catch (error) {
      if (error instanceof EmailError) throw error
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
      if (code === 'EAUTH') {
        throw new EmailError(
          'Email authentication failed. Check the SMTP username and password; Gmail requires an app password.',
        )
      }
      if (['ECONNECTION', 'ECONNREFUSED', 'ETIMEDOUT', 'ESOCKET', 'EDNS'].includes(String(code))) {
        throw new EmailError(
          'Unable to connect to the email provider. Check SMTP settings and try again.',
        )
      }
      throw new EmailError(
        'The email provider could not send this invitation. Check the sender and recipient, then try again.',
      )
    }
  }
}
