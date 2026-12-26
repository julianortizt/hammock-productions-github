import sharp from 'sharp';
import {
  detectFileKind,
  processImageBuffer,
  validateMagicBytes,
} from '../src/files/file-validation';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]),
]);
const webp = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP'),
  Buffer.from('VP8 '),
]);
const avif = (() => {
  const buf = Buffer.alloc(24);
  buf.writeUInt32BE(24, 0);
  buf.write('ftyp', 4, 'latin1');
  buf.write('avif', 8, 'latin1');
  buf.writeUInt32BE(0, 12);
  buf.write('mif1', 16, 'latin1');
  buf.write('avif', 20, 'latin1');
  return buf;
})();
const avifCompatible = (() => {
  const buf = Buffer.alloc(24);
  buf.writeUInt32BE(24, 0);
  buf.write('ftyp', 4, 'latin1');
  buf.write('mif1', 8, 'latin1');
  buf.writeUInt32BE(0, 12);
  buf.write('miaf', 16, 'latin1');
  buf.write('avis', 20, 'latin1');
  return buf;
})();
const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n', 'latin1');
const mp3Id3 = Buffer.concat([Buffer.from('ID3'), Buffer.from([0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])]);
const mp3Frame = Buffer.from([0xff, 0xfb, 0x90, 0x00, 0x00, 0x00]);
const wav = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WAVE'),
  Buffer.from('fmt '),
]);
const ogg = Buffer.concat([Buffer.from('OggS'), Buffer.from([0x00, 0x02, 0x00, 0x00])]);
const text = Buffer.from('Hola mundo, archivo de texto plano.\nSegunda línea.\n', 'utf8');
const binary = Buffer.from([0x00, 0x01, 0x02, 0x03, 0xfe, 0xff]);

describe('detectFileKind', () => {
  it.each([
    ['jpeg', jpeg],
    ['png', png],
    ['webp', webp],
    ['avif', avif],
    ['avif', avifCompatible],
    ['pdf', pdf],
    ['mp3', mp3Id3],
    ['mp3', mp3Frame],
    ['wav', wav],
    ['ogg', ogg],
    ['text', text],
  ] as const)('detecta %s', (kind, buffer) => {
    expect(detectFileKind(buffer)).toBe(kind);
  });

  it('devuelve null para buffers vacíos o binarios desconocidos', () => {
    expect(detectFileKind(Buffer.alloc(0))).toBeNull();
    expect(detectFileKind(binary)).toBeNull();
  });
});

describe('validateMagicBytes', () => {
  it.each([
    ['image/jpeg', jpeg],
    ['image/png', png],
    ['image/webp', webp],
    ['image/avif', avif],
    ['application/pdf', pdf],
    ['audio/mpeg', mp3Id3],
    ['audio/wav', wav],
    ['audio/ogg', ogg],
    ['text/plain', text],
  ] as const)('acepta %s cuando el contenido coincide', (mime, buffer) => {
    const result = validateMagicBytes(buffer, mime);
    expect(result.valid).toBe(true);
    expect(result.detected).toBe(result.expected);
  });

  it('rechaza un PNG declarado como JPEG', () => {
    const result = validateMagicBytes(png, 'image/jpeg');
    expect(result.valid).toBe(false);
    expect(result.detected).toBe('png');
    expect(result.expected).toBe('jpeg');
  });

  it('rechaza texto declarado como imagen y binario declarado como texto', () => {
    expect(validateMagicBytes(text, 'image/png').valid).toBe(false);
    const binaryAsText = validateMagicBytes(binary, 'text/plain');
    expect(binaryAsText.valid).toBe(false);
    expect(binaryAsText.detected).toBeNull();
  });

  it('rechaza un PDF declarado como audio y un JPEG declarado como texto', () => {
    expect(validateMagicBytes(pdf, 'audio/mpeg').valid).toBe(false);
    expect(validateMagicBytes(jpeg, 'text/plain').valid).toBe(false);
  });

  it('rechaza mimetypes no permitidos aunque el contenido sea válido', () => {
    const result = validateMagicBytes(png, 'image/svg+xml');
    expect(result.valid).toBe(false);
    expect(result.expected).toBeUndefined();
  });

  it('rechaza buffers vacíos', () => {
    expect(validateMagicBytes(Buffer.alloc(0), 'image/png').valid).toBe(false);
  });
});

describe('processImageBuffer', () => {
  it('re-codifica una imagen pequeña sin agrandarla y conserva el formato', async () => {
    const input = await sharp({
      create: { width: 40, height: 20, channels: 3, background: { r: 200, g: 30, b: 30 } },
    })
      .png()
      .toBuffer();

    const output = await processImageBuffer(input, 'image/png');
    const meta = await sharp(output).metadata();
    expect(meta.format).toBe('png');
    expect(meta.width).toBe(40);
    expect(meta.height).toBe(20);
  });

  it('limita la dimensión máxima a 2560px sin agrandar', async () => {
    const input = await sharp({
      create: { width: 3000, height: 20, channels: 3, background: { r: 10, g: 120, b: 220 } },
    })
      .jpeg()
      .toBuffer();

    const output = await processImageBuffer(input, 'image/jpeg');
    const meta = await sharp(output).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.width).toBe(2560);
    expect(meta.height).toBeLessThanOrEqual(20);
  });

  it('aplica la orientación EXIF antes de medir dimensiones', async () => {
    const input = await sharp({
      create: { width: 40, height: 20, channels: 3, background: { r: 30, g: 200, b: 30 } },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();

    const output = await processImageBuffer(input, 'image/jpeg');
    const meta = await sharp(output).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.width).toBe(20);
    expect(meta.height).toBe(40);
  });

  it('rechaza imágenes corruptas', async () => {
    const corrupt = Buffer.concat([jpeg, Buffer.from('esto no es una imagen real')]);
    await expect(processImageBuffer(corrupt, 'image/jpeg')).rejects.toThrow();
  });
});
