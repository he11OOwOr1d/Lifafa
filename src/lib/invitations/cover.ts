import sharp from 'sharp'
import { InvitationError } from '@/lib/invitation-validation'
export async function normalizeCover(buffer: Buffer) {
  if (!buffer.length || buffer.length > 2 * 1024 * 1024)
    throw new InvitationError('Choose a JPEG, PNG, or WebP image up to 2 MB.', 400)
  try {
    const source = sharp(buffer, { limitInputPixels: 16000000, animated: false }),
      metadata = await source.metadata()
    if (!['jpeg', 'png', 'webp'].includes(metadata.format || '') || (metadata.pages ?? 1) > 1)
      throw new Error('format')
    const output = await source
      .rotate()
      .resize({ width: 1400, height: 900, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer()
    if (output.length > 400000)
      throw new InvitationError('This image is too detailed. Choose a smaller image.')
    return `data:image/jpeg;base64,${output.toString('base64')}`
  } catch (error) {
    if (error instanceof InvitationError) throw error
    throw new InvitationError(
      'Choose a valid, non-animated JPEG, PNG, or WebP image up to 16 megapixels.',
    )
  }
}
