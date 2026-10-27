import type { MediaAccess } from '@/lib/media-validation'
export class MediaRequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}
export function requestOptions(
  access: MediaAccess,
  body: Record<string, unknown>,
  extra: Record<string, string> = {},
) {
  return {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(access.token ? { Authorization: `Bearer ${access.token}` } : {}),
      ...extra,
    },
    body: JSON.stringify({
      ...body,
      albumId: body['albumId'] || access.albumId,
      ...(access.scope !== 'manager' ? { kind: access.scope } : {}),
    }),
    cache: 'no-store' as const,
  }
}
export const mediaEndpoint = (access: MediaAccess) =>
  access.scope === 'manager' ? '/api/v1/app/media' : '/api/media/guest'
export async function mediaRequest<T = Record<string, unknown>>(
  access: MediaAccess,
  body: Record<string, unknown>,
  extra: Record<string, string> = {},
): Promise<T> {
  const r = await fetch(mediaEndpoint(access), requestOptions(access, body, extra)),
    result = await r.json()
  if (!r.ok)
    throw new MediaRequestError(result.error || 'Photos are temporarily unavailable.', r.status)
  return result as T
}
export async function loadWorkspace() {
  const r = await fetch('/api/v1/app/media', { cache: 'no-store' }),
    result = await r.json()
  if (!r.ok) throw new MediaRequestError(result.error || 'Unable to load albums.', r.status)
  return result as import('@/lib/media-validation').MediaWorkspace
}
export function clientId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
}
