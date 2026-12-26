import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { artists, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import type { AuthenticatedUser } from './auth.types';

/**
 * Aislamiento por organización y artista.
 * Un usuario con alcance de organización (orgWide) puede operar sobre todos los
 * artistas de su organización; un usuario restringido solo sobre artistIds.
 */
@Injectable()
export class AccessService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async assertArtist(user: AuthenticatedUser, artistId: string): Promise<void> {
    if (!artistId) throw new NotFoundException('Artista no encontrado');
    const rows = await this.db
      .select({ id: artists.id })
      .from(artists)
      .where(and(eq(artists.id, artistId), eq(artists.orgId, user.orgId)))
      .limit(1);
    if (rows.length === 0) throw new NotFoundException('Artista no encontrado');
    if (user.isSuperadmin || user.orgWide) return;
    if (!user.artistIds.includes(artistId)) {
      throw new ForbiddenException('No tiene acceso a este artista');
    }
  }

  /** Filtro seguro para listados: null significa "sin restricción". */
  artistFilter(user: AuthenticatedUser): string[] | null {
    if (user.isSuperadmin || user.orgWide) return null;
    return user.artistIds;
  }

  async getArtistOrThrow(user: AuthenticatedUser, artistId: string) {
    await this.assertArtist(user, artistId);
    const [artist] = await this.db
      .select()
      .from(artists)
      .where(and(eq(artists.id, artistId), eq(artists.orgId, user.orgId)))
      .limit(1);
    if (!artist) throw new NotFoundException('Artista no encontrado');
    return artist;
  }
}
