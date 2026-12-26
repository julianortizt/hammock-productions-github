import {
  boolean,
  index,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { artistStatusEnum, websiteStatusEnum } from './enums';
import { organizations, users } from './core';

export const genres = pgTable(
  'genres',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }),
    key: varchar('key', { length: 60 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    description: text('description'),
    isSystem: boolean('is_system').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('genres_org_key_uq').on(t.orgId, t.key)],
);

export const subgenres = pgTable(
  'subgenres',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    genreId: uuid('genre_id')
      .notNull()
      .references(() => genres.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 100 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
  },
  (t) => [uniqueIndex('subgenres_genre_name_uq').on(t.genreId, t.name)],
);

export const artists = pgTable(
  'artists',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    slug: varchar('slug', { length: 100 }).notNull(),
    stageName: varchar('stage_name', { length: 140 }).notNull(),
    legalName: varchar('legal_name', { length: 180 }),
    status: artistStatusEnum('status').notNull().default('prospect'),
    genreId: uuid('genre_id').references(() => genres.id, { onDelete: 'set null' }),
    subgenreId: uuid('subgenre_id').references(() => subgenres.id, { onDelete: 'set null' }),
    country: varchar('country', { length: 2 }),
    city: varchar('city', { length: 120 }),
    shortBio: text('short_bio'),
    bio: text('bio'),
    email: varchar('email', { length: 180 }),
    phone: varchar('phone', { length: 40 }),
    birthDate: varchar('birth_date', { length: 10 }),
    debutYear: varchar('debut_year', { length: 4 }),
    imageUrl: text('image_url'),
    heroImageUrl: text('hero_image_url'),
    accentColor: varchar('accent_color', { length: 20 }).notNull().default('#C8552B'),
    spotifyUrl: text('spotify_url'),
    appleMusicUrl: text('apple_music_url'),
    youtubeUrl: text('youtube_url'),
    instagramUrl: text('instagram_url'),
    tiktokUrl: text('tiktok_url'),
    facebookUrl: text('facebook_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('artists_org_slug_uq').on(t.orgId, t.slug),
    index('artists_org_status_idx').on(t.orgId, t.status),
    index('artists_genre_idx').on(t.genreId),
  ],
);

export const artistProfiles = pgTable(
  'artist_profiles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    artisticIdentity: text('artistic_identity'),
    influences: text('influences'),
    repertoire: text('repertoire'),
    stageExperience: text('stage_experience'),
    targetMarkets: jsonb('target_markets').$type<string[]>(),
    objectives: jsonb('objectives').$type<Record<string, unknown>>(),
    notes: text('notes'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('artist_profiles_artist_uq').on(t.artistId)],
);

export const artistBrands = pgTable(
  'artist_brands',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    logoUrl: text('logo_url'),
    palette: jsonb('palette').$type<Record<string, string>>(),
    fonts: jsonb('fonts').$type<Record<string, string>>(),
    toneOfVoice: text('tone_of_voice'),
    guidelines: text('guidelines'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('artist_brands_artist_uq').on(t.artistId)],
);

export const artistDomains = pgTable(
  'artist_domains',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    hostname: varchar('hostname', { length: 255 }).notNull(),
    type: varchar('type', { length: 20 }).notNull().default('custom'),
    verified: boolean('verified').notNull().default(false),
    verificationToken: varchar('verification_token', { length: 120 }),
    sslStatus: varchar('ssl_status', { length: 30 }).notNull().default('pending'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('artist_domains_hostname_uq').on(t.hostname),
    index('artist_domains_artist_idx').on(t.artistId),
  ],
);

export const artistTeam = pgTable(
  'artist_team',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleLabel: varchar('role_label', { length: 80 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('artist_team_uq').on(t.artistId, t.userId),
    index('artist_team_org_idx').on(t.orgId),
  ],
);

export const artistTemplates = pgTable(
  'artist_templates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }),
    key: varchar('key', { length: 80 }).notNull(),
    name: varchar('name', { length: 140 }).notNull(),
    genreKey: varchar('genre_key', { length: 60 }),
    description: text('description'),
    config: jsonb('config').$type<Record<string, unknown>>().notNull(),
    isSystem: boolean('is_system').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('artist_templates_org_key_uq').on(t.orgId, t.key)],
);

export const websites = pgTable(
  'websites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    templateId: uuid('template_id').references(() => artistTemplates.id, { onDelete: 'set null' }),
    status: websiteStatusEnum('status').notNull().default('draft'),
    theme: jsonb('theme').$type<Record<string, unknown>>().notNull(),
    seo: jsonb('seo').$type<Record<string, unknown>>().notNull(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('websites_artist_uq').on(t.artistId),
    index('websites_org_status_idx').on(t.orgId, t.status),
  ],
);

export const websitePages = pgTable(
  'website_pages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    websiteId: uuid('website_id')
      .notNull()
      .references(() => websites.id, { onDelete: 'cascade' }),
    slug: varchar('slug', { length: 100 }).notNull(),
    title: varchar('title', { length: 180 }).notNull(),
    seoTitle: varchar('seo_title', { length: 180 }),
    seoDescription: text('seo_description'),
    isHome: boolean('is_home').notNull().default(false),
    status: varchar('status', { length: 20 }).notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('website_pages_slug_uq').on(t.websiteId, t.slug)],
);

export const websiteSections = pgTable(
  'website_sections',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    pageId: uuid('page_id')
      .notNull()
      .references(() => websitePages.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 40 }).notNull(),
    position: numeric('position', { precision: 8, scale: 2 }).notNull().default('0'),
    isVisible: boolean('is_visible').notNull().default(true),
    content: jsonb('content').$type<Record<string, unknown>>().notNull(),
    style: jsonb('style').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('website_sections_page_idx').on(t.pageId, t.position)],
);

export const websiteVersions = pgTable(
  'website_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    websiteId: uuid('website_id')
      .notNull()
      .references(() => websites.id, { onDelete: 'cascade' }),
    version: varchar('version', { length: 40 }).notNull(),
    snapshot: jsonb('snapshot').$type<Record<string, unknown>>().notNull(),
    note: text('note'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('website_versions_uq').on(t.websiteId, t.version)],
);
