/**
 * Format réel d'une image d'après ses premiers octets (V0.3.5.0, SECURITY.md : type vérifié sur
 * le contenu, jamais sur l'extension ni sur le seul en-tête déclaré). PNG, JPEG et WebP seulement.
 */
import { LOGO_TYPES } from '../contracts';

export type LogoType = (typeof LOGO_TYPES)[number];

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function detectImageType(b: Buffer): LogoType | null {
  if (b.length >= PNG.length && b.subarray(0, PNG.length).equals(PNG)) return 'image/png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (
    b.length >= 12 &&
    b.toString('ascii', 0, 4) === 'RIFF' &&
    b.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'image/webp';
  return null;
}
