import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  genres,
  organizations,
  talentApplications,
  talentAuditions,
  talentCalls,
  talentCriteria,
  talentEvaluations,
  type Database,
} from '@hammock/db';
import { slugify } from '@hammock/security';
import { DB } from '../database/database.service';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  CreateAuditionDto,
  CreateCallDto,
  CreateEvaluationDto,
  PublicApplicationDto,
  UpdateApplicationStatusDto,
  UpdateCriteriaDto,
} from './talent.dto';
import { TALENT_STATUSES } from './talent.dto';

const TRANSITIONS: Record<string, string[]> = {
  received: ['pending_review', 'in_evaluation', 'on_hold', 'rejected'],
  pending_review: ['in_evaluation', 'on_hold', 'rejected'],
  in_evaluation: ['audition_requested', 'second_evaluation', 'preselected', 'on_hold', 'rejected'],
  audition_requested: ['in_evaluation', 'second_evaluation', 'preselected', 'on_hold', 'rejected'],
  second_evaluation: ['preselected', 'interview', 'on_hold', 'rejected'],
  preselected: ['interview', 'approved', 'on_hold', 'rejected'],
  interview: ['approved', 'negotiating', 'on_hold', 'rejected'],
  approved: ['negotiating', 'contract_pending', 'rejected'],
  negotiating: ['contract_pending', 'on_hold', 'rejected'],
  contract_pending: ['represented', 'on_hold', 'rejected'],
  represented: [],
  rejected: ['on_hold'],
  on_hold: ['pending_review', 'in_evaluation', 'rejected'],
};

@Injectable()
export class TalentService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async listCalls(user: AuthenticatedUser) {
    const rows = await this.db
      .select({
        id: talentCalls.id,
        title: talentCalls.title,
        slug: talentCalls.slug,
        description: talentCalls.description,
        status: talentCalls.status,
        opensAt: talentCalls.opensAt,
        closesAt: talentCalls.closesAt,
        slots: talentCalls.slots,
        city: talentCalls.city,
        country: talentCalls.country,
        genreName: genres.name,
        createdAt: talentCalls.createdAt,
        applicationCount: sql<number>`(select count(*)::int from ${talentApplications} where ${talentApplications.callId} = ${talentCalls.id})`,
      })
      .from(talentCalls)
      .leftJoin(genres, eq(talentCalls.genreId, genres.id))
      .where(eq(talentCalls.orgId, user.orgId))
      .orderBy(desc(talentCalls.createdAt));
    return rows;
  }

  async createCall(user: AuthenticatedUser, dto: CreateCallDto) {
    const opens = new Date(dto.opensAt);
    const closes = new Date(dto.closesAt);
    if (Number.isNaN(opens.getTime()) || Number.isNaN(closes.getTime())) {
      throw new BadRequestException('Fechas inválidas');
    }
    if (closes <= opens) throw new BadRequestException('La fecha de cierre debe ser posterior a la apertura');
    const base = dto.slug ?? slugify(dto.title);
    const [existing] = await this.db
      .select({ id: talentCalls.id })
      .from(talentCalls)
      .where(and(eq(talentCalls.orgId, user.orgId), eq(talentCalls.slug, base)))
      .limit(1);
    if (existing) throw new ConflictException('Ya existe una convocatoria con ese slug');
    const [created] = await this.db
      .insert(talentCalls)
      .values({
        orgId: user.orgId,
        slug: base,
        title: dto.title,
        genreId: dto.genreId,
        description: dto.description,
        requirements: dto.requirements,
        country: dto.country?.toUpperCase(),
        city: dto.city,
        opensAt: opens,
        closesAt: closes,
        slots: dto.slots,
        formConfig: dto.formConfig,
        ownerId: user.userId,
      })
      .returning();
    return created;
  }

  async listApplications(
    user: AuthenticatedUser,
    filters: { status?: string; callId?: string; search?: string; limit?: number },
  ) {
    const conditions = [eq(talentApplications.orgId, user.orgId)];
    if (filters.status) {
      if (!TALENT_STATUSES.includes(filters.status as (typeof TALENT_STATUSES)[number])) {
        throw new BadRequestException('Estado inválido');
      }
      conditions.push(eq(talentApplications.status, filters.status as (typeof TALENT_STATUSES)[number]));
    }
    if (filters.callId) conditions.push(eq(talentApplications.callId, filters.callId));
    if (filters.search) {
      conditions.push(
        or(
          ilike(talentApplications.fullName, `%${filters.search}%`),
          ilike(talentApplications.stageName, `%${filters.search}%`),
          ilike(talentApplications.email, `%${filters.search}%`),
        )!,
      );
    }
    return this.db
      .select({
        id: talentApplications.id,
        fullName: talentApplications.fullName,
        stageName: talentApplications.stageName,
        city: talentApplications.city,
        country: talentApplications.country,
        email: talentApplications.email,
        status: talentApplications.status,
        source: talentApplications.source,
        createdAt: talentApplications.createdAt,
        isMinor: talentApplications.isMinor,
        callTitle: talentCalls.title,
        genreName: genres.name,
        evaluationCount: sql<number>`(select count(*)::int from ${talentEvaluations} where ${talentEvaluations.applicationId} = ${talentApplications.id})`,
        latestScore: sql<number | null>`(select ${talentEvaluations.weightedScore} from ${talentEvaluations} where ${talentEvaluations.applicationId} = ${talentApplications.id} order by ${talentEvaluations.createdAt} desc limit 1)`,
      })
      .from(talentApplications)
      .leftJoin(talentCalls, eq(talentApplications.callId, talentCalls.id))
      .leftJoin(genres, eq(talentApplications.genreId, genres.id))
      .where(and(...conditions))
      .orderBy(desc(talentApplications.createdAt))
      .limit(Math.min(filters.limit ?? 100, 200));
  }

  async getApplication(user: AuthenticatedUser, id: string) {
    const [application] = await this.db
      .select()
      .from(talentApplications)
      .where(and(eq(talentApplications.id, id), eq(talentApplications.orgId, user.orgId)))
      .limit(1);
    if (!application) throw new NotFoundException('Candidatura no encontrada');
    const evaluations = await this.db
      .select()
      .from(talentEvaluations)
      .where(eq(talentEvaluations.applicationId, id))
      .orderBy(desc(talentEvaluations.createdAt));
    const auditions = await this.db
      .select()
      .from(talentAuditions)
      .where(eq(talentAuditions.applicationId, id))
      .orderBy(desc(talentAuditions.scheduledAt));
    const criteria = await this.criteriaFor(user.orgId, application.callId ?? undefined);
    return { ...application, evaluations, auditions, criteria };
  }

  async applyPublic(orgSlug: string, dto: PublicApplicationDto) {
    const [org] = await this.db.select().from(organizations).where(eq(organizations.slug, orgSlug)).limit(1);
    if (!org) throw new NotFoundException('Organización no encontrada');
    return this.createApplication(dto, org.id, 'web');
  }

  async createApplication(dto: PublicApplicationDto, orgId: string, source = 'web') {
    if (!dto.consentData) {
      throw new BadRequestException('Debe autorizar el tratamiento de datos para continuar');
    }
    if (dto.isMinor && (!dto.guardianName || !dto.guardianEmail)) {
      throw new BadRequestException('Para menores de edad se requiere nombre y correo del tutor legal');
    }
    if (dto.callId) {
      const [call] = await this.db
        .select()
        .from(talentCalls)
        .where(and(eq(talentCalls.id, dto.callId), eq(talentCalls.orgId, orgId)))
        .limit(1);
      if (!call) throw new NotFoundException('Convocatoria no encontrada');
      const now = new Date();
      if (call.status !== 'open' || now < call.opensAt || now > call.closesAt) {
        throw new BadRequestException('La convocatoria no está abierta');
      }
    }
    const [created] = await this.db
      .insert(talentApplications)
      .values({
        orgId,
        callId: dto.callId,
        fullName: dto.fullName,
        stageName: dto.stageName,
        birthDate: dto.birthDate,
        isMinor: dto.isMinor ?? false,
        guardianName: dto.guardianName,
        guardianEmail: dto.guardianEmail?.toLowerCase(),
        country: dto.country.toUpperCase(),
        city: dto.city,
        genreId: dto.genreId,
        experienceYears: dto.experienceYears,
        bio: dto.bio,
        repertoire: dto.repertoire,
        influences: dto.influences,
        availability: dto.availability,
        email: dto.email.toLowerCase(),
        phone: dto.phone,
        socialLinks: dto.socialLinks,
        mediaLinks: dto.mediaLinks,
        consentData: dto.consentData,
        consentMarketing: dto.consentMarketing ?? false,
        source,
      })
      .returning({ id: talentApplications.id, status: talentApplications.status, createdAt: talentApplications.createdAt });
    return { id: created!.id, status: created!.status, createdAt: created!.createdAt, received: true };
  }

  async updateStatus(user: AuthenticatedUser, id: string, dto: UpdateApplicationStatusDto) {
    const [application] = await this.db
      .select()
      .from(talentApplications)
      .where(and(eq(talentApplications.id, id), eq(talentApplications.orgId, user.orgId)))
      .limit(1);
    if (!application) throw new NotFoundException('Candidatura no encontrada');
    const allowed = TRANSITIONS[application.status] ?? [];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Transición no permitida: ${application.status} → ${dto.status}. Estados posibles: ${allowed.join(', ') || 'ninguno'}`,
      );
    }
    if (dto.status === 'rejected' && !dto.rejectionReason) {
      throw new BadRequestException('Indique el motivo de rechazo para mantener trazabilidad');
    }
    const [updated] = await this.db
      .update(talentApplications)
      .set({
        status: dto.status,
        rejectionReason: dto.status === 'rejected' ? dto.rejectionReason : null,
        assignedTo: dto.assignedTo ?? application.assignedTo,
        updatedAt: new Date(),
      })
      .where(eq(talentApplications.id, id))
      .returning();
    return updated;
  }

  async createEvaluation(user: AuthenticatedUser, applicationId: string, dto: CreateEvaluationDto) {
    const [application] = await this.db
      .select()
      .from(talentApplications)
      .where(and(eq(talentApplications.id, applicationId), eq(talentApplications.orgId, user.orgId)))
      .limit(1);
    if (!application) throw new NotFoundException('Candidatura no encontrada');

    const criteria = await this.criteriaFor(user.orgId, application.callId ?? undefined);
    if (criteria.length === 0) throw new BadRequestException('No hay criterios configurados');
    const weighted = this.calculateWeightedScore(dto.criteria, criteria);

    const [evaluation] = await this.db
      .insert(talentEvaluations)
      .values({
        orgId: user.orgId,
        applicationId,
        evaluatorId: user.userId,
        criteria: dto.criteria,
        weightedScore: weighted.toFixed(2),
        recommendation: dto.recommendation,
        comments: dto.comments,
      })
      .returning();

    if (application.status === 'received' || application.status === 'pending_review') {
      await this.db
        .update(talentApplications)
        .set({ status: 'in_evaluation', updatedAt: new Date() })
        .where(eq(talentApplications.id, applicationId));
    }
    return evaluation;
  }

  /**
   * Puntuación ponderada 0-100. No decide por sí sola: únicamente resume
   * las puntuaciones introducidas por una persona evaluadora.
   */
  calculateWeightedScore(scores: Record<string, number>, criteria: Array<{ key: string; weight: number; maxScore: number }>) {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const criterion of criteria) {
      const raw = scores[criterion.key];
      if (raw === undefined || raw === null) continue;
      if (!Number.isFinite(raw) || raw < 0 || raw > criterion.maxScore) {
        throw new BadRequestException(
          `Puntuación inválida para ${criterion.key}: debe estar entre 0 y ${criterion.maxScore}`,
        );
      }
      weightedSum += (raw / criterion.maxScore) * criterion.weight;
      totalWeight += criterion.weight;
    }
    if (totalWeight === 0) throw new BadRequestException('Debe evaluar al menos un criterio');
    return Math.round((weightedSum / totalWeight) * 10000) / 100;
  }

  async criteriaFor(orgId: string, callId?: string) {
    const rows = await this.db
      .select()
      .from(talentCriteria)
      .where(
        and(
          eq(talentCriteria.orgId, orgId),
          eq(talentCriteria.isActive, true),
          callId ? or(eq(talentCriteria.callId, callId), isNull(talentCriteria.callId))! : isNull(talentCriteria.callId),
        ),
      )
      .orderBy(desc(talentCriteria.weight));
    if (callId) {
      const callSpecific = rows.filter((r) => r.callId === callId);
      if (callSpecific.length > 0) return callSpecific;
      return rows.filter((r) => r.callId === null);
    }
    return rows;
  }

  async listCriteria(user: AuthenticatedUser) {
    return this.db
      .select()
      .from(talentCriteria)
      .where(eq(talentCriteria.orgId, user.orgId))
      .orderBy(desc(talentCriteria.weight));
  }

  async replaceCriteria(user: AuthenticatedUser, dto: UpdateCriteriaDto) {
    const totalWeight = dto.items.reduce((sum, c) => sum + c.weight, 0);
    if (totalWeight <= 0) throw new BadRequestException('La suma de ponderaciones debe ser mayor que cero');
    await this.db.transaction(async (tx) => {
      await tx
        .delete(talentCriteria)
        .where(
          and(
            eq(talentCriteria.orgId, user.orgId),
            dto.callId ? eq(talentCriteria.callId, dto.callId) : isNull(talentCriteria.callId),
          ),
        );
      await tx.insert(talentCriteria).values(
        dto.items.map((c) => ({
          orgId: user.orgId,
          callId: dto.callId ?? null,
          key: c.key,
          label: c.label,
          weight: c.weight,
          maxScore: c.maxScore ?? 10,
          isActive: c.isActive ?? true,
        })),
      );
    });
    return { updated: true, totalWeight };
  }

  async createAudition(user: AuthenticatedUser, applicationId: string, dto: CreateAuditionDto) {
    const [application] = await this.db
      .select({ id: talentApplications.id, status: talentApplications.status })
      .from(talentApplications)
      .where(and(eq(talentApplications.id, applicationId), eq(talentApplications.orgId, user.orgId)))
      .limit(1);
    if (!application) throw new NotFoundException('Candidatura no encontrada');
    const scheduledAt = new Date(dto.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) throw new BadRequestException('Fecha inválida');
    if (scheduledAt.getTime() < Date.now()) throw new BadRequestException('La audición debe programarse en el futuro');
    if (dto.mode === 'virtual' && !dto.meetingUrl) {
      throw new BadRequestException('Una audición virtual requiere enlace de reunión');
    }
    const [audition] = await this.db
      .insert(talentAuditions)
      .values({
        orgId: user.orgId,
        applicationId,
        scheduledAt,
        mode: dto.mode,
        location: dto.location,
        meetingUrl: dto.meetingUrl,
        evaluatorId: user.userId,
        notes: dto.notes,
      })
      .returning();
    if (application.status === 'in_evaluation' || application.status === 'received' || application.status === 'pending_review') {
      await this.db
        .update(talentApplications)
        .set({ status: 'audition_requested', updatedAt: new Date() })
        .where(eq(talentApplications.id, applicationId));
    }
    return audition;
  }
}





