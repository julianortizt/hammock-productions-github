import { index, numeric, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { transactionTypeEnum } from './enums';
import { organizations, users } from './core';
import { artists } from './artists';
import { campaigns } from './marketing';

export const budgets = pgTable(
  'budgets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    campaignId: uuid('campaign_id').references(() => campaigns.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 180 }).notNull(),
    category: varchar('category', { length: 60 }).notNull(),
    periodStart: varchar('period_start', { length: 10 }).notNull(),
    periodEnd: varchar('period_end', { length: 10 }).notNull(),
    plannedAmount: numeric('planned_amount', { precision: 14, scale: 2 }).notNull(),
    actualAmount: numeric('actual_amount', { precision: 14, scale: 2 }).notNull().default('0'),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('budgets_org_period_idx').on(t.orgId, t.periodStart)],
);

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    type: transactionTypeEnum('type').notNull(),
    category: varchar('category', { length: 60 }).notNull(),
    description: varchar('description', { length: 240 }).notNull(),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    occurredAt: varchar('occurred_at', { length: 10 }).notNull(),
    source: varchar('source', { length: 60 }).notNull().default('manual'),
    referenceType: varchar('reference_type', { length: 40 }),
    referenceId: uuid('reference_id'),
    status: varchar('status', { length: 30 }).notNull().default('posted'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('transactions_org_date_idx').on(t.orgId, t.occurredAt),
    index('transactions_artist_idx').on(t.artistId),
  ],
);

export const commissions = pgTable(
  'commissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    bookingId: uuid('booking_id'),
    contractId: uuid('contract_id'),
    baseAmount: numeric('base_amount', { precision: 14, scale: 2 }).notNull(),
    percent: numeric('percent', { precision: 5, scale: 2 }).notNull(),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    status: varchar('status', { length: 30 }).notNull().default('pending'),
    approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
    periodStart: varchar('period_start', { length: 10 }),
    periodEnd: varchar('period_end', { length: 10 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('commissions_artist_idx').on(t.artistId), index('commissions_status_idx').on(t.orgId, t.status)],
);
