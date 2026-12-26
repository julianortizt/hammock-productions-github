import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  albums,
  artists,
  licenses,
  musicalWorks,
  recordings,
  rightsAssignments,
  rightsHolders,
  type Database,
} from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  CreateLicenseDto,
  CreateRecordingDto,
  CreateReleaseDto,
  CreateRightsAssignmentDto,
  CreateRightsHolderDto,
  CreateWorkDto,
} from './music.dto';

@Injectable()
export class MusicService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
  ) {}

  async listReleases(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(albums.orgId, user.orgId)];
    if (artistId) conditions.push(eq(albums.artistId, artistId));
    else if (scoped) conditions.push(inArray(albums.artistId, scoped));
    return this.db
      .select({
        id: albums.id,
        title: albums.title,
        type: albums.type,
        artistId: albums.artistId,
        artistName: artists.stageName,
        releaseDate: albums.releaseDate,
        distributor: albums.distributor,
        status: albums.status,
        coverUrl: albums.coverUrl,
        trackCount: sql<number>`(select count(*)::int from album_tracks where album_tracks.album_id = ${albums.id})`,
      })
      .from(albums)
      .innerJoin(artists, eq(albums.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(desc(albums.createdAt));
  }

  async createRelease(user: AuthenticatedUser, dto: CreateReleaseDto) {
    await this.access.assertArtist(user, dto.artistId);
    const [created] = await this.db
      .insert(albums)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        title: dto.title,
        type: dto.type ?? 'single',
        upc: dto.upc,
        coverUrl: dto.coverUrl,
        releaseDate: dto.releaseDate,
        distributor: dto.distributor,
      })
      .returning();
    return created;
  }

  async listRecordings(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(recordings.orgId, user.orgId)];
    if (artistId) conditions.push(eq(recordings.artistId, artistId));
    else if (scoped) conditions.push(inArray(recordings.artistId, scoped));
    return this.db
      .select({
        id: recordings.id,
        title: recordings.title,
        isrc: recordings.isrc,
        artistId: recordings.artistId,
        artistName: artists.stageName,
        durationSeconds: recordings.durationSeconds,
        releaseDate: recordings.releaseDate,
        status: recordings.status,
      })
      .from(recordings)
      .innerJoin(artists, eq(recordings.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(desc(recordings.createdAt));
  }

  async createRecording(user: AuthenticatedUser, dto: CreateRecordingDto) {
    await this.access.assertArtist(user, dto.artistId);
    if (dto.isrc) {
      const [existing] = await this.db
        .select({ id: recordings.id })
        .from(recordings)
        .where(and(eq(recordings.orgId, user.orgId), eq(recordings.isrc, dto.isrc)))
        .limit(1);
      if (existing) throw new BadRequestException('El ISRC ya está registrado');
    }
    const [created] = await this.db
      .insert(recordings)
      .values({
        orgId: user.orgId,
        workId: dto.workId,
        artistId: dto.artistId,
        title: dto.title,
        isrc: dto.isrc,
        version: dto.version,
        durationSeconds: dto.durationSeconds,
        masterUrl: dto.masterUrl,
        isExplicit: dto.isExplicit ?? false,
        releaseDate: dto.releaseDate,
      })
      .returning();
    return created;
  }

  async listWorks(user: AuthenticatedUser) {
    return this.db
      .select()
      .from(musicalWorks)
      .where(eq(musicalWorks.orgId, user.orgId))
      .orderBy(desc(musicalWorks.createdAt));
  }

  async createWork(user: AuthenticatedUser, dto: CreateWorkDto) {
    const [created] = await this.db
      .insert(musicalWorks)
      .values({
        orgId: user.orgId,
        title: dto.title,
        iswc: dto.iswc,
        genreId: dto.genreId,
        language: dto.language ?? 'es',
        lyrics: dto.lyrics,
      })
      .returning();
    return created;
  }

  async listHolders(user: AuthenticatedUser) {
    return this.db.select().from(rightsHolders).where(eq(rightsHolders.orgId, user.orgId)).orderBy(rightsHolders.name);
  }

  async createHolder(user: AuthenticatedUser, dto: CreateRightsHolderDto) {
    const [created] = await this.db
      .insert(rightsHolders)
      .values({
        orgId: user.orgId,
        name: dto.name,
        type: dto.type ?? 'person',
        taxId: dto.taxId,
        email: dto.email,
        country: dto.country?.toUpperCase(),
      })
      .returning();
    return created;
  }

  async listAssignments(user: AuthenticatedUser) {
    return this.db
      .select({
        id: rightsAssignments.id,
        workId: rightsAssignments.workId,
        recordingId: rightsAssignments.recordingId,
        rightType: rightsAssignments.rightType,
        territory: rightsAssignments.territory,
        sharePercent: rightsAssignments.sharePercent,
        startDate: rightsAssignments.startDate,
        endDate: rightsAssignments.endDate,
        status: rightsAssignments.status,
        holderName: rightsHolders.name,
        holderId: rightsAssignments.holderId,
      })
      .from(rightsAssignments)
      .innerJoin(rightsHolders, eq(rightsAssignments.holderId, rightsHolders.id))
      .where(eq(rightsAssignments.orgId, user.orgId))
      .orderBy(desc(rightsAssignments.createdAt));
  }

  async createAssignment(user: AuthenticatedUser, dto: CreateRightsAssignmentDto) {
    if (!dto.workId && !dto.recordingId) {
      throw new BadRequestException('La asignación debe referir una obra o un fonograma');
    }
    if (dto.sharePercent <= 0 || dto.sharePercent > 100) {
      throw new BadRequestException('El porcentaje debe estar entre 0 y 100');
    }
    const [holder] = await this.db
      .select()
      .from(rightsHolders)
      .where(and(eq(rightsHolders.id, dto.holderId), eq(rightsHolders.orgId, user.orgId)))
      .limit(1);
    if (!holder) throw new NotFoundException('Titular no encontrado');
    const [created] = await this.db
      .insert(rightsAssignments)
      .values({
        orgId: user.orgId,
        workId: dto.workId,
        recordingId: dto.recordingId,
        holderId: dto.holderId,
        rightType: dto.rightType,
        territory: dto.territory ?? 'worldwide',
        sharePercent: dto.sharePercent.toFixed(2),
        startDate: dto.startDate,
        endDate: dto.endDate,
      })
      .returning();
    return created;
  }

  async listLicenses(user: AuthenticatedUser) {
    return this.db.select().from(licenses).where(eq(licenses.orgId, user.orgId)).orderBy(desc(licenses.createdAt));
  }

  async createLicense(user: AuthenticatedUser, dto: CreateLicenseDto) {
    if (!dto.workId && !dto.recordingId) {
      throw new BadRequestException('La licencia debe referir una obra o un fonograma');
    }
    const [created] = await this.db
      .insert(licenses)
      .values({
        orgId: user.orgId,
        workId: dto.workId,
        recordingId: dto.recordingId,
        licenseeName: dto.licenseeName,
        territory: dto.territory,
        usageType: dto.usageType,
        startDate: dto.startDate,
        endDate: dto.endDate,
        feeAmount: dto.feeAmount?.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? 'USD',
      })
      .returning();
    return created;
  }
}
