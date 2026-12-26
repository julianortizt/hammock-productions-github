import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq } from 'drizzle-orm';
import { podcasts, podcastEpisodes, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  CreateEpisodeDto,
  CreatePodcastDto,
  UpdateEpisodeDto,
  UpdatePodcastDto,
} from './podcasts.dto';

@Injectable()
export class PodcastsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
  ) {}

  private async findPodcastInOrg(user: AuthenticatedUser, id: string) {
    const [podcast] = await this.db
      .select()
      .from(podcasts)
      .where(and(eq(podcasts.id, id), eq(podcasts.orgId, user.orgId)))
      .limit(1);
    if (!podcast) throw new NotFoundException('Podcast no encontrado');
    await this.access.assertArtist(user, podcast.artistId);
    return podcast;
  }

  async list(user: AuthenticatedUser, artistId?: string) {
    if (artistId) await this.access.assertArtist(user, artistId);
    const conditions = [eq(podcasts.orgId, user.orgId)];
    if (artistId) conditions.push(eq(podcasts.artistId, artistId));
    return this.db
      .select()
      .from(podcasts)
      .where(and(...conditions))
      .orderBy(desc(podcasts.createdAt));
  }

  async get(user: AuthenticatedUser, id: string) {
    const podcast = await this.findPodcastInOrg(user, id);
    return { ...podcast, episodes: await this.listEpisodes(user, id) };
  }

  async create(user: AuthenticatedUser, dto: CreatePodcastDto) {
    await this.access.assertArtist(user, dto.artistId);
    const [created] = await this.db
      .insert(podcasts)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        title: dto.title,
        description: dto.description ?? null,
        status: 'active',
      })
      .returning();
    return created;
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdatePodcastDto) {
    const podcast = await this.findPodcastInOrg(user, id);
    const values: Record<string, unknown> = {};
    if (dto.title !== undefined) values.title = dto.title;
    if (dto.description !== undefined) values.description = dto.description ?? null;
    if (dto.status !== undefined) values.status = dto.status;
    if (Object.keys(values).length === 0) {
      throw new BadRequestException('Debe enviar al menos un campo para actualizar');
    }
    const [updated] = await this.db
      .update(podcasts)
      .set(values)
      .where(eq(podcasts.id, id))
      .returning();
    return updated;
  }

  async remove(user: AuthenticatedUser, id: string) {
    const podcast = await this.findPodcastInOrg(user, id);
    await this.db.delete(podcasts).where(eq(podcasts.id, id));
    return { removed: true };
  }

  async listEpisodes(user: AuthenticatedUser, podcastId: string) {
    await this.findPodcastInOrg(user, podcastId);
    return this.db
      .select()
      .from(podcastEpisodes)
      .where(eq(podcastEpisodes.podcastId, podcastId))
      .orderBy(asc(podcastEpisodes.publishedAt), asc(podcastEpisodes.createdAt));
  }

  async createEpisode(user: AuthenticatedUser, podcastId: string, dto: CreateEpisodeDto) {
    await this.findPodcastInOrg(user, podcastId);
    const [created] = await this.db
      .insert(podcastEpisodes)
      .values({
        podcastId,
        title: dto.title,
        description: dto.description ?? null,
        audioUrl: dto.audioUrl ?? null,
        publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : null,
      })
      .returning();
    return created;
  }

  async updateEpisode(
    user: AuthenticatedUser,
    podcastId: string,
    episodeId: string,
    dto: UpdateEpisodeDto,
  ) {
    await this.findPodcastInOrg(user, podcastId);
    const [episode] = await this.db
      .select()
      .from(podcastEpisodes)
      .where(and(eq(podcastEpisodes.id, episodeId), eq(podcastEpisodes.podcastId, podcastId)))
      .limit(1);
    if (!episode) throw new NotFoundException('Episodio no encontrado');
    const values: Record<string, unknown> = {};
    if (dto.title !== undefined) values.title = dto.title;
    if (dto.description !== undefined) values.description = dto.description ?? null;
    if (dto.audioUrl !== undefined) values.audioUrl = dto.audioUrl ?? null;
    if (dto.publishedAt !== undefined) values.publishedAt = dto.publishedAt ? new Date(dto.publishedAt) : null;
    if (Object.keys(values).length === 0) {
      throw new BadRequestException('Debe enviar al menos un campo para actualizar');
    }
    const [updated] = await this.db
      .update(podcastEpisodes)
      .set(values)
      .where(eq(podcastEpisodes.id, episodeId))
      .returning();
    return updated;
  }

  async removeEpisode(user: AuthenticatedUser, podcastId: string, episodeId: string) {
    await this.findPodcastInOrg(user, podcastId);
    const [episode] = await this.db
      .select()
      .from(podcastEpisodes)
      .where(and(eq(podcastEpisodes.id, episodeId), eq(podcastEpisodes.podcastId, podcastId)))
      .limit(1);
    if (!episode) throw new NotFoundException('Episodio no encontrado');
    await this.db.delete(podcastEpisodes).where(eq(podcastEpisodes.id, episodeId));
    return { removed: true };
  }
}
