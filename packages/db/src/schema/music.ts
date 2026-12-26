import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { organizations } from './core';
import { artists, genres } from './artists';

export const rightsHolders = pgTable(
  'rights_holders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 180 }).notNull(),
    type: varchar('type', { length: 20 }).notNull().default('person'),
    taxId: varchar('tax_id', { length: 60 }),
    email: varchar('email', { length: 180 }),
    country: varchar('country', { length: 2 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('rights_holders_org_idx').on(t.orgId)],
);

export const musicalWorks = pgTable(
  'musical_works',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    iswc: varchar('iswc', { length: 30 }),
    genreId: uuid('genre_id').references(() => genres.id, { onDelete: 'set null' }),
    language: varchar('language', { length: 10 }).notNull().default('es'),
    lyrics: text('lyrics'),
    status: varchar('status', { length: 30 }).notNull().default('draft'),
    registrationRef: varchar('registration_ref', { length: 80 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('musical_works_org_idx').on(t.orgId), index('musical_works_title_idx').on(t.title)],
);

export const recordings = pgTable(
  'recordings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    workId: uuid('work_id').references(() => musicalWorks.id, { onDelete: 'set null' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    isrc: varchar('isrc', { length: 20 }),
    version: varchar('version', { length: 80 }),
    durationSeconds: integer('duration_seconds'),
    masterUrl: text('master_url'),
    isExplicit: boolean('is_explicit').notNull().default(false),
    releaseDate: varchar('release_date', { length: 10 }),
    distributor: varchar('distributor', { length: 100 }),
    status: varchar('status', { length: 30 }).notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('recordings_isrc_uq').on(t.orgId, t.isrc),
    index('recordings_artist_idx').on(t.artistId),
  ],
);

export const albums = pgTable(
  'albums',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 200 }).notNull(),
    type: varchar('type', { length: 20 }).notNull().default('single'),
    upc: varchar('upc', { length: 20 }),
    coverUrl: text('cover_url'),
    releaseDate: varchar('release_date', { length: 10 }),
    distributor: varchar('distributor', { length: 100 }),
    status: varchar('status', { length: 30 }).notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('albums_artist_idx').on(t.artistId)],
);

export const albumTracks = pgTable(
  'album_tracks',
  {
    albumId: uuid('album_id')
      .notNull()
      .references(() => albums.id, { onDelete: 'cascade' }),
    recordingId: uuid('recording_id')
      .notNull()
      .references(() => recordings.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(1),
  },
  (t) => [uniqueIndex('album_tracks_uq').on(t.albumId, t.recordingId)],
);

export const musicCredits = pgTable(
  'music_credits',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    entityType: varchar('entity_type', { length: 20 }).notNull(),
    entityId: uuid('entity_id').notNull(),
    holderId: uuid('holder_id').references(() => rightsHolders.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 180 }).notNull(),
    role: varchar('role', { length: 60 }).notNull(),
    sharePercent: numeric('share_percent', { precision: 5, scale: 2 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('music_credits_entity_idx').on(t.entityType, t.entityId)],
);

export const rightsAssignments = pgTable(
  'rights_assignments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    workId: uuid('work_id').references(() => musicalWorks.id, { onDelete: 'set null' }),
    recordingId: uuid('recording_id').references(() => recordings.id, { onDelete: 'set null' }),
    holderId: uuid('holder_id')
      .notNull()
      .references(() => rightsHolders.id, { onDelete: 'restrict' }),
    rightType: varchar('right_type', { length: 60 }).notNull(),
    territory: varchar('territory', { length: 120 }).notNull().default('worldwide'),
    sharePercent: numeric('share_percent', { precision: 5, scale: 2 }).notNull(),
    startDate: varchar('start_date', { length: 10 }),
    endDate: varchar('end_date', { length: 10 }),
    status: varchar('status', { length: 30 }).notNull().default('active'),
    documentFileId: uuid('document_file_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('rights_assignments_org_idx').on(t.orgId)],
);

export const licenses = pgTable(
  'licenses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    workId: uuid('work_id').references(() => musicalWorks.id, { onDelete: 'set null' }),
    recordingId: uuid('recording_id').references(() => recordings.id, { onDelete: 'set null' }),
    licenseeName: varchar('licensee_name', { length: 180 }).notNull(),
    territory: varchar('territory', { length: 120 }).notNull(),
    usageType: varchar('usage_type', { length: 60 }).notNull(),
    startDate: varchar('start_date', { length: 10 }),
    endDate: varchar('end_date', { length: 10 }),
    feeAmount: numeric('fee_amount', { precision: 14, scale: 2 }),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    status: varchar('status', { length: 30 }).notNull().default('draft'),
    documentFileId: uuid('document_file_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('licenses_org_idx').on(t.orgId)],
);

export const royalties = pgTable(
  'royalties',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    recordingId: uuid('recording_id').references(() => recordings.id, { onDelete: 'set null' }),
    source: varchar('source', { length: 60 }).notNull(),
    periodStart: varchar('period_start', { length: 10 }).notNull(),
    periodEnd: varchar('period_end', { length: 10 }).notNull(),
    grossAmount: numeric('gross_amount', { precision: 14, scale: 2 }).notNull(),
    deductions: numeric('deductions', { precision: 14, scale: 2 }).notNull().default('0'),
    netAmount: numeric('net_amount', { precision: 14, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    status: varchar('status', { length: 30 }).notNull().default('recorded'),
    sourceDocumentFileId: uuid('source_document_file_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('royalties_artist_idx').on(t.artistId), index('royalties_period_idx').on(t.orgId, t.periodStart)],
);

export const royaltyLines = pgTable(
  'royalty_lines',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    royaltyId: uuid('royalty_id')
      .notNull()
      .references(() => royalties.id, { onDelete: 'cascade' }),
    holderId: uuid('holder_id').references(() => rightsHolders.id, { onDelete: 'set null' }),
    participant: varchar('participant', { length: 180 }).notNull(),
    role: varchar('role', { length: 60 }).notNull(),
    sharePercent: numeric('share_percent', { precision: 5, scale: 2 }).notNull(),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('pending'),
  },
  (t) => [index('royalty_lines_royalty_idx').on(t.royaltyId)],
);
