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
import { bookingStatusEnum, contractStatusEnum, invoiceStatusEnum } from './enums';
import { organizations, users } from './core';
import { artists } from './artists';

export const contacts = pgTable(
  'contacts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 40 }).notNull().default('empresario'),
    name: varchar('name', { length: 160 }).notNull(),
    company: varchar('company', { length: 180 }),
    taxId: varchar('tax_id', { length: 60 }),
    email: varchar('email', { length: 180 }),
    phone: varchar('phone', { length: 40 }),
    country: varchar('country', { length: 2 }),
    city: varchar('city', { length: 120 }),
    address: text('address'),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    tags: jsonb('tags').$type<string[]>(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('contacts_org_idx').on(t.orgId), index('contacts_email_idx').on(t.email)],
);

export const opportunities = pgTable(
  'opportunities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    title: varchar('title', { length: 180 }).notNull(),
    stage: varchar('stage', { length: 40 }).notNull().default('nuevo'),
    valueAmount: numeric('value_amount', { precision: 14, scale: 2 }),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    probability: integer('probability').notNull().default(20),
    expectedCloseDate: varchar('expected_close_date', { length: 10 }),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('opportunities_org_stage_idx').on(t.orgId, t.stage)],
);

export const venues = pgTable(
  'venues',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 180 }).notNull(),
    country: varchar('country', { length: 2 }),
    city: varchar('city', { length: 120 }),
    address: text('address'),
    capacity: integer('capacity'),
    contactName: varchar('contact_name', { length: 160 }),
    contactPhone: varchar('contact_phone', { length: 40 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('venues_org_city_idx').on(t.orgId, t.city)],
);

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'restrict' }),
    contactId: uuid('contact_id').references(() => contacts.id, { onDelete: 'set null' }),
    eventName: varchar('event_name', { length: 180 }).notNull(),
    eventType: varchar('event_type', { length: 60 }).notNull(),
    eventDate: varchar('event_date', { length: 10 }).notNull(),
    startTime: varchar('start_time', { length: 5 }),
    endTime: varchar('end_time', { length: 5 }),
    venueId: uuid('venue_id').references(() => venues.id, { onDelete: 'set null' }),
    venueName: varchar('venue_name', { length: 180 }),
    city: varchar('city', { length: 120 }).notNull(),
    country: varchar('country', { length: 2 }).notNull(),
    capacity: integer('capacity'),
    audienceType: varchar('audience_type', { length: 80 }),
    budgetAmount: numeric('budget_amount', { precision: 14, scale: 2 }),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    services: jsonb('services').$type<string[]>(),
    technicalRequirements: text('technical_requirements'),
    notes: text('notes'),
    status: bookingStatusEnum('status').notNull().default('received'),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    source: varchar('source', { length: 30 }).notNull().default('web'),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('bookings_org_date_idx').on(t.orgId, t.eventDate),
    index('bookings_artist_date_idx').on(t.artistId, t.eventDate),
    index('bookings_status_idx').on(t.orgId, t.status),
  ],
);

export const quotations = pgTable(
  'quotations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    number: varchar('number', { length: 40 }).notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
    validUntil: varchar('valid_until', { length: 10 }),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    lineItems: jsonb('line_items').$type<Array<Record<string, unknown>>>().notNull(),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
    taxes: numeric('taxes', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull(),
    terms: text('terms'),
    status: varchar('status', { length: 30 }).notNull().default('issued'),
    pdfFileId: uuid('pdf_file_id'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (t) => [uniqueIndex('quotations_number_uq').on(t.orgId, t.number)],
);

export const events = pgTable(
  'events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    title: varchar('title', { length: 180 }).notNull(),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    venueId: uuid('venue_id').references(() => venues.id, { onDelete: 'set null' }),
    city: varchar('city', { length: 120 }).notNull(),
    country: varchar('country', { length: 2 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('scheduled'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('events_org_starts_idx').on(t.orgId, t.startsAt)],
);

export const logistics = pgTable(
  'logistics',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 30 }).notNull(),
    provider: varchar('provider', { length: 180 }),
    details: jsonb('details').$type<Record<string, unknown>>(),
    costAmount: numeric('cost_amount', { precision: 14, scale: 2 }),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    status: varchar('status', { length: 30 }).notNull().default('pending'),
    responsibleId: uuid('responsible_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('logistics_booking_idx').on(t.bookingId)],
);

export const contractTemplates = pgTable(
  'contract_templates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }),
    key: varchar('key', { length: 80 }).notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    type: varchar('type', { length: 80 }).notNull(),
    jurisdiction: varchar('jurisdiction', { length: 80 }).notNull().default('CO'),
    body: text('body').notNull(),
    variables: jsonb('variables').$type<string[]>(),
    version: integer('version').notNull().default(1),
    isSystem: boolean('is_system').notNull().default(false),
    legalReviewRequired: boolean('legal_review_required').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('contract_templates_org_key_uq').on(t.orgId, t.key)],
);

export const contracts = pgTable(
  'contracts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    templateId: uuid('template_id').references(() => contractTemplates.id, { onDelete: 'set null' }),
    type: varchar('type', { length: 80 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    counterpartyName: varchar('counterparty_name', { length: 180 }),
    counterpartyTaxId: varchar('counterparty_tax_id', { length: 60 }),
    status: contractStatusEnum('status').notNull().default('draft'),
    startDate: varchar('start_date', { length: 10 }),
    endDate: varchar('end_date', { length: 10 }),
    territory: varchar('territory', { length: 120 }),
    exclusivity: boolean('exclusivity').notNull().default(false),
    compensation: jsonb('compensation').$type<Record<string, unknown>>(),
    clauses: jsonb('clauses').$type<Array<Record<string, unknown>>>(),
    renderedBody: text('rendered_body'),
    fileId: uuid('file_id'),
    parentContractId: uuid('parent_contract_id'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    legalReviewedAt: timestamp('legal_reviewed_at', { withTimezone: true }),
    signedAt: timestamp('signed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('contracts_org_status_idx').on(t.orgId, t.status),
    index('contracts_artist_idx').on(t.artistId),
  ],
);

export const contractSignatures = pgTable(
  'contract_signatures',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    contractId: uuid('contract_id')
      .notNull()
      .references(() => contracts.id, { onDelete: 'cascade' }),
    signerName: varchar('signer_name', { length: 180 }).notNull(),
    signerEmail: varchar('signer_email', { length: 180 }).notNull(),
    signerRole: varchar('signer_role', { length: 80 }),
    method: varchar('method', { length: 40 }).notNull().default('internal_evidence'),
    providerRef: varchar('provider_ref', { length: 180 }),
    documentHash: varchar('document_hash', { length: 128 }).notNull(),
    ip: varchar('ip', { length: 60 }),
    userAgent: text('user_agent'),
    signedAt: timestamp('signed_at', { withTimezone: true }).notNull().defaultNow(),
    status: varchar('status', { length: 30 }).notNull().default('recorded'),
  },
  (t) => [index('contract_signatures_contract_idx').on(t.contractId)],
);

export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    contractId: uuid('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
    number: varchar('number', { length: 40 }).notNull(),
    counterpartyName: varchar('counterparty_name', { length: 180 }).notNull(),
    counterpartyTaxId: varchar('counterparty_tax_id', { length: 60 }),
    issueDate: varchar('issue_date', { length: 10 }).notNull(),
    dueDate: varchar('due_date', { length: 10 }),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
    taxes: numeric('taxes', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull(),
    status: invoiceStatusEnum('status').notNull().default('draft'),
    pdfFileId: uuid('pdf_file_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('invoices_number_uq').on(t.orgId, t.number)],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    invoiceId: uuid('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
    bookingId: uuid('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    method: varchar('method', { length: 40 }).notNull(),
    reference: varchar('reference', { length: 120 }),
    paidAt: timestamp('paid_at', { withTimezone: true }).notNull().defaultNow(),
    status: varchar('status', { length: 30 }).notNull().default('confirmed'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('payments_org_idx').on(t.orgId, t.paidAt)],
);
