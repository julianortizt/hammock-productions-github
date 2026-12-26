import { pgEnum } from 'drizzle-orm/pg-core';

export const userStatusEnum = pgEnum('user_status', ['active', 'invited', 'suspended']);
export const artistStatusEnum = pgEnum('artist_status', ['prospect', 'active', 'paused', 'archived']);
export const websiteStatusEnum = pgEnum('website_status', ['draft', 'published', 'archived']);
export const talentStatusEnum = pgEnum('talent_status', [
  'received',
  'pending_review',
  'in_evaluation',
  'audition_requested',
  'second_evaluation',
  'preselected',
  'interview',
  'approved',
  'negotiating',
  'contract_pending',
  'represented',
  'rejected',
  'on_hold',
]);
export const bookingStatusEnum = pgEnum('booking_status', [
  'received',
  'pending',
  'evaluating',
  'quote_sent',
  'negotiating',
  'approved',
  'contract_pending',
  'deposit_pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
]);
export const contractStatusEnum = pgEnum('contract_status', [
  'draft',
  'pending_review',
  'pending_signature',
  'signed',
  'active',
  'expired',
  'terminated',
]);
export const publicationStatusEnum = pgEnum('publication_status', [
  'idea',
  'drafting',
  'pending_approval',
  'approved',
  'scheduled',
  'published',
  'failed',
  'manual_action_required',
  'cancelled',
]);
export const campaignStatusEnum = pgEnum('campaign_status', [
  'draft',
  'pending_approval',
  'active',
  'paused',
  'completed',
  'cancelled',
]);
export const integrationStatusEnum = pgEnum('integration_status', [
  'not_configured',
  'connected',
  'error',
  'revoked',
]);
export const transactionTypeEnum = pgEnum('transaction_type', ['income', 'expense']);
export const metricKindEnum = pgEnum('metric_kind', ['organic', 'paid']);
export const opportunityStatusEnum = pgEnum('opportunity_status', [
  'new',
  'analyzing',
  'qualified',
  'dismissed',
  'converted',
]);
export const invoiceStatusEnum = pgEnum('invoice_status', [
  'draft',
  'issued',
  'partially_paid',
  'paid',
  'void',
  'overdue',
]);
export const productStatusEnum = pgEnum('product_status', ['draft', 'active', 'archived']);
export const orderStatusEnum = pgEnum('order_status', [
  'pending',
  'paid',
  'fulfilled',
  'cancelled',
  'refunded',
]);
export const fileVisibilityEnum = pgEnum('file_visibility', ['public', 'private']);
export const notificationChannelEnum = pgEnum('notification_channel', ['in_app', 'email', 'sms', 'whatsapp']);
