import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import {
  artistBrands,
  artistProfiles,
  artistTeam,
  artists,
  genres,
  subgenres,
  users,
  websites,
  type Database,
} from '@hammock/db';
import { slugify } from '@hammock/security';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type { AddTeamMemberDto, CreateArtistDto, UpdateArtistDto } from './artists.dto';

@Injectable()
export class ArtistsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
  ) {}

  async list(user: AuthenticatedUser, filters: { status?: string; genreId?: string; search?: string }) {
    const scoped = this.access.artistFilter(user);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(artists.orgId, user.orgId)];
    if (scoped) conditions.push(inArray(artists.id, scoped));
    if (filters.status) conditions.push(eq(artists.status, filters.status as typeof artists.status.enumValues[number]));
    if (filters.genreId) conditions.push(eq(artists.genreId, filters.genreId));
    if (filters.search) {
      conditions.push(or(ilike(artists.stageName, `%${filters.search}%`), ilike(artists.legalName, `%${filters.search}%`))!);
    }
    const rows = await this.db
      .select({
        id: artists.id,
        stageName: artists.stageName,
        slug: artists.slug,
        status: artists.status,
        genreId: artists.genreId,
        genreName: genres.name,
        city: artists.city,
        country: artists.country,
        imageUrl: artists.imageUrl,
        accentColor: artists.accentColor,
        createdAt: artists.createdAt,
        websiteStatus: websites.status,
      })
      .from(artists)
      .leftJoin(genres, eq(artists.genreId, genres.id))
      .leftJoin(websites, eq(websites.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(sql`${artists.createdAt} desc`);
    return rows;
  }

  async get(user: AuthenticatedUser, artistId: string) {
    await this.access.assertArtist(user, artistId);
    const [artist] = await this.db
      .select()
      .from(artists)
      .where(and(eq(artists.id, artistId), eq(artists.orgId, user.orgId)))
      .limit(1);
    if (!artist) throw new NotFoundException('Artista no encontrado');

    const [profile] = await this.db.select().from(artistProfiles).where(eq(artistProfiles.artistId, artistId)).limit(1);
    const [brand] = await this.db.select().from(artistBrands).where(eq(artistBrands.artistId, artistId)).limit(1);
    const [website] = await this.db.select().from(websites).where(eq(websites.artistId, artistId)).limit(1);
    const team = await this.db
      .select({
        id: artistTeam.id,
        userId: artistTeam.userId,
        roleLabel: artistTeam.roleLabel,
        fullName: users.fullName,
        email: users.email,
      })
      .from(artistTeam)
      .innerJoin(users, eq(artistTeam.userId, users.id))
      .where(eq(artistTeam.artistId, artistId));

    const [genre] = artist.genreId
      ? await this.db.select().from(genres).where(eq(genres.id, artist.genreId)).limit(1)
      : [];

    return { ...artist, genre, profile, brand, website, team };
  }

  async create(user: AuthenticatedUser, dto: CreateArtistDto) {
    const base = slugify(dto.stageName);
    if (!base) throw new BadRequestException('El nombre artístico no permite generar un slug válido');
    let slug = base;
    let counter = 2;
    while (
      (
        await this.db
          .select({ id: artists.id })
          .from(artists)
          .where(and(eq(artists.orgId, user.orgId), eq(artists.slug, slug)))
          .limit(1)
      ).length > 0
    ) {
      slug = `${base}-${counter}`;
      counter += 1;
    }
    if (dto.genreId) await this.assertGenre(user.orgId, dto.genreId);

    const [artist] = await this.db
      .insert(artists)
      .values({
        orgId: user.orgId,
        slug,
        stageName: dto.stageName,
        legalName: dto.legalName,
        status: dto.status ?? 'prospect',
        genreId: dto.genreId,
        subgenreId: dto.subgenreId,
        country: dto.country?.toUpperCase(),
        city: dto.city,
        shortBio: dto.shortBio,
        bio: dto.bio,
        email: dto.email?.toLowerCase(),
        phone: dto.phone,
        birthDate: dto.birthDate,
        debutYear: dto.debutYear,
        imageUrl: dto.imageUrl,
        heroImageUrl: dto.heroImageUrl,
        accentColor: dto.accentColor ?? '#C8552B',
        spotifyUrl: dto.spotifyUrl,
        appleMusicUrl: dto.appleMusicUrl,
        youtubeUrl: dto.youtubeUrl,
        instagramUrl: dto.instagramUrl,
        tiktokUrl: dto.tiktokUrl,
        facebookUrl: dto.facebookUrl,
      })
      .returning();
    await this.db.insert(artistProfiles).values({ orgId: user.orgId, artistId: artist!.id });
    await this.db.insert(artistBrands).values({ orgId: user.orgId, artistId: artist!.id });
    return artist;
  }

  async update(user: AuthenticatedUser, artistId: string, dto: UpdateArtistDto) {
    await this.access.assertArtist(user, artistId);
    if (dto.genreId) await this.assertGenre(user.orgId, dto.genreId);
    if (dto.stageName) {
      const [existing] = await this.db
        .select({ id: artists.id })
        .from(artists)
        .where(and(eq(artists.orgId, user.orgId), eq(artists.slug, slugify(dto.stageName))))
        .limit(1);
      if (existing && existing.id !== artistId) {
        throw new ConflictException('Ya existe un artista con un nombre similar');
      }
    }
    const patch: Partial<typeof artists.$inferInsert> = { updatedAt: new Date() };
    for (const key of [
      'stageName',
      'legalName',
      'status',
      'genreId',
      'subgenreId',
      'city',
      'shortBio',
      'bio',
      'phone',
      'birthDate',
      'debutYear',
      'imageUrl',
      'heroImageUrl',
      'accentColor',
      'spotifyUrl',
      'appleMusicUrl',
      'youtubeUrl',
      'instagramUrl',
      'tiktokUrl',
      'facebookUrl',
    ] as const) {
      const value = dto[key];
      if (value !== undefined) (patch as Record<string, unknown>)[key] = value;
    }
    if (dto.country) patch.country = dto.country.toUpperCase();
    if (dto.email) patch.email = dto.email.toLowerCase();
    if (dto.stageName) patch.slug = slugify(dto.stageName);
    if (dto.status === 'archived') patch.archivedAt = new Date();
    if (dto.status && dto.status !== 'archived') patch.archivedAt = null;
    if (Object.keys(patch).length === 1) return { updated: false };

    const [updated] = await this.db
      .update(artists)
      .set(patch)
      .where(and(eq(artists.id, artistId), eq(artists.orgId, user.orgId)))
      .returning();
    return updated;
  }

  async addTeamMember(user: AuthenticatedUser, artistId: string, dto: AddTeamMemberDto) {
    await this.access.assertArtist(user, artistId);
    const [member] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, dto.userId), eq(users.orgId, user.orgId)))
      .limit(1);
    if (!member) throw new BadRequestException('Usuario inválido');
    const [created] = await this.db
      .insert(artistTeam)
      .values({ orgId: user.orgId, artistId, userId: dto.userId, roleLabel: dto.roleLabel })
      .onConflictDoNothing()
      .returning();
    if (!created) throw new ConflictException('El usuario ya está asignado al equipo del artista');
    return created;
  }

  async removeTeamMember(user: AuthenticatedUser, artistId: string, memberId: string) {
    await this.access.assertArtist(user, artistId);
    await this.db
      .delete(artistTeam)
      .where(and(eq(artistTeam.id, memberId), eq(artistTeam.artistId, artistId), eq(artistTeam.orgId, user.orgId)));
    return { removed: true };
  }

  async listGenres(user: AuthenticatedUser) {
    const rows = await this.db
      .select()
      .from(genres)
      .where(and(eq(genres.isActive, true), or(eq(genres.isSystem, true), eq(genres.orgId, user.orgId))))
      .orderBy(genres.name);
    const subs = await this.db.select().from(subgenres).where(eq(subgenres.isActive, true));
    return rows.map((g) => ({ ...g, subgenres: subs.filter((s) => s.genreId === g.id) }));
  }

  private async assertGenre(orgId: string, genreId: string) {
    const [genre] = await this.db
      .select({ id: genres.id })
      .from(genres)
      .where(and(eq(genres.id, genreId), or(eq(genres.isSystem, true), eq(genres.orgId, orgId))))
      .limit(1);
    if (!genre) throw new BadRequestException('Género inválido');
  }
}
