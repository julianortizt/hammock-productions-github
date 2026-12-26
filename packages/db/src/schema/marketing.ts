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
import {
  campaignStatusEnum,
  integrationStatusEnum,
  metricKindEnum,
  opportunityStatusEnum,
  publicationStatusEnum,
} from './enums';
import { organizations, users } from './core';
import { artists, genres } from './artists';

export const socialAccounts = pgTable(
  'social_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    platform: varchar('platform', { length: 40 }).notNull(),
    handle: varchar('handle', { length: 120 }).notNull(),
    profileUrl: text('profile_url'),
    status: integrationStatusEnum('status').notNull().default('not_configured'),
    scopes: jsonb('scopes').$type<string[]>(),
    tokenCredentialId: uuid('token_credential_id'),
    followers: integer('followers'),
    connectedAt: timestamp('connected_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('social_accounts_uq').on(t.orgId, t.artistId, t.platform, t.handle),
    index('social_accounts_artist_idx').on(t.artistId),
  ],
);

export const socialPublications = pgTable(
  'social_publications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    campaignId: uuid('campaign_id'),
    title: varchar('title', { length: 180 }).notNull(),
    baseText: text('base_text').notNull(),
    mediaFileIds: jsonb('media_file_ids').$type<string[]>(),
    linkUrl: text('link_url'),
    hashtags: jsonb('hashtags').$type<string[]>(),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }),
    status: publicationStatusEnum('status').notNull().default('idea'),
    requiresManual: boolean('requires_manual').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('social_publications_org_sched_idx').on(t.orgId, t.scheduledFor)],
);

export const socialPublicationTargets = pgTable(
  'social_publication_targets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    publicationId: uuid('publication_id')
      .notNull()
      .references(() => socialPublications.id, { onDelete: 'cascade' }),
    socialAccountId: uuid('social_account_id').references(() => socialAccounts.id, { onDelete: 'set null' }),
    platform: varchar('platform', { length: 40 }).notNull(),
    adaptedText: text('adapted_text'),
    status: publicationStatusEnum('status').notNull().default('scheduled'),
    externalId: varchar('external_id', { length: 180 }),
    lastError: text('last_error'),
    attempts: integer('attempts').notNull().default(0),
    publishedAt: timestamp('published_at', { withTimezone: true }),
  },
  (t) => [index('social_targets_pub_idx').on(t.publicationId)],
);

export const socialMetrics = pgTable(
  'social_metrics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    platform: varchar('platform', { length: 40 }).notNull(),
    accountId: uuid('account_id').references(() => socialAccounts.id, { onDelete: 'set null' }),
    metricKey: varchar('metric_key', { length: 60 }).notNull(),
    value: numeric('value', { precision: 18, scale: 2 }).notNull(),
    kind: metricKindEnum('kind').notNull().default('organic'),
    source: varchar('source', { length: 60 }).notNull(),
    periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
    periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('social_metrics_org_artist_idx').on(t.orgId, t.artistId, t.capturedAt),
    index('social_metrics_metric_idx').on(t.metricKey),
  ],
);

export const campaigns = pgTable(
  'campaigns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 180 }).notNull(),
    objective: varchar('objective', { length: 60 }).notNull(),
    status: campaignStatusEnum('status').notNull().default('draft'),
    startDate: varchar('start_date', { length: 10 }),
    endDate: varchar('end_date', { length: 10 }),
    budgetAmount: numeric('budget_amount', { precision: 14, scale: 2 }).notNull().default('0'),
    spentAmount: numeric('spent_amount', { precision: 14, scale: 2 }).notNull().default('0'),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    audience: jsonb('audience').$type<Record<string, unknown>>(),
    territories: jsonb('territories').$type<string[]>(),
    channels: jsonb('channels').$type<string[]>(),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    resultSummary: jsonb('result_summary').$type<Record<string, unknown>>(),
    approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('campaigns_org_status_idx').on(t.orgId, t.status),
    index('campaigns_artist_idx').on(t.artistId),
  ],
);

export const campaignAssets = pgTable(
  'campaign_assets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 40 }).notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    fileId: uuid('file_id'),
    url: text('url'),
    textContent: text('text_content'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('campaign_assets_campaign_idx').on(t.campaignId)],
);

export const influencers = pgTable(
  'influencers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 160 }).notNull(),
    country: varchar('country', { length: 2 }),
    city: varchar('city', { length: 120 }),
    niche: varchar('niche', { length: 80 }),
    genreId: uuid('genre_id').references(() => genres.id, { onDelete: 'set null' }),
    followers: integer('followers'),
    engagementRate: numeric('engagement_rate', { precision: 6, scale: 3 }),
    platforms: jsonb('platforms').$type<Record<string, string>>(),
    contactEmail: varchar('contact_email', { length: 180 }),
    contactPhone: varchar('contact_phone', { length: 40 }),
    rateAmount: numeric('rate_amount', { precision: 14, scale: 2 }),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    notes: text('notes'),
    fraudRisk: varchar('fraud_risk', { length: 20 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('influencers_org_idx').on(t.orgId)],
);

export const collaborations = pgTable(
  'collaborations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    influencerId: uuid('influencer_id').references(() => influencers.id, { onDelete: 'set null' }),
    partnerName: varchar('partner_name', { length: 180 }),
    type: varchar('type', { length: 40 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('proposed'),
    startDate: varchar('start_date', { length: 10 }),
    endDate: varchar('end_date', { length: 10 }),
    costAmount: numeric('cost_amount', { precision: 14, scale: 2 }),
    results: jsonb('results').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('collaborations_artist_idx').on(t.artistId)],
);

export const marketingPlans = pgTable(
  'marketing_plans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 180 }).notNull(),
    strategy: text('strategy').notNull(),
    objectives: jsonb('objectives').$type<Record<string, unknown>>(),
    channels: jsonb('channels').$type<string[]>(),
    budgetAmount: numeric('budget_amount', { precision: 14, scale: 2 }),
    startDate: varchar('start_date', { length: 10 }),
    endDate: varchar('end_date', { length: 10 }),
    status: varchar('status', { length: 30 }).notNull().default('draft'),
    aiGenerated: boolean('ai_generated').notNull().default(false),
    approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('marketing_plans_org_idx').on(t.orgId)],
);

export const marketResearch = pgTable(
  'market_research',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    country: varchar('country', { length: 2 }).notNull(),
    city: varchar('city', { length: 120 }),
    genreId: uuid('genre_id').references(() => genres.id, { onDelete: 'set null' }),
    source: varchar('source', { length: 80 }).notNull(),
    observed: jsonb('observed').$type<Record<string, unknown>>(),
    estimated: jsonb('estimated').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [index('market_research_org_idx').on(t.orgId, t.country)],
);

export const marketOpportunities = pgTable(
  'market_opportunities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    country: varchar('country', { length: 2 }).notNull(),
    city: varchar('city', { length: 120 }),
    genreId: uuid('genre_id').references(() => genres.id, { onDelete: 'set null' }),
    title: varchar('title', { length: 180 }).notNull(),
    demandScore: numeric('demand_score', { precision: 5, scale: 2 }),
    growthScore: numeric('growth_score', { precision: 5, scale: 2 }),
    affinityScore: numeric('affinity_score', { precision: 5, scale: 2 }),
    competitionScore: numeric('competition_score', { precision: 5, scale: 2 }),
    monetizationScore: numeric('monetization_score', { precision: 5, scale: 2 }),
    acquisitionCostScore: numeric('acquisition_cost_score', { precision: 5, scale: 2 }),
    hiringScore: numeric('hiring_score', { precision: 5, scale: 2 }),
    totalScore: numeric('total_score', { precision: 5, scale: 2 }).notNull(),
    weights: jsonb('weights').$type<Record<string, number>>(),
    breakdown: jsonb('breakdown').$type<Record<string, unknown>>(),
    rationale: text('rationale').notNull(),
    dataMode: varchar('data_mode', { length: 30 }).notNull().default('heuristic'),
    status: opportunityStatusEnum('status').notNull().default('new'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('market_opportunities_org_idx').on(t.orgId, t.totalScore),
    index('market_opportunities_artist_idx').on(t.artistId),
  ],
);

export const fanSubscriptions = pgTable(
  'fan_subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    email: varchar('email', { length: 180 }).notNull(),
    name: varchar('name', { length: 160 }),
    country: varchar('country', { length: 2 }),
    city: varchar('city', { length: 120 }),
    consentAt: timestamp('consent_at', { withTimezone: true }).notNull(),
    consentSource: varchar('consent_source', { length: 80 }).notNull(),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    unsubscribedAt: timestamp('unsubscribed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('fan_subscriptions_uq').on(t.artistId, t.email)],
);

export const newsletters = pgTable(
  'newsletters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'cascade' }),
    subject: varchar('subject', { length: 200 }).notNull(),
    body: text('body').notNull(),
    status: varchar('status', { length: 30 }).notNull().default('draft'),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    recipientCount: integer('recipient_count'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('newsletters_org_idx').on(t.orgId)],
);
