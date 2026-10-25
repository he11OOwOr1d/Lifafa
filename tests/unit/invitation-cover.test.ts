// @vitest-environment node
import { describe, it, expect } from 'vitest'
import sharp from 'sharp'
import { normalizeCover } from '@/lib/invitations/cover'
describe('invitation covers', () => {
  it('resizes and strips metadata before persistence', async () => {
    const input = await sharp({
        create: { width: 1600, height: 1000, channels: 3, background: '#4a2835' },
      })
        .withMetadata()
        .png()
        .toBuffer(),
      url = await normalizeCover(input),
      output = Buffer.from(url.split(',')[1]!, 'base64'),
      metadata = await sharp(output).metadata()
    expect(metadata.width).toBeLessThanOrEqual(1400)
    expect(metadata.height).toBeLessThanOrEqual(900)
    expect(metadata.exif).toBeUndefined()
    expect(metadata.format).toBe('jpeg')
    expect(output.length).toBeLessThan(400000)
  })
  it('rejects oversized, invalid and executable/vector inputs', async () => {
    await expect(normalizeCover(Buffer.alloc(2 * 1024 * 1024 + 1))).rejects.toThrow('2 MB')
    await expect(normalizeCover(Buffer.from('not an image'))).rejects.toThrow('valid')
    await expect(
      normalizeCover(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>'),
      ),
    ).rejects.toThrow('valid')
  })
})
