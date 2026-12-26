import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface StoredObject {
  provider: 'local' | 's3';
  key: string;
  bucket?: string;
  checksum: string;
  sizeBytes: number;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly provider: 'local' | 's3';
  private readonly localDir: string;
  private readonly bucket?: string;
  private readonly s3?: S3Client;

  constructor(private readonly config: ConfigService) {
    const configured = (this.config.get<string>('STORAGE_PROVIDER') ?? 'local').toLowerCase();
    this.bucket = this.config.get<string>('S3_BUCKET') || undefined;
    const endpoint = this.config.get<string>('S3_ENDPOINT') || undefined;
    const region = this.config.get<string>('S3_REGION') || 'us-east-1';
    const accessKeyId = this.config.get<string>('S3_ACCESS_KEY_ID') || undefined;
    const secretAccessKey = this.config.get<string>('S3_SECRET_ACCESS_KEY') || undefined;

    if (configured === 's3' && this.bucket && accessKeyId && secretAccessKey) {
      this.provider = 's3';
      this.s3 = new S3Client({
        region,
        endpoint,
        forcePathStyle: this.config.get<string>('S3_FORCE_PATH_STYLE') === 'true' || Boolean(endpoint),
        credentials: { accessKeyId, secretAccessKey },
      });
    } else {
      this.provider = 'local';
      if (configured === 's3') {
        this.logger.warn('STORAGE_PROVIDER=s3 pero falta configuración S3; usando almacenamiento local.');
      }
    }

    this.localDir = resolve(
      process.cwd(),
      this.config.get<string>('STORAGE_LOCAL_DIR') ?? '.data/uploads',
    );
  }

  buildKey(orgId: string, entityType: string, originalName: string): string {
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'file';
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    return `${orgId}/${entityType}/${y}/${m}/${randomUUID()}-${safeName}`;
  }

  async put(key: string, buffer: Buffer, contentType: string): Promise<StoredObject> {
    const checksum = createHash('sha256').update(buffer).digest('hex');
    const sizeBytes = buffer.length;

    if (this.provider === 's3' && this.s3 && this.bucket) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
        }),
      );
      return { provider: 's3', key, bucket: this.bucket, checksum, sizeBytes };
    }

    const fullPath = this.resolveLocalPath(key);
    await mkdir(dirname(fullPath), { recursive: true });
    await writeFile(fullPath, buffer);
    return { provider: 'local', key, checksum, sizeBytes };
  }

  async get(key: string): Promise<Buffer> {
    if (this.provider === 's3' && this.s3 && this.bucket) {
      const res = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
      const bytes = await res.Body?.transformToByteArray();
      if (!bytes) throw new Error('Objeto S3 vacío');
      return Buffer.from(bytes);
    }
    return readFile(this.resolveLocalPath(key));
  }

  async delete(key: string): Promise<void> {
    if (this.provider === 's3' && this.s3 && this.bucket) {
      await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
      return;
    }
    try {
      await unlink(this.resolveLocalPath(key));
    } catch (err: any) {
      if (err?.code !== 'ENOENT') throw err;
    }
  }

  async signedUrl(key: string): Promise<string | null> {
    if (this.provider === 's3' && this.s3 && this.bucket) {
      const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
      return getSignedUrl(this.s3, command, { expiresIn: 300 });
    }
    return null;
  }

  private resolveLocalPath(key: string): string {
    const safe = key.replace(/\\/g, '/').replace(/^\/+/, '');
    const full = resolve(this.localDir, ...safe.split('/'));
    const root = resolve(this.localDir);
    if (!full.startsWith(root)) {
      throw new Error('Ruta de almacenamiento inválida');
    }
    return full;
  }
}
