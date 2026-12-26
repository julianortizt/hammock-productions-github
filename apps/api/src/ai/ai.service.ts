import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import { artists, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type { AiAssistDto } from './ai.dto';

export interface AiResult {
  task: string;
  provider: string;
  model: string;
  mode: 'provider' | 'heuristic' | 'unavailable';
  content: string;
  warnings?: string[];
  humanApprovalRequired: true;
  disclaimer: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly config: ConfigService,
    private readonly access: AccessService,
  ) {}

  private baseUrl(): string | null {
    const value = this.config.get<string>('AI_SERVICE_URL')?.trim();
    if (!value) return null;
    return /^https?:\/\//i.test(value) ? value : `http://${value}`;
  }

  async status(user: AuthenticatedUser) {
    const baseUrl = this.baseUrl();
    if (!baseUrl) {
      return {
        configured: false,
        status: 'not_configured',
        message:
          'El servicio de IA no está configurado. Defina AI_SERVICE_URL. No se generan respuestas simuladas.',
      };
    }
    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/health`, {
        signal: AbortSignal.timeout(4000),
      });
      const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      return {
        configured: true,
        status: response.ok ? 'reachable' : 'error',
        service: body,
      };
    } catch (error) {
      return {
        configured: true,
        status: 'unreachable',
        message: (error as Error).message,
      };
    }
  }

  async assist(user: AuthenticatedUser, dto: AiAssistDto): Promise<AiResult> {
    const baseUrl = this.baseUrl();
    if (!baseUrl) {
      throw new ServiceUnavailableException(
        'Servicio de IA no configurado (AI_SERVICE_URL). No se genera contenido simulado.',
      );
    }
    let artistContext: Record<string, unknown> | undefined;
    if (dto.artistId) {
      await this.access.assertArtist(user, dto.artistId);
      const [artist] = await this.db.select().from(artists).where(eq(artists.id, dto.artistId)).limit(1);
      if (artist) {
        artistContext = {
          stageName: artist.stageName,
          city: artist.city,
          country: artist.country,
          shortBio: artist.shortBio,
          genres: artist.genreId,
          social: {
            spotify: artist.spotifyUrl,
            instagram: artist.instagramUrl,
            tiktok: artist.tiktokUrl,
            youtube: artist.youtubeUrl,
          },
        };
      }
    }

    try {
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/v1/assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: dto.task,
          input: dto.input,
          context: { ...dto.context, artist: artistContext, organizationId: user.orgId },
          locale: dto.locale ?? 'es',
          requestedBy: user.userId,
        }),
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        this.logger.error(`Servicio IA respondió ${response.status}: ${text.slice(0, 300)}`);
        throw new BadGatewayException(`El servicio de IA respondió con estado ${response.status}`);
      }
      const body = (await response.json()) as Omit<AiResult, 'humanApprovalRequired' | 'disclaimer'>;
      return {
        ...body,
        humanApprovalRequired: true,
        disclaimer:
          'Contenido generado por IA. Requiere revisión y aprobación humana antes de publicarse o usarse contractualmente.',
      };
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      this.logger.error(`No se pudo contactar el servicio IA: ${(error as Error).message}`);
      throw new ServiceUnavailableException(
        'No fue posible contactar el servicio de IA. No se devuelve contenido simulado.',
      );
    }
  }
}
