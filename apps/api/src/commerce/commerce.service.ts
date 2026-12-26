import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { artists, orderItems, orders, products, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  CreateOrderDto,
  CreateProductDto,
  UpdateProductDto,
} from './commerce.dto';

@Injectable()
export class CommerceService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
  ) {}

  async listProducts(user: AuthenticatedUser, artistId?: string) {
    const conditions = [eq(products.orgId, user.orgId)];
    const scoped = this.access.artistFilter(user);
    if (scoped) conditions.push(inArray(products.artistId, scoped));
    if (artistId) {
      await this.access.assertArtist(user, artistId);
      conditions.push(eq(products.artistId, artistId));
    }
    return this.db
      .select({
        id: products.id,
        artistId: products.artistId,
        artistName: artists.stageName,
        sku: products.sku,
        name: products.name,
        type: products.type,
        price: products.price,
        currency: products.currency,
        stock: products.stock,
        status: products.status,
        createdAt: products.createdAt,
      })
      .from(products)
      .innerJoin(artists, eq(products.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(desc(products.createdAt));
  }

  async createProduct(user: AuthenticatedUser, dto: CreateProductDto) {
    await this.access.assertArtist(user, dto.artistId);
    const [duplicate] = await this.db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.orgId, user.orgId), eq(products.sku, dto.sku)))
      .limit(1);
    if (duplicate) throw new ConflictException('Ya existe un producto con ese SKU');
    const [product] = await this.db
      .insert(products)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        sku: dto.sku,
        name: dto.name,
        description: dto.description,
        type: dto.type ?? 'merch',
        price: dto.price.toFixed(2),
        currency: dto.currency ?? 'COP',
        stock: dto.stock,
        imageUrl: dto.imageUrl,
        status: dto.status ?? 'draft',
      })
      .returning();
    return product;
  }

  async updateProduct(user: AuthenticatedUser, id: string, dto: UpdateProductDto) {
    const [product] = await this.db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.orgId, user.orgId)))
      .limit(1);
    if (!product) throw new NotFoundException('Producto no encontrado');
    await this.access.assertArtist(user, product.artistId);
    const [updated] = await this.db
      .update(products)
      .set({
        name: dto.name,
        description: dto.description,
        price: dto.price === undefined ? undefined : dto.price.toFixed(2),
        stock: dto.stock,
        imageUrl: dto.imageUrl,
        status: dto.status,
      })
      .where(eq(products.id, id))
      .returning();
    return updated;
  }

  async listOrders(user: AuthenticatedUser) {
    const rows = await this.db
      .select()
      .from(orders)
      .where(eq(orders.orgId, user.orgId))
      .orderBy(desc(orders.createdAt))
      .limit(200);
    if (rows.length === 0) return [];
    const items = await this.db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, rows.map((row) => row.id)));
    return rows.map((order) => ({
      ...order,
      items: items.filter((item) => item.orderId === order.id),
    }));
  }

  async createOrder(user: AuthenticatedUser, dto: CreateOrderDto) {
    const ids = [...new Set(dto.items.map((item) => item.productId))];
    const catalog = await this.db
      .select()
      .from(products)
      .where(and(eq(products.orgId, user.orgId), inArray(products.id, ids)));
    if (catalog.length !== ids.length) {
      throw new BadRequestException('Uno o más productos no existen en la organización');
    }
    const scoped = this.access.artistFilter(user);
    for (const product of catalog) {
      if (scoped && !scoped.includes(product.artistId)) {
        throw new BadRequestException('No tiene acceso a uno de los productos solicitados');
      }
      if (product.status !== 'active') {
        throw new BadRequestException(`El producto ${product.sku} no está disponible`);
      }
      const requested = dto.items
        .filter((item) => item.productId === product.id)
        .reduce((sum, item) => sum + item.quantity, 0);
      if (product.stock !== null && product.stock < requested) {
        throw new BadRequestException(`Stock insuficiente para ${product.sku}`);
      }
    }

    const currencies = new Set(catalog.map((product) => product.currency));
    if (currencies.size > 1) {
      throw new BadRequestException('Los productos del pedido deben compartir moneda');
    }
    const currency = dto.currency ?? [...currencies][0] ?? 'COP';

    const lines = dto.items.map((item) => {
      const product = catalog.find((row) => row.id === item.productId)!;
      const unitPrice = Number(product.price);
      return {
        productId: product.id,
        name: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        total: (unitPrice * item.quantity).toFixed(2),
      };
    });
    const subtotal = lines.reduce((sum, line) => sum + Number(line.total), 0);
    const shipping = dto.shipping ?? 0;
    const total = subtotal + shipping;

    const number = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;

    const created = await this.db.transaction(async (tx) => {
      const [order] = await tx
        .insert(orders)
        .values({
          orgId: user.orgId,
          number,
          customerName: dto.customerName,
          customerEmail: dto.customerEmail,
          country: dto.country,
          city: dto.city,
          address: dto.address,
          currency,
          subtotal: subtotal.toFixed(2),
          shipping: shipping.toFixed(2),
          total: total.toFixed(2),
          paymentReference: dto.paymentReference,
        })
        .returning();
      await tx.insert(orderItems).values(
        lines.map((line) => ({
          orderId: order.id,
          productId: line.productId,
          name: line.name,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          total: line.total,
        })),
      );
      for (const line of lines) {
        const product = catalog.find((row) => row.id === line.productId)!;
        if (product.stock !== null) {
          await tx
            .update(products)
            .set({ stock: sql`${products.stock} - ${line.quantity}` })
            .where(eq(products.id, product.id));
        }
      }
      return order;
    });

    return { ...created, items: lines };
  }

  async updateOrderStatus(user: AuthenticatedUser, id: string, status: string) {
    const [order] = await this.db
      .select()
      .from(orders)
      .where(and(eq(orders.id, id), eq(orders.orgId, user.orgId)))
      .limit(1);
    if (!order) throw new NotFoundException('Pedido no encontrado');
    if (order.status === 'refunded' && status !== 'refunded') {
      throw new BadRequestException('Un pedido reembolsado no puede volver a otro estado');
    }
    const [updated] = await this.db
      .update(orders)
      .set({ status: status as typeof order.status })
      .where(eq(orders.id, id))
      .returning();
    return updated;
  }

  async summary(user: AuthenticatedUser) {
    const [productRow] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${products.status} = 'active')::int`,
      })
      .from(products)
      .where(eq(products.orgId, user.orgId));
    const rows = await this.db
      .select({ status: orders.status, total: orders.total, currency: orders.currency })
      .from(orders)
      .where(eq(orders.orgId, user.orgId));
    return {
      products: productRow ?? { total: 0, active: 0 },
      orders: {
        total: rows.length,
        byStatus: ['pending', 'paid', 'fulfilled', 'cancelled', 'refunded'].map((status) => ({
          status,
          count: rows.filter((row) => row.status === status).length,
        })),
      },
      revenueByCurrency: Object.entries(
        rows
          .filter((row) => row.status !== 'cancelled' && row.status !== 'refunded')
          .reduce<Record<string, number>>((acc, row) => {
            acc[row.currency] = (acc[row.currency] ?? 0) + Number(row.total);
            return acc;
          }, {}),
      ).map(([currency, amount]) => ({ currency, amount })),
    };
  }
}
