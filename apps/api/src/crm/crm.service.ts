import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { artists, contacts, opportunities, venues, type Database } from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  CreateContactDto,
  CreateOpportunityDto,
  CreateVenueDto,
  UpdateContactDto,
  UpdateOpportunityDto,
} from './crm.dto';

@Injectable()
export class CrmService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
  ) {}

  async listContacts(user: AuthenticatedUser, search?: string) {
    const conditions = [eq(contacts.orgId, user.orgId)];
    if (search) {
      conditions.push(
        or(ilike(contacts.name, `%${search}%`), ilike(contacts.company, `%${search}%`), ilike(contacts.email, `%${search}%`))!,
      );
    }
    return this.db
      .select()
      .from(contacts)
      .where(and(...conditions))
      .orderBy(desc(contacts.createdAt))
      .limit(300);
  }

  async createContact(user: AuthenticatedUser, dto: CreateContactDto) {
    const [created] = await this.db
      .insert(contacts)
      .values({
        orgId: user.orgId,
        type: dto.type ?? 'empresario',
        name: dto.name,
        company: dto.company,
        taxId: dto.taxId,
        email: dto.email?.toLowerCase(),
        phone: dto.phone,
        country: dto.country?.toUpperCase(),
        city: dto.city,
        address: dto.address,
        tags: dto.tags,
        notes: dto.notes,
        ownerId: user.userId,
      })
      .returning();
    return created;
  }

  async updateContact(user: AuthenticatedUser, id: string, dto: UpdateContactDto) {
    const [contact] = await this.db
      .select({ id: contacts.id })
      .from(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.orgId, user.orgId)))
      .limit(1);
    if (!contact) throw new NotFoundException('Contacto no encontrado');
    const patch: Partial<typeof contacts.$inferInsert> = { updatedAt: new Date() };
    for (const key of ['name', 'company', 'phone', 'city', 'tags', 'notes'] as const) {
      const value = dto[key];
      if (value !== undefined) (patch as Record<string, unknown>)[key] = value;
    }
    if (dto.email) patch.email = dto.email.toLowerCase();
    const [updated] = await this.db.update(contacts).set(patch).where(eq(contacts.id, id)).returning();
    return updated;
  }

  async contactDetail(user: AuthenticatedUser, id: string) {
    const [contact] = await this.db
      .select()
      .from(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.orgId, user.orgId)))
      .limit(1);
    if (!contact) throw new NotFoundException('Contacto no encontrado');
    const opps = await this.db.select().from(opportunities).where(eq(opportunities.contactId, id));
    return { ...contact, opportunities: opps };
  }

  async listOpportunities(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    const conditions = [eq(opportunities.orgId, user.orgId)];
    if (artistId) conditions.push(eq(opportunities.artistId, artistId));
    if (scoped && scoped.length > 0 && !artistId) {
      conditions.push(or(inArray(opportunities.artistId, scoped), isNull(opportunities.artistId))!);
    }
    return this.db
      .select({
        id: opportunities.id,
        title: opportunities.title,
        stage: opportunities.stage,
        valueAmount: opportunities.valueAmount,
        currency: opportunities.currency,
        probability: opportunities.probability,
        expectedCloseDate: opportunities.expectedCloseDate,
        artistName: artists.stageName,
        contactName: contacts.name,
        contactId: opportunities.contactId,
        createdAt: opportunities.createdAt,
      })
      .from(opportunities)
      .leftJoin(artists, eq(opportunities.artistId, artists.id))
      .leftJoin(contacts, eq(opportunities.contactId, contacts.id))
      .where(and(...conditions))
      .orderBy(desc(opportunities.createdAt));
  }

  async createOpportunity(user: AuthenticatedUser, dto: CreateOpportunityDto) {
    if (dto.artistId) await this.access.assertArtist(user, dto.artistId);
    if (dto.contactId) {
      const [contact] = await this.db
        .select({ id: contacts.id })
        .from(contacts)
        .where(and(eq(contacts.id, dto.contactId), eq(contacts.orgId, user.orgId)))
        .limit(1);
      if (!contact) throw new BadRequestException('Contacto inválido');
    }
    const [created] = await this.db
      .insert(opportunities)
      .values({
        orgId: user.orgId,
        contactId: dto.contactId,
        artistId: dto.artistId,
        title: dto.title,
        stage: dto.stage,
        valueAmount: dto.valueAmount?.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? 'USD',
        probability: dto.probability ?? 20,
        expectedCloseDate: dto.expectedCloseDate,
        notes: dto.notes,
        ownerId: user.userId,
      })
      .returning();
    return created;
  }

  async updateOpportunity(user: AuthenticatedUser, id: string, dto: UpdateOpportunityDto) {
    const [opp] = await this.db
      .select()
      .from(opportunities)
      .where(and(eq(opportunities.id, id), eq(opportunities.orgId, user.orgId)))
      .limit(1);
    if (!opp) throw new NotFoundException('Oportunidad no encontrada');
    if (opp.artistId) await this.access.assertArtist(user, opp.artistId);
    const patch: Partial<typeof opportunities.$inferInsert> = { updatedAt: new Date() };
    if (dto.stage) patch.stage = dto.stage;
    if (dto.probability !== undefined) patch.probability = dto.probability;
    if (dto.notes !== undefined) patch.notes = dto.notes;
    if (dto.valueAmount !== undefined) patch.valueAmount = dto.valueAmount.toFixed(2);
    const [updated] = await this.db.update(opportunities).set(patch).where(eq(opportunities.id, id)).returning();
    return updated;
  }

  async pipeline(user: AuthenticatedUser) {
    const rows = await this.listOpportunities(user);
    const stages = ['nuevo', 'contactado', 'propuesta', 'negociacion', 'ganado', 'perdido'];
    return stages.map((stage) => {
      const items = rows.filter((r) => r.stage === stage);
      const value = items.reduce((sum, item) => sum + Number(item.valueAmount ?? 0), 0);
      return { stage, count: items.length, value: Math.round(value * 100) / 100, items };
    });
  }

  async listVenues(user: AuthenticatedUser) {
    return this.db.select().from(venues).where(eq(venues.orgId, user.orgId)).orderBy(venues.name);
  }

  async createVenue(user: AuthenticatedUser, dto: CreateVenueDto) {
    const [created] = await this.db
      .insert(venues)
      .values({
        orgId: user.orgId,
        name: dto.name,
        country: dto.country?.toUpperCase(),
        city: dto.city,
        address: dto.address,
        capacity: dto.capacity,
        contactName: dto.contactName,
        contactPhone: dto.contactPhone,
      })
      .returning();
    return created;
  }
}
