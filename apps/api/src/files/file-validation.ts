import sharp from 'sharp';

export type DetectedFileKind =
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'avif'
  | 'pdf'
  | 'mp3'
  | 'wav'
  | 'ogg'
  | 'text';

export const MIME_TO_KIND: Record<string, DetectedFileKind> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
  'text/plain': 'text',
};

export const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export const MAX_IMAGE_DIMENSION = 2560;

export interface MagicValidationResult {
  valid: boolean;
  expected?: DetectedFileKind;
  detected: DetectedFileKind | null;
  reason?: string;
}

function ascii(buffer: Buffer, start: number, end: number): string {
  return buffer.subarray(start, end).toString('latin1');
}

function startsWith(buffer: Buffer, bytes: number[]): boolean {
  if (buffer.length < bytes.length) return false;
  for (let i = 0; i < bytes.length; i += 1) {
    if (buffer[i] !== bytes[i]) return false;
  }
  return true;
}

function isAvif(buffer: Buffer): boolean {
  if (buffer.length < 12) return false;
  if (ascii(buffer, 4, 8) !== 'ftyp') return false;
  const majorBrand = ascii(buffer, 8, 12);
  if (majorBrand === 'avif' || majorBrand === 'avis') return true;
  const declaredSize = buffer.readUInt32BE(0);
  const boxEnd =
    declaredSize >= 16 ? Math.min(buffer.length, declaredSize) : buffer.length;
  for (let offset = 16; offset + 4 <= boxEnd; offset += 4) {
    const brand = ascii(buffer, offset, offset + 4);
    if (brand === 'avif' || brand === 'avis') return true;
  }
  return false;
}

function isMp3(buffer: Buffer): boolean {
  if (buffer.length >= 3 && ascii(buffer, 0, 3) === 'ID3') return true;
  if (buffer.length < 2) return false;
  const b0 = buffer[0]!;
  const b1 = buffer[1]!;
  if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return false;
  // Bits 4-3: versión (01 es reservada); bits 2-1: capa (00 es reservada).
  if ((b1 & 0x18) === 0x08) return false;
  if ((b1 & 0x06) === 0x00) return false;
  return true;
}

function isPlainText(buffer: Buffer): boolean {
  if (buffer.length === 0) return false;
  for (let i = 0; i < buffer.length; i += 1) {
    const byte = buffer[i]!;
    if (byte === 0x00 || byte === 0x7f) return false;
    if (byte < 0x20 && byte !== 0x09 && byte !== 0x0a && byte !== 0x0d && byte !== 0x0c) {
      return false;
    }
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return true;
  } catch {
    return false;
  }
}

/** Detecta el tipo real de un buffer a partir de sus magic bytes. */
export function detectFileKind(buffer: Buffer): DetectedFileKind | null {
  if (!buffer || buffer.length === 0) return null;

  // JPEG: FF D8 FF
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'jpeg';
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  // WebP: RIFF....WEBP
  if (buffer.length >= 12 && ascii(buffer, 0, 4) === 'RIFF' && ascii(buffer, 8, 12) === 'WEBP') {
    return 'webp';
  }
  // AVIF: caja ISO BMFF ftyp con marca avif/avis
  if (isAvif(buffer)) return 'avif';
  // WAV: RIFF....WAVE
  if (buffer.length >= 12 && ascii(buffer, 0, 4) === 'RIFF' && ascii(buffer, 8, 12) === 'WAVE') {
    return 'wav';
  }
  // PDF: %PDF-
  if (startsWith(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf';
  // OGG: OggS
  if (buffer.length >= 4 && ascii(buffer, 0, 4) === 'OggS') return 'ogg';
  // MP3: etiqueta ID3 o sincronía de trama MPEG
  if (isMp3(buffer)) return 'mp3';
  // Texto plano: UTF-8 válido sin caracteres de control binarios
  if (isPlainText(buffer)) return 'text';
  return null;
}

/**
 * Valida que el contenido real (`buffer`) coincida con el mimetype declarado.
 * No confía en la extensión ni en el Content-Type enviado por el cliente.
 */
export function validateMagicBytes(buffer: Buffer, declaredMime: string): MagicValidationResult {
  const expected = MIME_TO_KIND[declaredMime];
  const detected = detectFileKind(buffer);
  if (!expected) {
    return {
      valid: false,
      detected,
      reason: `Tipo de archivo no permitido: ${declaredMime}`,
    };
  }
  if (!detected) {
    return {
      valid: false,
      expected,
      detected: null,
      reason: 'El contenido del archivo no corresponde a ningún tipo permitido',
    };
  }
  if (detected !== expected) {
    return {
      valid: false,
      expected,
      detected,
      reason: `El contenido real (${detected}) no coincide con el tipo declarado (${declaredMime})`,
    };
  }
  return { valid: true, expected, detected };
}

/**
 * Normaliza una imagen: aplica orientación EXIF, limita la dimensión máxima sin
 * agrandar y re-codifica conservando el formato declarado.
 */
export async function processImageBuffer(buffer: Buffer, mimeType: string): Promise<Buffer> {
  let pipeline = sharp(buffer, { failOn: 'error' })
    .rotate()
    .resize({
      width: MAX_IMAGE_DIMENSION,
      height: MAX_IMAGE_DIMENSION,
      fit: 'inside',
      withoutEnlargement: true,
    });

  switch (mimeType) {
    case 'image/jpeg':
      pipeline = pipeline.jpeg({ quality: 88 });
      break;
    case 'image/png':
      pipeline = pipeline.png({ compressionLevel: 9 });
      break;
    case 'image/webp':
      pipeline = pipeline.webp({ quality: 88 });
      break;
    case 'image/avif':
      pipeline = pipeline.avif({ quality: 60 });
      break;
    default:
      throw new Error(`Formato de imagen no soportado para procesamiento: ${mimeType}`);
  }

  const { data } = await pipeline.toBuffer({ resolveWithObject: true });
  return data;
}
