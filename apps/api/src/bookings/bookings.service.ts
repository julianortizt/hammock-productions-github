import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import {
  artists,
  bookings,
  contacts,
  events,
  logistics,
  organizations,
  quotations,
  users,
  type Database,
} from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import { FilesService } from '../files/files.service';
import { MailService } from '../common/mail.service';
import type { AuthenticatedUser } from '../common/auth.types';
import { renderQuotePdf } from './quote-pdf';
import type {
  CreateBookingDto,
  CreateLogisticsDto,
  CreateQuoteDto,
  PublicBookingDto,
  UpdateBookingStatusDto,
} from './bookings.dto';

const TRANSITIONS: Record<string, string[]> = {
  received: ['pending', 'evaluating', 'cancelled'],
  pending: ['evaluating', 'quote_sent', 'cancelled'],
  evaluating: ['quote_sent', 'negotiating', 'cancelled'],
  quote_sent: ['negotiating', 'approved', 'cancelled'],
  negotiating: ['approved', 'quote_sent', 'cancelled'],
  approved: ['contract_pending', 'deposit_pending', 'cancelled'],
  contract_pending: ['deposit_pending', 'confirmed', 'cancelled'],
  deposit_pending: ['confirmed', 'cancelled'],
  confirmed: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const DEFAULT_ORG_SLUG = 'cumbre';

@Injectable()
export class BookingsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
    private readonly files: FilesService,
    private readonly mail: MailService,
  ) {}

  async list(user: AuthenticatedUser, filters: { status?: string; artistId?: string }) {
    const scoped = this.access.artistFilter(user);
    if (filters.artistId) await this.access.assertArtist(user, filters.artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(bookings.orgId, user.orgId)];
    if (filters.artistId) conditions.push(eq(bookings.artistId, filters.artistId));
    else if (scoped) conditions.push(inArray(bookings.artistId, scoped));
    if (filters.status) conditions.push(eq(bookings.status, filters.status as typeof bookings.status.enumValues[number]));
    return this.db
      .select({
        id: bookings.id,
        eventName: bookings.eventName,
        eventType: bookings.eventType,
        eventDate: bookings.eventDate,
        city: bookings.city,
        country: bookings.country,
        status: bookings.status,
        budgetAmount: bookings.budgetAmount,
        currency: bookings.currency,
        artistId: bookings.artistId,
        artistName: artists.stageName,
        createdAt: bookings.createdAt,
      })
      .from(bookings)
      .innerJoin(artists, eq(bookings.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(desc(bookings.eventDate));
  }

  async get(user: AuthenticatedUser, id: string) {
    const [booking] = await this.db
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, id), eq(bookings.orgId, user.orgId)))
      .limit(1);
    if (!booking) throw new NotFoundException('Contratación no encontrada');
    await this.access.assertArtist(user, booking.artistId);
    const quotes = await this.db
      .select()
      .from(quotations)
      .where(eq(quotations.bookingId, id))
      .orderBy(desc(quotations.issuedAt));
    const logisticsRows = await this.db.select().from(logistics).where(eq(logistics.bookingId, id));
    const [contact] = booking.contactId
      ? await this.db.select().from(contacts).where(eq(contacts.id, booking.contactId)).limit(1)
      : [];
    const [artist] = await this.db.select().from(artists).where(eq(artists.id, booking.artistId)).limit(1);
    const eventRows = await this.db.select().from(events).where(eq(events.bookingId, id));
    return {
      ...booking,
      artist: artist ? { id: artist.id, stageName: artist.stageName, slug: artist.slug } : null,
      contact,
      quotes,
      logistics: logisticsRows,
      events: eventRows,
    };
  }

  async create(user: AuthenticatedUser, dto: CreateBookingDto) {
    await this.access.assertArtist(user, dto.artistId);
    this.assertEventDate(dto.eventDate);
    let contactId = dto.contactId;
    if (contactId) {
      const [contact] = await this.db
        .select({ id: contacts.id })
        .from(contacts)
        .where(and(eq(contacts.id, contactId), eq(contacts.orgId, user.orgId)))
        .limit(1);
      if (!contact) throw new BadRequestException('Contacto inválido');
    }
    const [created] = await this.db
      .insert(bookings)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        contactId,
        eventName: dto.eventName,
        eventType: dto.eventType,
        eventDate: dto.eventDate,
        startTime: dto.startTime,
        endTime: dto.endTime,
        venueName: dto.venueName,
        city: dto.city,
        country: dto.country.toUpperCase(),
        capacity: dto.capacity,
        audienceType: dto.audienceType,
        budgetAmount: dto.budgetAmount?.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? 'USE',
        services: dto.services,
        technicalRequirements: dto.technicalRequirements,
        notes: dto.notes,
        ownerId: user.userId,
        source: 'internal',
      })
      .returning();
    return created;
  }

  /** Solicitud pública desde el sitio del artista. No expone datos internos. */
  async createPublicRequest(orgSlug: string, dto: PublicBookingDto, ip?: string) {
    return this.createPublic(orgSlug, dto, ip);
  }

  async createPublic(orgSlug: string, dto: PublicBookingDto, ip?: string) {
    const slug = orgSlug || DEFAULT_ORG_SLUG;
    const [org] = await this.db.select().from(organizations).where(eq(organizations.slug, slug)).limit(1);
    if (!org || org.status !== 'active') throw new NotFoundException('Organización no encontrada');
    const [artist] = await this.db
      .select()
      .from(artists)
      .where(and(eq(artists.orgId, org.id), eq(artists.slug, dto.artistSlug), eq(artists.status, 'active')))
      .limit(1);
    if (!artist) throw new NotFoundException('Artista no encontrado o no disponible para contratación');
    this.assertEventDate(dto.eventDate);
    if (dto.eventDate < new Date().toISOString().slice(0, 10)) {
      throw new BadRequestException('La fecha del evento no puede estar en el pasado');
    }

    const email = dto.contactEmail.toLowerCase();
    let [contact] = await this.db
      .select()
      .from(contacts)
      .where(and(eq(contacts.orgId, org.id), eq(contacts.email, email)))
      .limit(1);
    if (!contact) {
      [contact] = await this.db
        .insert(contacts)
        .values({
          orgId: org.id,
          type: 'cliente',
          name: dto.contactName,
          company: dto.company,
          email,
          phone: dto.contactPhone,
          country: dto.country.toUpperCase(),
          city: dto.city,
          address: dto.address,
          taxId: dto.taxId,
          tags: ['booking-web'],
        })
        .returning();
    }

    const [created] = await this.db
      .insert(bookings)
      .values({
        orgId: org.id,
        artistId: artist.id,
        contactId: contact!.id,
        eventName: dto.eventName,
        eventType: dto.eventType,
        eventDate: dto.eventDate,
        startTime: dto.startTime,
        endTime: dto.endTime,
        venueName: dto.venueName,
        city: dto.city,
        country: dto.country.toUpperCase(),
        capacity: dto.capacity,
        audienceType: dto.audienceType,
        budgetAmount: dto.budgetAmount?.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? 'USE',
        services: dto.services,
        technicalRequirements: dto.technicalRequirements,
        notes: dto.notes,
        source: 'web',
      })
      .returning();

    await this.mail.send(
      email,
      `Recibimos su solicitud de contratación — ${artist.stageName}`,
      `Hola ${dto.contactName},\n\nRegistramos su solicitud para "${dto.eventName}" el ${dto.eventDate} en ${dto.city}.\nNúmero de radicado: ${created!.id}\n\nEl equipo de contrataciones revisará la disponibilidad y responderá con una cotización. Este mensaje no constituye una confirmación del evento.\n\nHammock Productions`,
    );
    return {
      received: true,
      reference: created!.id,
      message: 'Solicitud recibida. El equipo de contrataciones se pondrá en contacto.',
      ipRecorded: Boolean(ip),
    };
  }

  async updateStatus(user: AuthenticatedUser, id: string, dto: UpdateBookingStatusDto) {
    const booking = await this.get(user, id);
    const allowed = TRANSITIONS[booking.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Transición no permitida: ${booking.status} → ${dto.status}. Posibles: ${allowed.join(', ') || 'ninguna'}`,
      );
    }
    if (dto.status === 'confirmed') {
      const [quote] = await this.db
        .select({ id: quotations.id })
        .from(quotations)
        .where(and(eq(quotations.bookingId, id), eq(quotations.status, 'accepted')))
        .limit(1);
      if (!quote) throw new BadRequestException('No se puede confirmar sin una cotización aceptada');
    }
    const patch: Partial<typeof bookings.$inferInsert> = {
      status: dto.status,
      updatedAt: new Date(),
    };
    if (dto.notes) patch.notes = `${booking.notes ? booking.notes + '\n\n' : ''}${dto.notes}`;
    if (dto.status === 'confirmed') patch.confirmedAt = new Date();
    const [updated] = await this.db.update(bookings).set(patch).where(eq(bookings.id, id)).returning();

    if (dto.status === 'confirmed') {
      const existing = await this.db.select({ id: events.id }).from(events).where(eq(events.bookingId, id)).limit(1);
      if (existing.length === 0) {
        await this.db.insert(events).values({
          orgId: user.orgId,
          artistId: booking.artistId,
          bookingId: id,
          title: booking.eventName,
          startsAt: new Date(`${booking.eventDate}T${booking.startTime ?? '20:00'}:00`),
          city: booking.city,
          country: booking.country,
          status: 'scheduled',
        });
      }
    }
    return updated;
  }

  async createQuote(user: AuthenticatedUser, bookingId: string, dto: CreateQuoteDto) {
    const booking = await this.get(user, bookingId);
    if (!['received', 'pending', 'evaluating', 'quote_sent', 'negotiating'].includes(booking.status)) {
      throw new BadRequestException(`No se puede cotizar una contratación en estado ${booking.status}`);
    }
    if (dto.lineItems.length === 0) throw new BadRequestException('La cotización requiere al menos un concepto');
    const subtotal = dto.lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const taxPercent = dto.taxPercent ?? 0;
    const taxes = Math.round(subtotal * (taxPercent / 100) * 100) / 100;
    const total = Math.round((subtotal + taxes) * 100) / 100;
    const currency = (dto.currency ?? booking.currency).toUpperCase();

    const [org] = await this.db.select().from(organizations).where(eq(organizations.id, user.orgId)).limit(1);
    const [artist] = await this.db.select().from(artists).where(eq(artists.id, booking.artistId)).limit(1);
    const contact = booking.contact;
    const [countRow] = await this.db
      .select({ value: count() })
      .from(quotations)
      .where(eq(quotations.orgId, user.orgId));
    const sequence = Number(countRow?.value ?? 0) + 1;
    const number = `COT-${new Date().getFullYear()}-${String(sequence).padStart(4, '0')}`;

    const pdf = await renderQuotePdf({
      number,
      issuedAt: new Date(),
      validUntil: dto.validUntil,
      currency,
      lineItems: dto.lineItems,
      subtotal,
      taxPercent,
      taxes,
      total,
      terms: dto.terms,
      organizationName: org?.legalName ?? org?.name ?? 'Hammock Productions',
      organizationTaxId: org?.taxId,
      organizationEmail: org?.email,
      artistName: artist?.stageName ?? '',
      eventName: booking.eventName,
      eventDate: booking.eventDate,
      clientName: contact?.name ?? 'Cliente',
      clientCompany: contact?.company,
      clientEmail: contact?.email,
    });

    const fileRecord = await this.files.createFromBuffer(
      user,
      pdf,
      `${number}.pdf`,
      'application/pdf',
      'quotation',
      bookingId,
    );

    let created: typeof quotations.$inferSelect | undefined;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        [created] = await this.db
          .insert(quotations)
          .values({
            orgId: user.orgId,
            bookingId,
            number,
            validUntil: dto.validUntil,
            currency,
            lineItems: dto.lineItems as unknown as Array<Record<string, unknown>>,
            subtotal: subtotal.toFixed(2),
            taxes: taxes.toFixed(2),
            total: total.toFixed(2),
            terms: dto.terms,
            pdfFileId: fileRecord.id,
            createdBy: user.userId,
          })
          .returning();
        break;
      } catch (error) {
        if (attempt === 2) throw error;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    if (!created) throw new ConflictException('No se pudo generar un número de cotización único');
    if (['received', 'pending', 'evaluating'].includes(booking.status)) {
      await this.db.update(bookings).set({ status: 'quote_sent', updatedAt: new Date() }).where(eq(bookings.id, bookingId));
    }
    return { ...created, pdfFileId: fileRecord.id };
  }

  async acceptQuote(user: AuthenticatedUser, bookingId: string, quoteId: string) {
    const booking = await this.get(user, bookingId);
    if (!['quote_sent', 'negotiating'].includes(booking.status)) {
      throw new BadRequestException(`No se puede aceptar una cotización en estado ${booking.status}`);
    }
    const [quote] = await this.db
      .select()
      .from(quotations)
      .where(and(eq(quotations.id, quoteId), eq(quotations.bookingId, bookingId), eq(quotations.orgId, user.orgId)))
      .limit(1);
    if (!quote) throw new NotFoundException('Cotización no encontrada');
    if (quote.status === 'accepted') return quote;
    await this.db
      .update(quotations)
      .set({ status: 'accepted' })
      .where(and(eq(quotations.bookingId, bookingId), eq(quotations.status, 'issued')));
    const [updated] = await this.db
      .update(quotations)
      .set({ status: 'accepted' })
      .where(eq(quotations.id, quoteId))
      .returning();
    await this.db.update(bookings).set({ status: 'approved', updatedAt: new Date() }).where(eq(bookings.id, bookingId));
    return updated;
  }

  async getQuoteFile(user: AuthenticatedUser, bookingId: string, quoteId: string) {
    await this.get(user, bookingId);
    const [quote] = await this.db
      .select()
      .from(quotations)
      .where(and(eq(quotations.id, quoteId), eq(quotations.bookingId, bookingId), eq(quotations.orgId, user.orgId)))
      .limit(1);
    if (!quote) throw new NotFoundException('Cotización no encontrada');
    if (!quote.pdfFileId) throw new NotFoundException('La cotización no tiene PDF');
    return this.files.getRecord(user, quote.pdfFileId);
  }

  async getLatestQuoteFile(user: AuthenticatedUser, bookingId: string) {
    await this.get(user, bookingId);
    const [quote] = await this.db
      .select()
      .from(quotations)
      .where(and(eq(quotations.bookingId, bookingId), eq(quotations.orgId, user.orgId)))
      .orderBy(desc(quotations.issuedAt))
      .limit(1);
    if (!quote) throw new NotFoundException('Esta contratación no tiene cotizaciones');
    if (!quote.pdfFileId) throw new NotFoundException('La cotización no tiene PDF');
    return this.files.getRecord(user, quote.pdfFileId);
  }

  async streamFile(user: AuthenticatedUser, fileId: string, res: import('express').Response) {
    return this.files.download(user, fileId, res);
  }

  async addLogistics(user: AuthenticatedUser, bookingId: string, dto: CreateLogisticsDto) {
    await this.get(user, bookingId);
    const [created] = await this.db
      .insert(logistics)
      .values({
        orgId: user.orgId,
        bookingId,
        type: dto.type,
        provider: dto.provider,
        details: dto.details,
        costAmount: dto.costAmount?.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? 'USE',
        responsibleId: dto.responsibleId,
      })
      .returning();
    return created;
  }

  async listEvents(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(events.orgId, user.orgId)];
    if (artistId) conditions.push(eq(events.artistId, artistId));
    else if (scoped) conditions.push(inArray(events.artistId, scoped));
    return this.db
      .select({
        id: events.id,
        title: events.title,
        startsAt: events.startsAt,
        city: events.city,
        country: events.country,
        status: events.status,
        artistName: artists.stageName,
      })
      .from(events)
      .innerJoin(artists, eq(events.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(asc(events.startsAt));
  }

  async upcomingPublicEvents(orgSlug: string, artistSlug: string) {
    const [org] = await this.db.select().from(organizations).where(eq(organizations.slug, orgSlug || DEFAULT_ORG_SLUG)).limit(1);
    if (!org) return [];
    const [artist] = await this.db
      .select({ id: artists.id })
      .from(artists)
      .where(and(eq(artists.orgId, org.id), eq(artists.slug, artistSlug)))
      .limit(1);
    if (!artist) return [];
    return this.db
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
  }

  private assertEventDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(new Date(value).getTime())) {
      throw new BadRequestException('Fecha de evento inválida');
    }
  }
}



