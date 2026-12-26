import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { artists, bookings, events, userRoles, roles, users, type Database } from '@hammock/db';
import { DB } from '../database/database.service';

@Injectable()
export class PortalService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async me(user: { userId: string; orgId: string }) {
    const [row] = await this.db
      .select({ id: users.id, fullName: users.fullName, email: users.email, status: users.status, mfaEnabled: users.mfaEnabled })
      .from(users)
      .where(and(eq(users.id, user.userId), eq(users.orgId, user.orgId)))
      .limit(1);
    const assignments = await this.db
      .select({ roleKey: roles.key, roleName: roles.name, artistId: userRoles.artistId })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.userId));

    const artistIds = assignments.map((a) => a.artistId).filter((v): v is string => Boolean(v));
    const artistRows = artistIds.length
      ? await this.db.select().from(artists).where(and(eq(artists.orgId, user.orgId), inArray(artists.id, artistIds)))
      : [];
    const bookingRows = artistIds.length
      ? await this.db.select().from(bookings).where(and(eq(bookings.orgId, user.orgId), inArray(bookings.artistId, artistIds))).orderBy(desc(bookings.eventDate)).limit(20)
      : [];
    const eventRows = artistIds.length
      ? await this.db.select().from(events).where(and(eq(events.orgId, user.orgId), inArray(events.artistId, artistIds))).orderBy(desc(events.startsAt)).limit(20)
      : [];

    return { user: row, assignments, artists: artistRows, bookings: bookingRows, events: eventRows };
  }
}
