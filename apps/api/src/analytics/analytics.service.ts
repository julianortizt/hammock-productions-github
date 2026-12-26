import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { and, desc, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  analyticsEvents,
  analyticsMetrics,
  artists,
  bookings,
  campaigns,
  contracts,
  socialPublications,
  talentApplications,
  talentCalls,
  transactions,
  type Database,
} from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type { CreateAnalyticsMetricDto } from './analytics.dto';

/** Hash diario y anónimo del visitante: IP + User-Agent + fecha + salt. */
export function computeVisitorHash(
  ip: string | undefined,
  userAgent: string | undefined,
  date: string,
  salt: string,
): string {
  return createHash('sha256')
    .update(`${ip ?? ''}|${userAgent ?? ''}|${date}|${salt}`)
    .digest('hex');
}

export function isIgnoredAnalyticsPath(path: string): boolean {
  const pathname = path.split('?')[0]!.toLowerCase();
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

export interface RecordWebEventInput {
  orgId: string;
  artistId?: string | null;
  path: string;
  referrer?: string | null;
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
  ) {}

  async overview(user: AuthenticatedUser, artistId?: string) {
    if (artistId) await this.access.assertArtist(user, artistId);
    const scoped = this.access.artistFilter(user);
    const artistCond =
      artistId ? eq(artists.id, artistId) : scoped ? inArray(artists.id, scoped) : undefined;

    const artistRows = await this.db
      .select({ id: artists.id, stageName: artists.stageName, status: artists.status })
      .from(artists)
      .where(artistCond ? and(eq(artists.orgId, user.orgId), artistCond) : eq(artists.orgId, user.orgId));

    const applicationConditions = [eq(talentApplications.orgId, user.orgId)];
    const bookingConditions = [eq(bookings.orgId, user.orgId)];
    const contractConditions = [eq(contracts.orgId, user.orgId)];
    const txConditions = [eq(transactions.orgId, user.orgId)];
    const publicationConditions = [eq(socialPublications.orgId, user.orgId)];
    if (artistId) {
      bookingConditions.push(eq(bookings.artistId, artistId));
      contractConditions.push(eq(contracts.artistId, artistId));
      txConditions.push(eq(transactions.artistId, artistId));
      publicationConditions.push(eq(socialPublications.artistId, artistId));
    } else if (scoped && scoped.length > 0) {
      bookingConditions.push(inArray(bookings.artistId, scoped));
      contractConditions.push(inArray(contracts.artistId, scoped));
      txConditions.push(inArray(transactions.artistId, scoped));
      publicationConditions.push(inArray(socialPublications.artistId, scoped));
    }

    const applicationByStatus = await this.db
      .select({ status: talentApplications.status, count: sql<number>`count(*)::int` })
      .from(talentApplications)
      .where(and(...applicationConditions))
      .groupBy(talentApplications.status);

    const bookingsByStatus = await this.db
      .select({ status: bookings.status, count: sql<number>`count(*)::int` })
      .from(bookings)
      .where(and(...bookingConditions))
      .groupBy(bookings.status);

    const contractsByStatus = await this.db
      .select({ status: contracts.status, count: sql<number>`count(*)::int` })
      .from(contracts)
      .where(and(...contractConditions))
      .groupBy(contracts.status);

    const publicationsByStatus = await this.db
      .select({ status: socialPublications.status, count: sql<number>`count(*)::int` })
      .from(socialPublications)
      .where(and(...publicationConditions))
      .groupBy(socialPublications.status);

    const revenueByMonth = await this.db
      .select({
        month: sql<string>`substring(${transactions.occurredAt} from 1 for 7)`,
        type: transactions.type,
        currency: transactions.currency,
        total: sql<string>`sum(${transactions.amount})`,
      })
      .from(transactions)
      .where(and(...txConditions))
      .groupBy(sql`substring(${transactions.occurredAt} from 1 for 7)`, transactions.type, transactions.currency)
      .orderBy(sql`substring(${transactions.occurredAt} from 1 for 7)`);

    const calls = await this.db
      .select({
        id: talentCalls.id,
        title: talentCalls.title,
        status: talentCalls.status,
        closesAt: talentCalls.closesAt,
        applications: sql<number>`(select count(*)::int from talent_applications where talent_applications.call_id = ${talentCalls.id})`,
      })
      .from(talentCalls)
      .where(eq(talentCalls.orgId, user.orgId))
      .orderBy(desc(talentCalls.createdAt));

    const campaignsByStatus = await this.db
      .select({ status: campaigns.status, count: sql<number>`count(*)::int` })
      .from(campaigns)
      .where(eq(campaigns.orgId, user.orgId))
      .groupBy(campaigns.status);

    const metrics = await this.moduleMetrics(user, artistId);
    const web = await this.webOverview(user, artistId);

    return {
      generatedAt: new Date().toISOString(),
      dataSources: [
        'talent_applications',
        'bookings',
        'contracts',
        'social_publications',
        'transactions',
        'analytics_metrics',
        'analytics_events',
      ],
      artists: {
        total: artistRows.length,
        active: artistRows.filter((a) => a.status === 'active').length,
        byStatus: artistRows.reduce<Record<string, number>>((acc, a) => {
          acc[a.status] = (acc[a.status] ?? 0) + 1;
          return acc;
        }, {}),
      },
      talent: {
        byStatus: applicationByStatus,
        calls,
        total: applicationByStatus.reduce((sum, r) => sum + r.count, 0),
      },
      bookings: {
        byStatus: bookingsByStatus,
        total: bookingsByStatus.reduce((sum, r) => sum + r.count, 0),
      },
      contracts: {
        byStatus: contractsByStatus,
        total: contractsByStatus.reduce((sum, r) => sum + r.count, 0),
      },
      marketing: {
        publicationsByStatus,
        campaignsByStatus,
      },
      finance: revenueByMonth,
      web,
      externalMetrics: metrics,
      note: 'Todas las cifras provienen de registros reales de la plataforma. No se estiman valores ausentes ni se consultan APIs externas.',
    };
  }

  private async moduleMetrics(user: AuthenticatedUser, artistId?: string) {
    const conditions = [eq(analyticsMetrics.orgId, user.orgId)];
    if (artistId) {
      conditions.push(eq(analyticsMetrics.artistId, artistId));
    } else {
      const scoped = this.access.artistFilter(user);
      if (scoped) {
        conditions.push(
          scoped.length > 0
            ? or(isNull(analyticsMetrics.artistId), inArray(analyticsMetrics.artistId, scoped))!
            : isNull(analyticsMetrics.artistId),
        );
      }
    }
    return this.db
      .select({
        platform: analyticsMetrics.platform,
        metricKey: analyticsMetrics.metricKey,
        value: analyticsMetrics.value,
        kind: analyticsMetrics.kind,
        source: analyticsMetrics.source,
        periodStart: analyticsMetrics.periodStart,
        periodEnd: analyticsMetrics.periodEnd,
        artistId: analyticsMetrics.artistId,
      })
      .from(analyticsMetrics)
      .where(and(...conditions))
      .orderBy(desc(analyticsMetrics.capturedAt))
      .limit(200);
  }

  async listMetrics(user: AuthenticatedUser, artistId?: string) {
    return this.moduleMetrics(user, artistId);
  }

  async createMetric(user: AuthenticatedUser, dto: CreateAnalyticsMetricDto) {
    if (dto.artistId) await this.access.assertArtist(user, dto.artistId);
    if (dto.periodEnd < dto.periodStart) throw new BadRequestException('El periodo es inválido');
    const [created] = await this.db
      .insert(analyticsMetrics)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        platform: dto.platform,
        metricKey: dto.metricKey,
        value: dto.value.toFixed(2),
        kind: dto.kind ?? 'organic',
        source: dto.source,
        periodStart: new Date(dto.periodStart),
        periodEnd: new Date(dto.periodEnd),
        createdBy: user.userId,
      })
      .returning();
    return {
      ...created,
      note: 'Métrica registrada con fuente declarada. La plataforma no verifica el dato con el proveedor externo.',
    };
  }

  /** Registra una visita web anónima (primer party, sin PII). */
  async recordWebEvent(input: RecordWebEventInput) {
    const path = input.path.trim().slice(0, 500);
    if (isIgnoredAnalyticsPath(path)) {
      return { tracked: false as const, reason: 'ignored_path' as const };
    }
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const salt = process.env.APP_ENCRYPTION_KEY || 'hammock-analytics-salt';
    const visitorHash = computeVisitorHash(input.ip, input.userAgent, date, salt);
    await this.db.insert(analyticsEvents).values({
      orgId: input.orgId,
      artistId: input.artistId ?? null,
      path,
      referrer: input.referrer ? input.referrer.trim().slice(0, 500) || null : null,
      visitorHash,
      createdAt: now,
    });
    return { tracked: true as const };
  }

  private webEventConditions(user: AuthenticatedUser, artistId?: string) {
    const conditions = [eq(analyticsEvents.orgId, user.orgId)];
    if (artistId) {
      conditions.push(eq(analyticsEvents.artistId, artistId));
    } else {
      const scoped = this.access.artistFilter(user);
      if (scoped) {
        conditions.push(
          scoped.length > 0
            ? or(isNull(analyticsEvents.artistId), inArray(analyticsEvents.artistId, scoped))!
            : isNull(analyticsEvents.artistId),
        );
      }
    }
    return conditions;
  }

  /** Métricas reales de visitas web de los últimos 30 días desde analytics_events. */
  private async webOverview(user: AuthenticatedUser, artistId?: string) {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const conditions = [...this.webEventConditions(user, artistId), gte(analyticsEvents.createdAt, since)];
    const where = and(...conditions);
    const dayExpr = sql<string>`to_char(${analyticsEvents.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;

    const [totals] = await this.db
      .select({
        totalVisits: sql<number>`count(*)::int`,
        uniqueVisitors: sql<number>`count(distinct ${analyticsEvents.visitorHash})::int`,
      })
      .from(analyticsEvents)
      .where(where);

    const daily = await this.db
      .select({
        date: dayExpr,
        views: sql<number>`count(*)::int`,
        uniqueVisitors: sql<number>`count(distinct ${analyticsEvents.visitorHash})::int`,
      })
      .from(analyticsEvents)
      .where(where)
      .groupBy(dayExpr)
      .orderBy(dayExpr);

    const topPaths = await this.db
      .select({
        path: analyticsEvents.path,
        views: sql<number>`count(*)::int`,
      })
      .from(analyticsEvents)
      .where(where)
      .groupBy(analyticsEvents.path)
      .orderBy(desc(sql`count(*)`))
      .limit(10);

    return {
      periodDays: 30,
      totalVisits: totals?.totalVisits ?? 0,
      uniqueVisitors: totals?.uniqueVisitors ?? 0,
      daily,
      topPaths,
    };
  }

  /** Estado real del tracking web de primer party implementado en la plataforma. */
  async webAnalyticsStatus() {
    return {
      implemented: true,
      firstParty: true,
      storageTable: 'analytics_events',
      ingestEndpoint: 'POST /v1/public/track',
      pii: false,
      visitorIdentifier:
        'Hash SHA-256 diario de IP + User-Agent + fecha + salt (APP_ENCRYPTION_KEY). No se almacena IP ni User-Agent en claro.',
      note:
        'Las visitas provienen de eventos reales enviados por el sitio web. Las rutas /admin se ignoran y no se estiman datos ausentes.',
    };
  }
}
