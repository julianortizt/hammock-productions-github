import { index, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { orderStatusEnum, productStatusEnum } from './enums';
import { organizations } from './core';
import { artists } from './artists';

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'cascade' }),
    sku: varchar('sku', { length: 60 }).notNull(),
    name: varchar('name', { length: 180 }).notNull(),
    description: text('description'),
    type: varchar('type', { length: 40 }).notNull().default('merch'),
    price: numeric('price', { precision: 14, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    stock: integer('stock'),
    imageUrl: text('image_url'),
    status: productStatusEnum('status').notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('products_sku_uq').on(t.orgId, t.sku), index('products_artist_idx').on(t.artistId)],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    number: varchar('number', { length: 40 }).notNull(),
    customerName: varchar('customer_name', { length: 180 }).notNull(),
    customerEmail: varchar('customer_email', { length: 180 }).notNull(),
    country: varchar('country', { length: 2 }),
    city: varchar('city', { length: 120 }),
    address: text('address'),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
    shipping: numeric('shipping', { precision: 14, scale: 2 }).notNull().default('0'),
    total: numeric('total', { precision: 14, scale: 2 }).notNull(),
    status: orderStatusEnum('status').notNull().default('pending'),
    paymentReference: varchar('payment_reference', { length: 180 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('orders_number_uq').on(t.orgId, t.number)],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 180 }).notNull(),
    quantity: integer('quantity').notNull(),
    unitPrice: numeric('unit_price', { precision: 14, scale: 2 }).notNull(),
    total: numeric('total', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('order_items_order_idx').on(t.orderId)],
);
