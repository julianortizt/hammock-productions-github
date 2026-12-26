import { index, numeric, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { metricKindEnum } from './enums';
import { organizations, users } from './core';
import { artists } from './artists';

export const analyticsMetrics = pgTable(
  'analytics_metrics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'cascade' }),
    platform: varchar('platform', { length: 40 }).notNull(),
    metricKey: varchar('metric_key', { length: 60 }).notNull(),
    value: numeric('value', { precision: 18, scale: 2 }).notNull(),
    kind: metricKindEnum('kind').notNull().default('organic'),
    source: varchar('source', { length: 80 }).notNull(),
    periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
    periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [
    index('analytics_org_period_idx').on(t.orgId, t.periodStart),
    index('analytics_artist_metric_idx').on(t.artistId, t.metricKey),
    index('analytics_source_idx').on(t.platform, t.source),
  ],
);

/**
 * Eventos de navegación web de primer party (sin PII).
 * `visitor_hash` es un hash diario de IP + User-Agent + fecha + salt.
 */
export const analyticsEvents = pgTable(
  'analytics_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    path: varchar('path', { length: 500 }).notNull(),
    referrer: varchar('referrer', { length: 500 }),
    visitorHash: varchar('visitor_hash', { length: 64 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('analytics_events_org_created_idx').on(t.orgId, t.createdAt),
    index('analytics_events_artist_idx').on(t.artistId),
  ],
);
