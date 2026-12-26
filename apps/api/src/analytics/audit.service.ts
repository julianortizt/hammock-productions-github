import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, ilike, sql, type SQL } from 'drizzle-orm';
import { auditLogs, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import type { AuthenticatedUser } from '../common/auth.types';

export interface AuditFilters {
  limit?: number;
  action?: string;
  entityType?: string;
  actorId?: string;
}

@Injectable()
export class AuditService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(user: AuthenticatedUser, filters: AuditFilters) {
    const conditions: SQL[] = [eq(auditLogs.orgId, user.orgId)];
    if (filters.action) conditions.push(ilike(auditLogs.action, `%${filters.action}%`));
    if (filters.entityType) conditions.push(eq(auditLogs.entityType, filters.entityType));
    if (filters.actorId) conditions.push(eq(auditLogs.actorId, filters.actorId));

    const rows = await this.db
      .select()
      .from(auditLogs)
      .where(and(...conditions))
      .orderBy(desc(auditLogs.createdAt))
      .limit(Math.min(Math.max(filters.limit ?? 100, 1), 500));

    return {
      count: rows.length,
      generatedAt: new Date().toISOString(),
      logs: rows.map((row) => ({
        id: row.id,
        actorId: row.actorId,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        metadata: row.metadata,
        ip: row.ip,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async summary(user: AuthenticatedUser) {
    const [row] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        actors: sql<number>`count(distinct ${auditLogs.actorId})::int`,
        lastAt: sql<Date | null>`max(${auditLogs.createdAt})`,
      })
      .from(auditLogs)
      .where(eq(auditLogs.orgId, user.orgId));
    return {
      total: Number(row?.total ?? 0),
      actors: Number(row?.actors ?? 0),
      lastAt: row?.lastAt ? new Date(row.lastAt).toISOString() : null,
    };
  }
}
