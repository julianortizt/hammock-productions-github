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
import { talentStatusEnum } from './enums';
import { organizations, users } from './core';
import { genres } from './artists';

export const talentCalls = pgTable(
  'talent_calls',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    slug: varchar('slug', { length: 120 }).notNull(),
    title: varchar('title', { length: 180 }).notNull(),
    genreId: uuid('genre_id').references(() => genres.id, { onDelete: 'set null' }),
    description: text('description').notNull(),
    requirements: text('requirements'),
    country: varchar('country', { length: 2 }),
    city: varchar('city', { length: 120 }),
    opensAt: timestamp('opens_at', { withTimezone: true }).notNull(),
    closesAt: timestamp('closes_at', { withTimezone: true }).notNull(),
    slots: integer('slots'),
    status: varchar('status', { length: 20 }).notNull().default('open'),
    formConfig: jsonb('form_config').$type<Record<string, unknown>>(),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('talent_calls_slug_uq').on(t.orgId, t.slug),
    index('talent_calls_org_status_idx').on(t.orgId, t.status),
  ],
);

export const talentApplications = pgTable(
  'talent_applications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    callId: uuid('call_id').references(() => talentCalls.id, { onDelete: 'set null' }),
    fullName: varchar('full_name', { length: 160 }).notNull(),
    stageName: varchar('stage_name', { length: 140 }),
    birthDate: varchar('birth_date', { length: 10 }),
    isMinor: boolean('is_minor').notNull().default(false),
    guardianName: varchar('guardian_name', { length: 160 }),
    guardianEmail: varchar('guardian_email', { length: 180 }),
    country: varchar('country', { length: 2 }).notNull(),
    city: varchar('city', { length: 120 }).notNull(),
    genreId: uuid('genre_id').references(() => genres.id, { onDelete: 'set null' }),
    experienceYears: integer('experience_years'),
    bio: text('bio').notNull(),
    repertoire: text('repertoire'),
    influences: text('influences'),
    availability: text('availability'),
    email: varchar('email', { length: 180 }).notNull(),
    phone: varchar('phone', { length: 40 }),
    socialLinks: jsonb('social_links').$type<Record<string, string>>(),
    mediaLinks: jsonb('media_links').$type<Array<Record<string, string>>>(),
    status: talentStatusEnum('status').notNull().default('received'),
    source: varchar('source', { length: 40 }).notNull().default('web'),
    assignedTo: uuid('assigned_to').references(() => users.id, { onDelete: 'set null' }),
    consentData: boolean('consent_data').notNull().default(false),
    consentMarketing: boolean('consent_marketing').notNull().default(false),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('talent_apps_org_status_idx').on(t.orgId, t.status),
    index('talent_apps_created_idx').on(t.orgId, t.createdAt),
  ],
);

export const talentAuditions = pgTable(
  'talent_auditions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => talentApplications.id, { onDelete: 'cascade' }),
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    mode: varchar('mode', { length: 20 }).notNull().default('virtual'),
    location: text('location'),
    meetingUrl: text('meeting_url'),
    evaluatorId: uuid('evaluator_id').references(() => users.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 30 }).notNull().default('scheduled'),
    notes: text('notes'),
    recordingFileId: uuid('recording_file_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('talent_auditions_app_idx').on(t.applicationId)],
);

export const talentCriteria = pgTable(
  'talent_criteria',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    callId: uuid('call_id').references(() => talentCalls.id, { onDelete: 'cascade' }),
    key: varchar('key', { length: 60 }).notNull(),
    label: varchar('label', { length: 120 }).notNull(),
    weight: integer('weight').notNull().default(10),
    maxScore: integer('max_score').notNull().default(10),
    isActive: boolean('is_active').notNull().default(true),
  },
  (t) => [uniqueIndex('talent_criteria_org_call_key_uq').on(t.orgId, t.callId, t.key)],
);

export const talentEvaluations = pgTable(
  'talent_evaluations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => talentApplications.id, { onDelete: 'cascade' }),
    evaluatorId: uuid('evaluator_id').references(() => users.id, { onDelete: 'set null' }),
    criteria: jsonb('criteria').$type<Record<string, number>>().notNull(),
    weightedScore: numeric('weighted_score', { precision: 6, scale: 2 }).notNull(),
    recommendation: varchar('recommendation', { length: 30 }).notNull(),
    comments: text('comments'),
    aiPreliminary: jsonb('ai_preliminary').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('talent_evaluations_app_idx').on(t.applicationId)],
);
