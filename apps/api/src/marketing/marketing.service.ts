import { BadRequestException, Inject, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { and, desc, eq, inArray, lte } from 'drizzle-orm';
import {
  artists,
  campaigns,
  fanSubscriptions,
  influencers,
  newsletters,
  socialAccounts,
  socialMetrics,
  socialPublicationTargets,
  socialPublications,
  type Database,
  organizations,
} from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import { MailService } from '../common/mail.service';
import { JobsService } from '../common/jobs.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  CreateCampaignDto,
  CreateInfluencerDto,
  CreateNewsletterDto,
  CreatePublicationDto,
  CreateSocialAccountDto,
  CreateSocialMetricDto,
  PublicFanSubscriptionDto,
  UpdateCampaignStatusDto,
} from './marketing.dto';

export interface NewsletterResult {
  delivered: number;
  attempted: number;
}

@Injectable()
export class MarketingService implements OnModuleInit {
  private readonly logger = new Logger(MarketingService.name);

  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
    private readonly mail: MailService,
    private readonly jobs: JobsService,
  ) {}

  onModuleInit() {
    this.jobs.setHandler(async (job) => {
      if (job.kind === 'publish_publication') await this.deliverPublicationInternal(job.orgId, job.publicationId);
      if (job.kind === 'send_newsletter') await this.sendNewsletterInternal(job.orgId, job.newsletterId, job.userId);
    });
  }

  async listCampaigns(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(campaigns.orgId, user.orgId)];
    if (artistId) conditions.push(eq(campaigns.artistId, artistId));
    else if (scoped) conditions.push(inArray(campaigns.artistId, scoped));
    return this.db.select().from(campaigns).where(and(...conditions)).orderBy(desc(campaigns.createdAt));
  }

  async campaignSummary(user: AuthenticatedUser) {
    const rows = await this.listCampaigns(user);
    return {
      total: rows.length,
      active: rows.filter((c) => c.status === 'active').length,
      pendingApproval: rows.filter((c) => c.status === 'pending_approval').length,
      completed: rows.filter((c) => c.status === 'completed').length,
    };
  }

  async createCampaign(user: AuthenticatedUser, dto: CreateCampaignDto) {
    await this.access.assertArtist(user, dto.artistId);
    const [created] = await this.db
      .insert(campaigns)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        name: dto.name,
        objective: dto.objective,
        startDate: dto.startDate,
        endDate: dto.endDate,
        budgetAmount: dto.budgetAmount !== undefined ? String(dto.budgetAmount) : undefined,
        currency: dto.currency?.toUpperCase() ?? 'USD',
        audience: (dto.audience ?? {}) as any,
        territories: dto.territories ?? [],
        channels: dto.channels ?? [],
        status: 'draft',
        ownerId: user.userId,
      })
      .returning();
    return created;
  }

  async updateCampaignStatus(user: AuthenticatedUser, id: string, dto: UpdateCampaignStatusDto) {
    const [row] = await this.db.select().from(campaigns).where(and(eq(campaigns.id, id), eq(campaigns.orgId, user.orgId))).limit(1);
    if (!row) throw new NotFoundException('Campaña no encontrada');
    await this.access.assertArtist(user, row.artistId);
    const [updated] = await this.db.update(campaigns).set({ status: dto.status, updatedAt: new Date() }).where(eq(campaigns.id, id)).returning();
    return updated;
  }

  async approveCampaign(user: AuthenticatedUser, id: string) {
    return this.updateCampaignStatus(user, id, { status: 'active' } as UpdateCampaignStatusDto);
  }

  async listSocialAccounts(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(socialAccounts.orgId, user.orgId)];
    if (artistId) conditions.push(eq(socialAccounts.artistId, artistId));
    else if (scoped) conditions.push(inArray(socialAccounts.artistId, scoped));
    return this.db.select().from(socialAccounts).where(and(...conditions)).orderBy(desc(socialAccounts.createdAt));
  }

  async createSocialAccount(user: AuthenticatedUser, dto: CreateSocialAccountDto) {
    await this.access.assertArtist(user, dto.artistId);
    const [created] = await this.db
      .insert(socialAccounts)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        platform: dto.platform,
        handle: dto.handle,
        profileUrl: dto.profileUrl ?? null,
        followers: dto.followers ?? 0,
        status: 'not_configured',
      })
      .returning();
    return created;
  }

  async listPublications(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(socialPublications.orgId, user.orgId)];
    if (artistId) conditions.push(eq(socialPublications.artistId, artistId));
    else if (scoped) conditions.push(inArray(socialPublications.artistId, scoped));
    const rows = await this.db
      .select()
      .from(socialPublications)
      .where(and(...conditions))
      .orderBy(desc(socialPublications.createdAt));
    if (rows.length === 0) return [];
    const targets = await this.db
      .select({ publicationId: socialPublicationTargets.publicationId, platform: socialPublicationTargets.platform, status: socialPublicationTargets.status })
      .from(socialPublicationTargets)
      .where(inArray(socialPublicationTargets.publicationId, rows.map((row) => row.id)));
    return rows.map((row) => ({
      ...row,
      platforms: targets.filter((t) => t.publicationId === row.id).map((t) => t.platform),
      targets: targets.filter((t) => t.publicationId === row.id),
    }));
  }

  async createPublication(user: AuthenticatedUser, dto: CreatePublicationDto) {
    await this.access.assertArtist(user, dto.artistId);
    const created = await this.db.transaction(async (tx) => {
      const [publication] = await tx
        .insert(socialPublications)
        .values({
          orgId: user.orgId,
          artistId: dto.artistId,
          campaignId: dto.campaignId ?? null,
          title: dto.title,
          baseText: dto.baseText,
          mediaFileIds: dto.mediaFileIds ?? [],
          linkUrl: dto.linkUrl ?? null,
          hashtags: dto.hashtags ?? [],
          scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
          status: 'drafting',
          createdBy: user.userId,
        })
        .returning();
      const platforms = [...new Set(dto.platforms)];
      await tx.insert(socialPublicationTargets).values(
        platforms.map((platform) => ({
          publicationId: publication!.id,
          platform,
          status: 'drafting' as const,
        })),
      );
      return { ...publication!, platforms };
    });
    return created;
  }

  private async setTargetsStatus(publicationId: string, status: 'drafting' | 'pending_approval' | 'approved' | 'scheduled' | 'published') {
    await this.db
      .update(socialPublicationTargets)
      .set({ status })
      .where(eq(socialPublicationTargets.publicationId, publicationId));
  }

  async approvePublication(user: AuthenticatedUser, id: string) {
    const [row] = await this.db.select().from(socialPublications).where(and(eq(socialPublications.id, id), eq(socialPublications.orgId, user.orgId))).limit(1);
    if (!row) throw new NotFoundException('Publicación no encontrada');
    await this.access.assertArtist(user, row.artistId);
    const [updated] = await this.db
      .update(socialPublications)
      .set({ status: 'approved', approvedBy: user.userId, approvedAt: new Date(), updatedAt: new Date() })
      .where(eq(socialPublications.id, id))
      .returning();
    await this.setTargetsStatus(id, 'approved');
    return updated;
  }

  async schedulePublication(user: AuthenticatedUser, id: string, scheduledFor: string) {
    const [row] = await this.db.select().from(socialPublications).where(and(eq(socialPublications.id, id), eq(socialPublications.orgId, user.orgId))).limit(1);
    if (!row) throw new NotFoundException('Publicación no encontrada');
    await this.access.assertArtist(user, row.artistId);
    const when = new Date(scheduledFor);
    if (Number.isNaN(when.getTime())) throw new BadRequestException('Fecha de programación inválida');
    const [updated] = await this.db
      .update(socialPublications)
      .set({ scheduledFor: when, status: 'scheduled', updatedAt: new Date() })
      .where(eq(socialPublications.id, id))
      .returning();
    await this.setTargetsStatus(id, 'scheduled');
    await this.jobs.enqueue('publish-publication', { kind: 'publish_publication', publicationId: id, orgId: user.orgId }, { delay: Math.max(0, when.getTime() - Date.now()) });
    return { ...updated, scheduledJob: true };
  }

  private async deliverPublicationInternal(orgId: string, id: string) {
    const [row] = await this.db.select().from(socialPublications).where(and(eq(socialPublications.id, id), eq(socialPublications.orgId, orgId))).limit(1);
    if (!row) throw new NotFoundException('Publicación no encontrada');
    // No hay integración real de publicación por API de redes en este entorno; se marca como publicada internamente
    // y se deja trazabilidad. La conexión real por proveedor se activa cuando haya credenciales/OAuth verificados.
    const [updated] = await this.db
      .update(socialPublications)
      .set({ status: 'published', updatedAt: new Date() })
      .where(eq(socialPublications.id, id))
      .returning();
    await this.db
      .update(socialPublicationTargets)
      .set({ status: 'published', publishedAt: new Date() })
      .where(eq(socialPublicationTargets.publicationId, id));
    this.logger.log(`Publicación ${id} marcada como publicada (registro interno).`);
    return updated;
  }

  async deliverPublication(user: AuthenticatedUser, id: string) {
    const [row] = await this.db.select().from(socialPublications).where(and(eq(socialPublications.id, id), eq(socialPublications.orgId, user.orgId))).limit(1);
    if (!row) throw new NotFoundException('Publicación no encontrada');
    await this.access.assertArtist(user, (row as any).artistId);
    return this.deliverPublicationInternal(user.orgId, id);
  }

  async runDuePublications() {
    const now = new Date();
    const due = await this.db.select({ id: socialPublications.id, orgId: socialPublications.orgId }).from(socialPublications)
      .where(and(eq(socialPublications.status, 'scheduled'), lte(socialPublications.scheduledFor, now)))
      .limit(50);
    let processed = 0;
    for (const item of due) {
      await this.deliverPublicationInternal(item.orgId, item.id);
      processed += 1;
    }
    return { processed };
  }

  async listInfluencers(user: AuthenticatedUser) {
    return this.db.select().from(influencers).where(eq(influencers.orgId, user.orgId)).orderBy(desc(influencers.createdAt));
  }

  async createInfluencer(user: AuthenticatedUser, dto: CreateInfluencerDto) {
    const [created] = await this.db
      .insert(influencers)
      .values({
        orgId: user.orgId,
        name: dto.name,
        country: dto.country?.toUpperCase() ?? null,
        city: dto.city ?? null,
        niche: dto.niche ?? null,
        followers: dto.followers ?? null,
        engagementRate: dto.engagementRate !== undefined ? String(dto.engagementRate) : null,
        contactEmail: dto.contactEmail?.toLowerCase() ?? null,
        rateAmount: dto.rateAmount !== undefined ? String(dto.rateAmount) : null,
        currency: dto.currency?.toUpperCase() ?? 'USD',
        notes: dto.notes ?? null,
      } as any)
      .returning();
    return created;
  }

  async listMetrics(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(socialMetrics.orgId, user.orgId)];
    if (artistId) conditions.push(eq(socialMetrics.artistId, artistId));
    else if (scoped) conditions.push(inArray(socialMetrics.artistId, scoped));
    return this.db.select().from(socialMetrics).where(and(...conditions)).orderBy(desc(socialMetrics.capturedAt));
  }

  async createMetric(user: AuthenticatedUser, dto: CreateSocialMetricDto) {
    await this.access.assertArtist(user, dto.artistId);
    const [created] = await this.db
      .insert(socialMetrics)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        platform: dto.platform,
        metricKey: dto.metricKey,
        value: String(dto.value),
        kind: dto.kind ?? 'organic',
        source: 'manual',
        periodStart: new Date(dto.periodStart),
        periodEnd: new Date(dto.periodEnd),
      } as any)
      .returning();
    return created;
  }

  async listFans(user: AuthenticatedUser, artistId?: string) {
    const conditions = [eq(fanSubscriptions.orgId, user.orgId)];
    if (artistId) conditions.push(eq(fanSubscriptions.artistId, artistId));
    return this.db.select().from(fanSubscriptions).where(and(...conditions)).orderBy(desc(fanSubscriptions.createdAt));
  }

  async listNewsletters(user: AuthenticatedUser) {
    return this.db.select().from(newsletters).where(eq(newsletters.orgId, user.orgId)).orderBy(desc(newsletters.createdAt));
  }

  async createNewsletter(user: AuthenticatedUser, dto: CreateNewsletterDto) {
    if (dto.artistId) await this.access.assertArtist(user, dto.artistId);
    const [created] = await this.db
      .insert(newsletters)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId ?? null,
        subject: dto.subject,
        body: dto.body,
        status: dto.scheduledFor ? 'scheduled' : 'draft',
        scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
      } as any)
      .returning();
    if (dto.scheduledFor) {
      await this.jobs.enqueue('send-newsletter', { kind: 'send_newsletter', newsletterId: (created as any).id, orgId: user.orgId, userId: user.userId }, { delay: Math.max(0, new Date(dto.scheduledFor).getTime() - Date.now()) });
    }
    return created;
  }

  private async sendNewsletterInternal(orgId: string, id: string, _userId: string): Promise<NewsletterResult & { id: string; status: string }> {
    const [newsletter] = await this.db.select().from(newsletters).where(and(eq(newsletters.id, id), eq(newsletters.orgId, orgId))).limit(1);
    if (!newsletter) throw new NotFoundException('Newsletter no encontrada');

    const conditions = [eq(fanSubscriptions.orgId, orgId), eq(fanSubscriptions.status, 'active')];
    if ((newsletter as any).artistId) conditions.push(eq(fanSubscriptions.artistId, (newsletter as any).artistId));
    const recipients = await this.db.select({ email: fanSubscriptions.email }).from(fanSubscriptions).where(and(...conditions));

    if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
      this.logger.warn('SMTP no configurado: no es posible enviar el newsletter. Configure SMTP_HOST para habilitar envíos reales.');
    }

    let delivered = 0;
    for (const recipient of recipients) {
      const result = await this.mail.send(recipient.email, newsletter.subject, (newsletter as any).body ?? '');
      if (result.delivered) delivered += 1;
    }

    const [updated] = await this.db
      .update(newsletters)
      .set({ sentAt: new Date(), status: delivered > 0 ? 'sent' : 'draft', recipientCount: delivered } as any)
      .where(eq(newsletters.id, id))
      .returning();

    return { id, status: (updated as any)?.status ?? 'draft', attempted: recipients.length, delivered };
  }

  async sendNewsletter(user: AuthenticatedUser, id: string): Promise<NewsletterResult & { id: string; status: string }> {
    const [newsletter] = await this.db.select().from(newsletters).where(and(eq(newsletters.id, id), eq(newsletters.orgId, user.orgId))).limit(1);
    if (!newsletter) throw new NotFoundException('Newsletter no encontrada');
    if ((newsletter as any).artistId) await this.access.assertArtist(user, (newsletter as any).artistId);
    return this.sendNewsletterInternal(user.orgId, id, user.userId);
  }

  async subscribePublic(orgSlug: string, dto: PublicFanSubscriptionDto) {
    const [org] = await this.db.select().from(organizations).where(eq(organizations.slug, orgSlug)).limit(1);
    if (!org) throw new NotFoundException('Organización no encontrada');
    const [artist] = await this.db
      .select()
      .from(artists)
      .where(and(eq(artists.orgId, org.id), eq(artists.slug, dto.artistSlug)))
      .limit(1);
    if (!artist) throw new NotFoundException('Artista no encontrado');
    if (!dto.consent) throw new BadRequestException('Se requiere consentimiento');

    const [existing] = await this.db
      .select()
      .from(fanSubscriptions)
      .where(and(eq(fanSubscriptions.orgId, artist.orgId), eq(fanSubscriptions.artistId, artist.id), eq(fanSubscriptions.email, dto.email.toLowerCase())))
      .limit(1);
    if (existing) {
      const [updated] = await this.db
        .update(fanSubscriptions)
        .set({ status: 'active', name: dto.name ?? (existing as any).name, consentAt: new Date(), unsubscribedAt: null } as any)
        .where(eq(fanSubscriptions.id, (existing as any).id))
        .returning();
      return { subscribed: true, id: (updated as any).id };
    }

    const [created] = await this.db
      .insert(fanSubscriptions)
      .values({
        orgId: artist.orgId,
        artistId: artist.id,
        email: dto.email.toLowerCase(),
        name: dto.name ?? null,
        country: dto.country?.toUpperCase() ?? null,
        status: 'active',
        consentSource: 'web',
        consentAt: new Date(),
      } as any)
      .returning();
    return { subscribed: true, id: (created as any).id };
  }
}
