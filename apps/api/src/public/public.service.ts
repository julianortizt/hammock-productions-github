import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, asc, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import {
  artistDomains,
  artists,
  events,
  notifications,
  orderItems,
  orders,
  organizations,
  orgSettings,
  podcasts,
  podcastEpisodes,
  products,
  talentCalls,
  websitePages,
  websiteSections,
  websites,
  type Database,
} from '@hammock/db';
import { DB } from '../database/database.service';
import { TalentService } from '../talent/talent.service';
import { BookingsService } from '../bookings/bookings.service';
import { MarketingService } from '../marketing/marketing.service';
import { AnalyticsService, isIgnoredAnalyticsPath } from '../analytics/analytics.service';
import { MailService } from '../common/mail.service';
import type { PublicApplicationDto } from '../talent/talent.dto';
import type { PublicBookingDto } from '../bookings/bookings.dto';
import type { PublicFanSubscriptionDto } from '../marketing/marketing.dto';
import type { PublicContactDto, PublicOrderDto, PublicTrackDto } from './public.dto';
import {
  extractPaidOrderUpdate,
  verifyStripeSignature,
} from './stripe-webhook';

@Injectable()
export class PublicService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly talent: TalentService,
    private readonly bookings: BookingsService,
    private readonly marketing: MarketingService,
    private readonly mail: MailService,
    private readonly analytics: AnalyticsService,
  ) {}

  /** Resuelve la organización por dominio verificado, encabezado o slug por defecto. */
  async resolveOrg(host?: string, orgSlug?: string) {
    if (host) {
      const hostname = host.split(':')[0]!.toLowerCase().replace(/^www\./, '');
      const [domain] = await this.db
        .select({ orgId: artistDomains.orgId, verified: artistDomains.verified })
        .from(artistDomains)
        .where(and(eq(artistDomains.hostname, hostname), eq(artistDomains.verified, true)))
        .limit(1);
      if (domain) {
        const [org] = await this.db
          .select()
          .from(organizations)
          .where(and(eq(organizations.id, domain.orgId), eq(organizations.status, 'active')))
          .limit(1);
        if (org) return org;
      }
    }
    const slug = orgSlug || process.env.DEFAULT_ORG_SLUG || 'cumbre';
    const [org] = await this.db
      .select()
      .from(organizations)
      .where(and(eq(organizations.slug, slug), eq(organizations.status, 'active')))
      .limit(1);
    if (!org) throw new NotFoundException('Organización no encontrada');
    return org;
  }

  /** Resuelve el artista publicado asociado a un dominio verificado. */
  async resolveArtistDomain(host: string) {
    const hostname = host.split(':')[0]!.toLowerCase().replace(/^www\./, '');
    if (!hostname) return { matched: false };
    const [row] = await this.db
      .select({
        artistSlug: artists.slug,
        artistName: artists.stageName,
        orgSlug: organizations.slug,
      })
      .from(artistDomains)
      .innerJoin(artists, eq(artistDomains.artistId, artists.id))
      .innerJoin(organizations, eq(artistDomains.orgId, organizations.id))
      .where(
        and(
          eq(artistDomains.hostname, hostname),
          eq(artistDomains.verified, true),
          eq(artists.status, 'active'),
          eq(organizations.status, 'active'),
        ),
      )
      .limit(1);
    if (!row) return { matched: false, hostname };
    return { matched: true, hostname, ...row };
  }

  /** Marca de datos ficticios: se lee de org_settings, no del plan comercial. */
  private async isDemo(orgId: string): Promise<boolean> {
    const [setting] = await this.db
      .select({ value: orgSettings.value })
      .from(orgSettings)
      .where(and(eq(orgSettings.orgId, orgId), eq(orgSettings.key, 'demo_mode')))
      .limit(1);
    return Boolean((setting?.value as any)?.enabled);
  }

  async roster(host?: string, orgSlug?: string) {
    const org = await this.resolveOrg(host, orgSlug);
    const demoMode = await this.isDemo(org.id);
    const rows = await this.db
      .select({
        id: artists.id,
        slug: artists.slug,
        stageName: artists.stageName,
        shortBio: artists.shortBio,
        imageUrl: artists.imageUrl,
        heroImageUrl: artists.heroImageUrl,
        accentColor: artists.accentColor,
        city: artists.city,
        country: artists.country,
        websiteStatus: websites.status,
      })
      .from(artists)
      .leftJoin(websites, eq(websites.artistId, artists.id))
      .where(and(eq(artists.orgId, org.id), eq(artists.status, 'active')))
      .orderBy(artists.stageName);
    return {
      organization: { name: org.name, slug: org.slug, demoMode },
      artists: rows,
    };
  }

  async site(artistSlug: string, host?: string, orgSlug?: string) {
    const org = await this.resolveOrg(host, orgSlug);
    const demoMode = await this.isDemo(org.id);
    const [artist] = await this.db
      .select()
      .from(artists)
      .where(and(eq(artists.orgId, org.id), eq(artists.slug, artistSlug), eq(artists.status, 'active')))
      .limit(1);
    if (!artist) throw new NotFoundException('Artista no encontrado');

    const [website] = await this.db
      .select()
      .from(websites)
      .where(and(eq(websites.artistId, artist.id), eq(websites.status, 'published')))
      .limit(1);
    if (!website) throw new NotFoundException('El sitio del artista aún no está publicado');

    const pages = await this.db
      .select()
      .from(websitePages)
      .where(and(eq(websitePages.websiteId, website.id), eq(websitePages.status, 'published')))
      .orderBy(asc(websitePages.createdAt));
    const pageIds = pages.map((p) => p.id);
    const sections =
      pageIds.length > 0
        ? await this.db
            .select()
            .from(websiteSections)
            .where(and(eq(websiteSections.isVisible, true), inArray(websiteSections.pageId, pageIds)))
            .orderBy(asc(websiteSections.position))
        : [];
    const upcoming = await this.db
      .select({ id: events.id, title: events.title, startsAt: events.startsAt, city: events.city, country: events.country })
      .from(events)
      .where(
        and(
          eq(events.orgId, org.id),
          eq(events.artistId, artist.id),
          eq(events.status, 'scheduled'),
          gte(events.startsAt, new Date()),
        ),
      )
      .orderBy(asc(events.startsAt))
      .limit(20);

    const store = await this.db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        description: products.description,
        type: products.type,
        price: products.price,
        currency: products.currency,
        stock: products.stock,
        imageUrl: products.imageUrl,
      })
      .from(products)
      .where(and(eq(products.artistId, artist.id), eq(products.status, 'active')))
      .orderBy(asc(products.name));
    const podcastRows = await this.db
      .select()
      .from(podcasts)
      .where(and(eq(podcasts.artistId, artist.id), eq(podcasts.status, 'active')))
      .orderBy(desc(podcasts.createdAt));
    const podcastsWithEpisodes = await Promise.all(
      podcastRows.map(async (podcast) => ({
        ...podcast,
        episodes: await this.db
          .select()
          .from(podcastEpisodes)
          .where(eq(podcastEpisodes.podcastId, podcast.id))
          .orderBy(asc(podcastEpisodes.publishedAt), asc(podcastEpisodes.createdAt)),
      })),
    );

    return {
      organization: {
        name: org.name,
        slug: org.slug,
        email: org.email,
        phone: org.phone,
        brandAccent: org.brandAccent,
      },
      artist: {
        slug: artist.slug,
        stageName: artist.stageName,
        shortBio: artist.shortBio,
        bio: artist.bio,
        imageUrl: artist.imageUrl,
        heroImageUrl: artist.heroImageUrl,
        accentColor: artist.accentColor,
        city: artist.city,
        country: artist.country,
        social: {
          spotify: artist.spotifyUrl,
          appleMusic: artist.appleMusicUrl,
          youtube: artist.youtubeUrl,
          instagram: artist.instagramUrl,
          tiktok: artist.tiktokUrl,
          facebook: artist.facebookUrl,
        },
      },
      website: {
        theme: website.theme,
        seo: website.seo,
        publishedAt: website.publishedAt,
      },
      pages: pages.map((page) => ({
        slug: page.slug,
        title: page.title,
        isHome: page.isHome,
        seoTitle: page.seoTitle,
        seoDescription: (page as any).seoDescription,
        sections: sections
          .filter((s) => s.pageId === page.id)
          .map((s) => ({
            id: s.id,
            type: s.type,
            content: s.content,
            style: s.style,
            position: Number(s.position),
          })),
      })),
      upcomingEvents: upcoming,
      store,
      podcasts: podcastsWithEpisodes,
      demoMode,
    };
  }

  /** Podcasts activos de la organización con nombre de artista y episodios ordenados. */
  async podcasts(host?: string, orgSlug?: string) {
    const org = await this.resolveOrg(host, orgSlug);
    const rows = await this.db
      .select({
        id: podcasts.id,
        orgId: podcasts.orgId,
        artistId: podcasts.artistId,
        artistName: artists.stageName,
        artistSlug: artists.slug,
        title: podcasts.title,
        description: podcasts.description,
        status: podcasts.status,
        createdAt: podcasts.createdAt,
      })
      .from(podcasts)
      .innerJoin(artists, eq(podcasts.artistId, artists.id))
      .where(and(eq(podcasts.orgId, org.id), eq(podcasts.status, 'active')))
      .orderBy(desc(podcasts.createdAt));
    const podcastIds = rows.map((row) => row.id);
    const episodeRows =
      podcastIds.length > 0
        ? await this.db
            .select()
            .from(podcastEpisodes)
            .where(inArray(podcastEpisodes.podcastId, podcastIds))
            .orderBy(asc(podcastEpisodes.publishedAt), asc(podcastEpisodes.createdAt))
        : [];
    return {
      organization: { name: org.name, slug: org.slug },
      podcasts: rows.map((podcast) => ({
        ...podcast,
        episodes: episodeRows.filter((episode) => episode.podcastId === podcast.id),
      })),
    };
  }

  async createStoreOrder(artistSlug: string, dto: PublicOrderDto, host?: string, orgSlug?: string) {
    const org = await this.resolveOrg(host, orgSlug);
    const [artist] = await this.db
      .select()
      .from(artists)
      .where(and(eq(artists.orgId, org.id), eq(artists.slug, artistSlug), eq(artists.status, 'active')))
      .limit(1);
    if (!artist) throw new NotFoundException('Artista no encontrado');

    const ids = [...new Set(dto.items.map((item) => item.productId))];
    const catalog = await this.db
      .select()
      .from(products)
      .where(
        and(
          eq(products.orgId, org.id),
          eq(products.artistId, artist.id),
          eq(products.status, 'active'),
          inArray(products.id, ids),
        ),
      );
    if (catalog.length !== ids.length) {
      throw new BadRequestException('Uno o más productos no están disponibles');
    }

    const lines = dto.items.map((item) => {
      const product = catalog.find((row) => row.id === item.productId)!;
      const requested = dto.items
        .filter((row) => row.productId === product.id)
        .reduce((sum, row) => sum + row.quantity, 0);
      if (product.stock !== null && product.stock < requested) {
        throw new BadRequestException(`Stock insuficiente para ${product.sku}`);
      }
      return {
        productId: product.id,
        name: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        total: (Number(product.price) * item.quantity).toFixed(2),
        currency: product.currency,
      };
    });

    const currencies = new Set(lines.map((line) => line.currency));
    if (currencies.size > 1) throw new BadRequestException('Los productos deben compartir moneda');
    const currency = [...currencies][0] ?? 'COP';
    const shipping = dto.shipping ?? 0;
    const subtotal = lines.reduce((sum, line) => sum + Number(line.total), 0);
    const total = subtotal + shipping;
    const number = `WEB-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 900 + 100)}`;

    const order = await this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(orders)
        .values({
          orgId: org.id,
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
          orderId: created!.id,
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
      return created!;
    });

    const payment: Record<string, unknown> = {
      provider: 'manual',
      status: 'pending',
      note: 'Pedido registrado. El pago se coordina con la agencia; no se marca como pagado sin confirmación.',
    };
    const checkoutUrl = await this.createStripeCheckout(lines, order.number, currency, {
      order_number: order.number,
      order_id: order.id,
      org_id: org.id,
    });
    if (checkoutUrl) {
      payment.provider = 'stripe';
      payment.status = 'redirect_required';
      payment.checkoutUrl = checkoutUrl;
      delete payment.note;
    }

    return {
      order: {
        id: order.id,
        number: order.number,
        subtotal: order.subtotal,
        shipping: order.shipping,
        total: order.total,
        currency: order.currency,
        status: order.status,
      },
      items: lines,
      payment,
    };
  }

  /** Checkout real solo si STRIPE_SECRET_KEY está configurada. No simula pagos. */
  private async createStripeCheckout(
    lines: Array<{ name: string; quantity: number; unitPrice: string }>,
    reference: string,
    currency: string,
    metadata: Record<string, string> = {},
  ): Promise<string | null> {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) return null;
    const base = process.env.PUBLIC_WEB_URL ?? process.env.WEB_ORIGIN ?? 'http://localhost:3001';
    const body = new URLSearchParams();
    body.set('mode', 'payment');
    body.set('success_url', `${base}/gracias?pedido=${encodeURIComponent(reference)}`);
    body.set('cancel_url', `${base}/carrito?cancelado=1`);
    body.set('client_reference_id', reference);
    body.set('payment_intent_data[metadata][order_number]', reference);
    for (const [metaKey, metaValue] of Object.entries(metadata)) {
      body.set(`metadata[${metaKey}]`, metaValue);
    }
    lines.forEach((line, index) => {
      body.set(`line_items[${index}][quantity]`, String(line.quantity));
      body.set(`line_items[${index}][price_data][currency]`, currency.toLowerCase());
      body.set(`line_items[${index}][price_data][unit_amount]`, String(Math.round(Number(line.unitPrice) * 100)));
      body.set(`line_items[${index}][price_data][product_data][name]`, line.name);
    });
    try {
      const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) return null;
      const payload = (await response.json()) as { url?: string };
      return payload.url ?? null;
    } catch {
      return null;
    }
  }

  async openCalls(host?: string, orgSlug?: string) {
    const org = await this.resolveOrg(host, orgSlug);
    const now = new Date();
    return this.db
      .select({
        id: talentCalls.id,
        slug: talentCalls.slug,
        title: talentCalls.title,
        description: talentCalls.description,
        requirements: talentCalls.requirements,
        city: talentCalls.city,
        country: talentCalls.country,
        opensAt: talentCalls.opensAt,
        closesAt: talentCalls.closesAt,
        slots: talentCalls.slots,
        formConfig: talentCalls.formConfig,
      })
      .from(talentCalls)
      .where(
        and(
          eq(talentCalls.orgId, org.id),
          eq(talentCalls.status, 'open'),
          lte(talentCalls.opensAt, now),
          gte(talentCalls.closesAt, now),
        ),
      )
      .orderBy(asc(talentCalls.closesAt));
  }

  async apply(dto: PublicApplicationDto, host?: string, orgSlug?: string) {
    const org = await this.resolveOrg(host, orgSlug);
    return this.talent.applyPublic(org.slug, dto);
  }

  async requestBooking(dto: PublicBookingDto, host?: string, orgSlug?: string, ip?: string) {
    const org = await this.resolveOrg(host, orgSlug);
    return this.bookings.createPublicRequest(org.slug, dto, ip);
  }

  async subscribeFan(dto: PublicFanSubscriptionDto, host?: string, orgSlug?: string) {
    const org = await this.resolveOrg(host, orgSlug);
    return this.marketing.subscribePublic(org.slug, dto);
  }

  async contact(dto: PublicContactDto, host?: string, orgSlug?: string) {
    if (!dto.consent) throw new BadRequestException('Se requiere consentimiento para enviar el mensaje');
    const org = await this.resolveOrg(host, orgSlug);
    const subject = `[Web] ${dto.subject}`;
    const text = [
      `Nombre: ${dto.name}`,
      `Correo: ${dto.email}`,
      dto.phone ? `Teléfono: ${dto.phone}` : null,
      dto.artistSlug ? `Artista: ${dto.artistSlug}` : null,
      '',
      dto.message,
    ]
      .filter(Boolean)
      .join('\n');

    const to = org.email ?? process.env.MAIL_FROM ?? 'info@hammock.local';
    await this.mail.send(to, subject, text);

    await this.db.insert(notifications).values({
      orgId: org.id,
      type: 'public_contact',
      title: subject,
      body: text.slice(0, 5000),
    });

    return { received: true };
  }

  /** Ingesta anónima de visitas web (primer party). Ignora rutas /admin. */
  async track(
    dto: PublicTrackDto,
    meta: { ip?: string; userAgent?: string },
    host?: string,
    orgSlug?: string,
  ) {
    if (isIgnoredAnalyticsPath(dto.path)) {
      return { tracked: false, reason: 'ignored_path' };
    }
    const org = await this.resolveOrg(host, dto.orgSlug ?? orgSlug);
    let artistId: string | null = null;
    if (dto.artistSlug) {
      const [artist] = await this.db
        .select({ id: artists.id })
        .from(artists)
        .where(and(eq(artists.orgId, org.id), eq(artists.slug, dto.artistSlug)))
        .limit(1);
      artistId = artist?.id ?? null;
    }
    return this.analytics.recordWebEvent({
      orgId: org.id,
      artistId,
      path: dto.path,
      referrer: dto.referrer ?? null,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
  }

  /**
   * Webhook de Stripe: verifica firma, confirma el pedido referenciado por
   * `client_reference_id` y registra una notificación interna una sola vez.
   */
  async handleStripeWebhook(rawBody: Buffer | undefined, signatureHeader: string | undefined) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      throw new ServiceUnavailableException('Webhook de Stripe no configurado');
    }
    if (!rawBody || rawBody.length === 0) {
      throw new BadRequestException('Cuerpo del webhook requerido');
    }
    const verification = verifyStripeSignature(rawBody, signatureHeader, secret);
    if (!verification.valid) {
      throw new BadRequestException(`Firma de Stripe inválida: ${verification.reason}`);
    }
    let event: unknown;
    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestException('Payload de Stripe inválido');
    }
    const eventType =
      event && typeof event === 'object' && typeof (event as { type?: unknown }).type === 'string'
        ? (event as { type: string }).type
        : null;
    const update = extractPaidOrderUpdate(event);
    if (!update) {
      return { received: true, processed: false, type: eventType };
    }

    const [order] = await this.db
      .select()
      .from(orders)
      .where(eq(orders.number, update.orderNumber))
      .limit(1);
    if (!order) {
      return {
        received: true,
        processed: false,
        reason: 'order_not_found',
        orderNumber: update.orderNumber,
        type: update.eventType,
      };
    }
    if (order.status === 'paid' || order.status === 'fulfilled') {
      return {
        received: true,
        processed: false,
        alreadyProcessed: true,
        orderNumber: order.number,
        type: update.eventType,
      };
    }
    if (order.status !== 'pending') {
      return {
        received: true,
        processed: false,
        reason: 'order_not_payable',
        orderNumber: order.number,
        type: update.eventType,
      };
    }

    const updated = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(orders)
        .set({ status: 'paid', paymentReference: update.paymentReference })
        .where(and(eq(orders.id, order.id), eq(orders.status, 'pending')))
        .returning();
      if (!row) return null;
      await tx.insert(notifications).values({
        orgId: row.orgId,
        type: 'order_paid',
        title: `Pago confirmado: pedido ${row.number}`,
        body: `Se confirmó el pago del pedido ${row.number} por ${row.total} ${row.currency}. Referencia de pago: ${update.paymentReference}.`,
      });
      return row;
    });

    if (!updated) {
      return {
        received: true,
        processed: false,
        alreadyProcessed: true,
        orderNumber: order.number,
        type: update.eventType,
      };
    }
    return {
      received: true,
      processed: true,
      orderNumber: updated.number,
      orderStatus: updated.status,
      paymentReference: updated.paymentReference,
      type: update.eventType,
    };
  }
}

