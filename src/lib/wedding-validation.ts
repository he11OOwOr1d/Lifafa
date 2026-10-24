import type { WeddingSummary } from './weddings'

export function validateWedding(body: unknown): {
  value?: WeddingSummary
  errors: Record<string, string>
} {
  const fields = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const errors: Record<string, string> = {}
  const read = (key: string, max: number, required = true) => {
    const value = typeof fields[key] === 'string' ? fields[key].trim() : ''
    if ((required && !value) || value.length > max)
      errors[key] =
        `Enter ${required ? 'a' : 'an optional'} ${key === 'title' ? 'wedding space name' : key.replace(/Name$/, ' name')} of up to ${max} characters.`
    return value
  }
  const brideName = read('brideName', 100)
  const groomName = read('groomName', 100)
  const title = read('title', 160)
  const city = read('city', 120, false)
  const weddingDate =
    fields['dateUndecided'] === true
      ? null
      : typeof fields['weddingDate'] === 'string'
        ? fields['weddingDate']
        : ''
  if (
    weddingDate !== null &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(weddingDate) ||
      !Number.isFinite(Date.parse(weddingDate)) ||
      new Date(weddingDate).toISOString().slice(0, 10) !== weddingDate)
  )
    errors['weddingDate'] = 'Choose a valid date or select “Date not decided yet”.'
  return Object.keys(errors).length
    ? { errors }
    : { errors, value: { brideName, groomName, title, city, weddingDate } }
}
