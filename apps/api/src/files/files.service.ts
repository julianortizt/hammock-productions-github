import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { files, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import { StorageService } from './storage.service';
import type { AuthenticatedUser } from '../common/auth.types';
import {
  IMAGE_MIME_TYPES,
  processImageBuffer,
  validateMagicBytes,
} from './file-validation';

export const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'application/pdf',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'text/plain',
]);
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

@Injectable()
export class FilesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly storage: StorageService,
  ) {}

  /**
   * Valida mimetype declarado + contenido real (magic bytes) y procesa
   * imágenes (orientación EXIF, dimensión máxima y re-codificación).
   */
  async prepareBuffer(buffer: Buffer, mimeType: string): Promise<Buffer> {
    if (!ALLOWED_MIME.has(mimeType)) {
      throw new BadRequestException(`Tipo de archivo no permitido: ${mimeType}`);
    }
    if (!buffer || buffer.length === 0) throw new BadRequestException('Archivo vacío');
    if (buffer.length > MAX_FILE_BYTES) throw new BadRequestException('El archivo supera 25 MB');
    const validation = validateMagicBytes(buffer, mimeType);
    if (!validation.valid) {
      throw new BadRequestException(
        validation.reason ?? 'El contenido del archivo no coincide con el tipo declarado',
      );
    }
    if (IMAGE_MIME_TYPES.has(mimeType)) {
      try {
        return await processImageBuffer(buffer, mimeType);
      } catch {
        throw new BadRequestException('La imagen no es válida o está corrupta');
      }
    }
    return buffer;
  }

  async upload(user: AuthenticatedUser, file: Express.Multer.File, entityType?: string, entityId?: string) {
    if (!file) throw new BadRequestException('Archivo requerido');
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException(`Tipo de archivo no permitido: ${file.mimetype}`);
    }
    if (file.size > MAX_FILE_BYTES || file.buffer.length > MAX_FILE_BYTES) {
      throw new BadRequestException('El archivo supera 25 MB');
    }
    if (entityType && !/^[a-z_]{2,60}$/i.test(entityType)) throw new BadRequestException('entityType inválido');
    if (entityId && !/^[0-9a-f-]{36}$/i.test(entityId)) throw new BadRequestException('entityId inválido');

    const processed = await this.prepareBuffer(file.buffer, file.mimetype);
    const key = this.storage.buildKey(user.orgId, entityType ?? 'general', file.originalname);
    const stored = await this.storage.put(key, processed, file.mimetype);
    const [record] = await this.db
      .insert(files)
      .values({
        orgId: user.orgId,
        uploadedBy: user.userId,
        storageProvider: stored.provider,
        storageKey: stored.key,
        bucket: stored.bucket,
        originalName: file.originalname.slice(0, 255),
        mimeType: file.mimetype,
        sizeBytes: String(stored.sizeBytes),
        checksum: stored.checksum,
        entityType,
        entityId,
      })
      .returning();
    return record;
  }

  async createFromBuffer(
    user: AuthenticatedUser,
    buffer: Buffer,
    filename: string,
    mimeType: string,
    entityType?: string,
    entityId?: string,
  ) {
    const processed = await this.prepareBuffer(buffer, mimeType);
    const key = this.storage.buildKey(user.orgId, entityType ?? 'general', filename);
    const stored = await this.storage.put(key, processed, mimeType);
    const [record] = await this.db
      .insert(files)
      .values({
        orgId: user.orgId,
        uploadedBy: user.userId,
        storageProvider: stored.provider,
        storageKey: stored.key,
        bucket: stored.bucket,
        originalName: filename.slice(0, 255),
        mimeType,
        sizeBytes: String(stored.sizeBytes),
        checksum: stored.checksum,
        entityType,
        entityId,
      })
      .returning();
    return record!;
  }

  async list(user: AuthenticatedUser, entityType?: string, entityId?: string) {
    const conditions = [eq(files.orgId, user.orgId)];
    if (entityType) conditions.push(eq(files.entityType, entityType));
    if (entityId) conditions.push(eq(files.entityId, entityId));
    return this.db
      .select({
        id: files.id,
        originalName: files.originalName,
        mimeType: files.mimeType,
        sizeBytes: files.sizeBytes,
        visibility: files.visibility,
        entityType: files.entityType,
        entityId: files.entityId,
        createdAt: files.createdAt,
      })
      .from(files)
      .where(and(...conditions))
      .orderBy(desc(files.createdAt));
  }

  async getRecord(user: AuthenticatedUser, fileId: string) {
    const [record] = await this.db
      .select()
      .from(files)
      .where(and(eq(files.id, fileId), eq(files.orgId, user.orgId)))
      .limit(1);
    if (!record) throw new NotFoundException('Archivo no encontrado');
    return record;
  }

  async download(user: AuthenticatedUser, fileId: string, res: Response) {
    const record = await this.getRecord(user, fileId);
    const signed = await this.storage.signedUrl(record.storageKey);
    if (signed) return res.redirect(signed);
    const buffer = await this.storage.get(record.storageKey);
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(record.originalName)}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  }

  async remove(user: AuthenticatedUser, fileId: string) {
    const record = await this.getRecord(user, fileId);
    await this.storage.delete(record.storageKey);
    await this.db.delete(files).where(eq(files.id, fileId));
    return { removed: true };
  }
}
