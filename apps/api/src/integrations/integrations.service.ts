import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import {
  apiCredentials,
  integrations,
  socialAccounts,
  type Database,
} from '@hammock/db';
import { DB } from '../database/database.service';
import { CryptoService } from '../common/crypto.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type { SaveCredentialsDto } from './integrations.dto';

interface ProviderSpec {
  provider: string;
  name: string;
  category: 'social' | 'payments' | 'email' | 'ai' | 'storage' | 'analytics';
  requiredFields: string[];
  oauth: boolean;
  implemented: 'ready' | 'requires_credentials' | 'not_implemented';
  note: string;
}

export const PROVIDER_CATALOG: ProviderSpec[] = [
  {
    provider: 'instagram',
    name: 'Instagram (Meta Graph API)',
    category: 'social',
    requiredFields: ['appId', 'appSecret'],
    oauth: true,
    implemented: 'requires_credentials',
    note: 'La estructura OAuth y el almacenamiento cifrado están implementados; falta completar el flujo de autorización y la publicación.',
  },
  {
    provider: 'tiktok',
    name: 'TikTok Content Posting API',
    category: 'social',
    requiredFields: ['clientKey', 'clientSecret'],
    oauth: true,
    implemented: 'requires_credentials',
    note: 'Requiere app aprobada por TikTok. La publicación automática no está habilitada.',
  },
  {
    provider: 'youtube',
    name: 'YouTube Data API',
    category: 'social',
    requiredFields: ['clientId', 'clientSecret'],
    oauth: true,
    implemented: 'requires_credentials',
    note: 'Necesita proyecto en Google Cloud y verificación de scopes.',
  },
  {
    provider: 'spotify',
    name: 'Spotify for Artists / Web API',
    category: 'analytics',
    requiredFields: ['clientId', 'clientSecret'],
    oauth: true,
    implemented: 'requires_credentials',
    note: 'Las métricas de Spotify for Artists no tienen API pública; solo Web API básica.',
  },
  {
    provider: 'stripe',
    name: 'Stripe',
    category: 'payments',
    requiredFields: ['secretKey', 'webhookSecret'],
    oauth: false,
    implemented: 'requires_credentials',
    note: 'Almacenamiento cifrado listo. La creación de pagos y webhooks requiere completar el cliente.',
  },
  {
    provider: 'mercadopago',
    name: 'Mercado Pago',
    category: 'payments',
    requiredFields: ['accessToken'],
    oauth: false,
    implemented: 'requires_credentials',
    note: 'Almacenamiento cifrado listo. Integración de checkout pendiente.',
  },
  {
    provider: 'smtp',
    name: 'SMTP',
    category: 'email',
    requiredFields: ['host', 'port', 'user', 'password', 'from'],
    oauth: false,
    implemented: 'ready',
    note: 'Se configura mediante variables de entorno y se usa para envíos reales.',
  },
  {
    provider: 'openai',
    name: 'Proveedor LLM compatible con OpenAI',
    category: 'ai',
    requiredFields: ['apiKey', 'model', 'baseUrl'],
    oauth: false,
    implemented: 'requires_credentials',
    note: 'El servicio de IA acepta proveedor compatible; sin clave funciona en modo heurístico.',
  },
  {
    provider: 's3',
    name: 'S3 / MinIO',
    category: 'storage',
    requiredFields: ['endpoint', 'region', 'bucket', 'accessKey', 'secretKey'],
    oauth: false,
    implemented: 'ready',
    note: 'Se configura por variables de entorno. Se usa para archivos y PDFs.',
  },
];

@Injectable()
export class IntegrationsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly crypto: CryptoService,
  ) {}

  catalog() {
    const envStatus = {
      smtp: Boolean(process.env.SMTP_HOST),
      s3: (process.env.STORAGE_PROVIDER ?? 'local') === 's3',
      openai: Boolean(process.env.AI_SERVICE_URL),
    } as Record<string, boolean>;
    return PROVIDER_CATALOG.map((spec) => ({
      ...spec,
      envConfigured: envStatus[spec.provider] ?? false,
    }));
  }

  async list(user: AuthenticatedUser) {
    const rows = await this.db
      .select()
      .from(integrations)
      .where(eq(integrations.orgId, user.orgId));
    const credentials = await this.db
      .select({ id: apiCredentials.id, provider: apiCredentials.provider, createdAt: apiCredentials.createdAt })
      .from(apiCredentials)
      .where(eq(apiCredentials.orgId, user.orgId));
    return this.catalog().map((spec) => {
      const row = rows.find((r) => r.provider === spec.provider);
      return {
        ...spec,
        status: row?.status ?? 'not_configured',
        connectedAt: row?.connectedAt ?? null,
        lastError: row?.lastError ?? null,
        hasStoredCredentials: credentials.some((c) => c.provider === spec.provider),
      };
    });
  }

  async saveCredentials(user: AuthenticatedUser, provider: string, dto: SaveCredentialsDto) {
    const spec = PROVIDER_CATALOG.find((p) => p.provider === provider);
    if (!spec) throw new NotFoundException('Proveedor no soportado');
    const missing = spec.requiredFields.filter((field) => !dto.credentials[field]);
    if (missing.length > 0) throw new BadRequestException(`Faltan campos: ${missing.join(', ')}`);
    if (provider === 'smtp' || provider === 's3') {
      throw new BadRequestException(
        `${spec.name} se configura mediante variables de entorno del servidor, no desde la API.`,
      );
    }

    const encrypted = this.crypto.encrypt(JSON.stringify(dto.credentials));
    const [existing] = await this.db
      .select({ id: apiCredentials.id })
      .from(apiCredentials)
      .where(and(eq(apiCredentials.orgId, user.orgId), eq(apiCredentials.provider, provider)))
      .limit(1);
    if (existing) {
      await this.db
        .update(apiCredentials)
        .set({
          ciphertext: encrypted.ciphertext,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          keyVersion: encrypted.keyVersion,
          rotatedAt: new Date(),
        })
        .where(eq(apiCredentials.id, existing.id));
    } else {
      await this.db.insert(apiCredentials).values({
        orgId: user.orgId,
        provider,
        ciphertext: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        keyVersion: encrypted.keyVersion,
      });
    }

    const [integration] = await this.db
      .select()
      .from(integrations)
      .where(and(eq(integrations.orgId, user.orgId), eq(integrations.provider, provider)))
      .limit(1);
    // Estado honesto: credenciales guardadas no equivalen a conexión verificada.
    const status = spec.oauth ? 'not_configured' : 'not_configured';
    const metadata = {
      ...(integration?.metadata ?? {}),
      credentialsSavedAt: new Date().toISOString(),
      connectionVerified: false,
    };
    if (integration) {
      await this.db
        .update(integrations)
        .set({ status, metadata, updatedAt: new Date() })
        .where(eq(integrations.id, integration.id));
    } else {
      await this.db.insert(integrations).values({
        orgId: user.orgId,
        provider,
        status,
        scopes: dto.scopes,
        metadata,
      });
    }

    return {
      saved: true,
      provider,
      status,
      note: 'Credenciales cifradas con AES-256-GCM. La conexión no se marca como activa hasta verificar el proveedor.',
    };
  }

  async disconnect(user: AuthenticatedUser, provider: string) {
    const [integration] = await this.db
      .select()
      .from(integrations)
      .where(and(eq(integrations.orgId, user.orgId), eq(integrations.provider, provider)))
      .limit(1);
    if (!integration) throw new NotFoundException('Integración no encontrada');
    await this.db
      .delete(apiCredentials)
      .where(and(eq(apiCredentials.orgId, user.orgId), eq(apiCredentials.provider, provider)));
    await this.db
      .update(integrations)
      .set({ status: 'revoked', connectedAt: null, updatedAt: new Date() })
      .where(eq(integrations.id, integration.id));
    if (['instagram', 'tiktok', 'youtube', 'spotify', 'x', 'facebook'].includes(provider)) {
      await this.db
        .update(socialAccounts)
        .set({ status: 'revoked', tokenCredentialId: null })
        .where(and(eq(socialAccounts.orgId, user.orgId), eq(socialAccounts.platform, provider)));
    }
    return { disconnected: true, provider, tokensDeleted: true };
  }

  async test(user: AuthenticatedUser, provider: string) {
    const spec = PROVIDER_CATALOG.find((p) => p.provider === provider);
    if (!spec) throw new NotFoundException('Proveedor no soportado');
    const [credential] = await this.db
      .select()
      .from(apiCredentials)
      .where(and(eq(apiCredentials.orgId, user.orgId), eq(apiCredentials.provider, provider)))
      .limit(1);
    if (!credential) {
      return {
        provider,
        connected: false,
        status: 'not_configured',
        message: 'No hay credenciales guardadas para este proveedor.',
      };
    }
    return {
      provider,
      connected: false,
      status: 'not_configured',
      message:
        'Credenciales almacenadas y descifrables, pero la prueba de conexión con el proveedor no está implementada en esta versión. No se reporta una conexión ficticia.',
    };
  }
}
