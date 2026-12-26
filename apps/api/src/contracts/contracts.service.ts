import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  artists,
  bookings,
  contractSignatures,
  contractTemplates,
  contracts,
  organizations,
  type Database,
} from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import { FilesService } from '../files/files.service';
import { MailService } from '../common/mail.service';
import type { AuthenticatedUser } from '../common/auth.types';
import { renderContractPdf } from './contract-pdf';
import type {
  CreateContractDto,
  CreateTemplateDto,
  LegalReviewDto,
  PreviewContractDto,
  SignContractDto,
  UpdateContractDto,
} from './contracts.dto';

const TRANSITIONS: Record<string, string[]> = {
  draft: ['pending_review', 'terminated'],
  pending_review: ['pending_signature', 'draft', 'terminated'],
  pending_signature: ['signed', 'pending_review', 'terminated'],
  signed: ['active', 'terminated'],
  active: ['expired', 'terminated'],
  expired: [],
  terminated: [],
};

@Injectable()
export class ContractsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
    private readonly files: FilesService,
    private readonly mail: MailService,
  ) {}

  async listTemplates(user: AuthenticatedUser) {
    return this.db
      .select()
      .from(contractTemplates)
      .where(or(eq(contractTemplates.isSystem, true), eq(contractTemplates.orgId, user.orgId)))
      .orderBy(contractTemplates.name);
  }

  async createTemplate(user: AuthenticatedUser, dto: CreateTemplateDto) {
    const [existing] = await this.db
      .select({ id: contractTemplates.id })
      .from(contractTemplates)
      .where(and(eq(contractTemplates.orgId, user.orgId), eq(contractTemplates.key, dto.key)))
      .limit(1);
    if (existing) throw new ConflictException('Ya existe una plantilla con esa clave');
    const [created] = await this.db
      .insert(contractTemplates)
      .values({
        orgId: user.orgId,
        key: dto.key,
        name: dto.name,
        type: dto.type,
        jurisdiction: dto.jurisdiction ?? 'CO',
        body: dto.body,
        variables: dto.variables,
        legalReviewRequired: dto.legalReviewRequired ?? true,
      })
      .returning();
    return created;
  }

  async list(user: AuthenticatedUser, filters: { status?: string; artistId?: string }) {
    const scoped = this.access.artistFilter(user);
    if (filters.artistId) await this.access.assertArtist(user, filters.artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(contracts.orgId, user.orgId)];
    if (filters.artistId) conditions.push(eq(contracts.artistId, filters.artistId));
    else if (scoped) conditions.push(inArray(contracts.artistId, scoped));
    if (filters.status) conditions.push(eq(contracts.status, filters.status as typeof contracts.status.enumValues[number]));
    return this.db
      .select({
        id: contracts.id,
        title: contracts.title,
        type: contracts.type,
        status: contracts.status,
        counterpartyName: contracts.counterpartyName,
        startDate: contracts.startDate,
        endDate: contracts.endDate,
        signedAt: contracts.signedAt,
        artistName: artists.stageName,
        artistId: contracts.artistId,
        createdAt: contracts.createdAt,
      })
      .from(contracts)
      .leftJoin(artists, eq(contracts.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(desc(contracts.createdAt));
  }

  async get(user: AuthenticatedUser, id: string) {
    const [contract] = await this.db
      .select()
      .from(contracts)
      .where(and(eq(contracts.id, id), eq(contracts.orgId, user.orgId)))
      .limit(1);
    if (!contract) throw new NotFoundException('Contrato no encontrado');
    if (contract.artistId) await this.access.assertArtist(user, contract.artistId);
    const signatures = await this.db
      .select()
      .from(contractSignatures)
      .where(eq(contractSignatures.contractId, id))
      .orderBy(desc(contractSignatures.signedAt));
    const [template] = contract.templateId
      ? await this.db.select().from(contractTemplates).where(eq(contractTemplates.id, contract.templateId)).limit(1)
      : [];
    const [artist] = contract.artistId
      ? await this.db
          .select({ stageName: artists.stageName, legalName: artists.legalName, slug: artists.slug })
          .from(artists)
          .where(eq(artists.id, contract.artistId))
          .limit(1)
      : [];
    return { ...contract, artistName: artist?.stageName ?? null, artistLegalName: artist?.legalName ?? null, signatures, template };
  }

  private async resolveTemplate(user: AuthenticatedUser, templateId: string) {
    const [template] = await this.db
      .select()
      .from(contractTemplates)
      .where(
        and(
          eq(contractTemplates.id, templateId),
          or(eq(contractTemplates.isSystem, true), eq(contractTemplates.orgId, user.orgId)),
        ),
      )
      .limit(1);
    if (!template) throw new BadRequestException('Plantilla de contrato inválida');
    return template;
  }

  async preview(user: AuthenticatedUser, dto: PreviewContractDto) {
    if (!dto.templateId) {
      throw new BadRequestException('Selecciona una plantilla para generar la vista previa');
    }
    const template = await this.resolveTemplate(user, dto.templateId);
    const variables: Record<string, string> = { ...(dto.variables ?? {}) };
    const fallback: Record<string, string | undefined> = {
      counterpartyName: dto.counterpartyName,
      startDate: dto.startDate,
      endDate: dto.endDate,
      territory: dto.territory,
      title: dto.title,
    };
    for (const [key, value] of Object.entries(fallback)) {
      if (value !== undefined && !variables[key]) variables[key] = value;
    }
    // En la vista previa las variables vacías se muestran como espacios para
    // rellenar; al guardar el contrato sí se exigen todas las obligatorias.
    const body = template.body.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, key: string) => variables[key] ?? `[${key}]`);
    return {
      renderedBody: body,
      templateId: template.id,
      templateName: template.name,
      jurisdiction: template.jurisdiction,
      type: template.type,
      variables: template.variables ?? [],
    };
  }

  async create(user: AuthenticatedUser, dto: CreateContractDto) {
    if (dto.artistId) await this.access.assertArtist(user, dto.artistId);
    let template: typeof contractTemplates.$inferSelect | undefined;
    if (dto.templateId) {
      [template] = await this.db
        .select()
        .from(contractTemplates)
        .where(
          and(
            eq(contractTemplates.id, dto.templateId),
            or(eq(contractTemplates.isSystem, true), eq(contractTemplates.orgId, user.orgId)),
          ),
        )
        .limit(1);
      if (!template) throw new BadRequestException('Plantilla de contrato inválida');
    }
    if (dto.bookingId) {
      const [booking] = await this.db
        .select({ id: bookings.id, artistId: bookings.artistId })
        .from(bookings)
        .where(and(eq(bookings.id, dto.bookingId), eq(bookings.orgId, user.orgId)))
        .limit(1);
      if (!booking) throw new BadRequestException('Contratación inválida');
      if (dto.artistId && booking.artistId !== dto.artistId) {
        throw new BadRequestException('La contratación pertenece a otro artista');
      }
    }

    let renderedBody: string | null = dto.renderedBody ?? null;
    if (template && renderedBody === null) {
      if (!template.legalReviewRequired && !dto.variables) {
        renderedBody = template.body;
      } else {
        const variables: Record<string, string> = { ...(dto.variables ?? {}) };
        const fallback: Record<string, string | undefined> = {
          title: dto.title,
          counterpartyName: dto.counterpartyName,
          startDate: dto.startDate,
          endDate: dto.endDate,
          territory: dto.territory,
        };
        for (const [key, value] of Object.entries(fallback)) {
          if (value !== undefined && !variables[key]) variables[key] = value;
        }
        renderedBody = this.renderTemplate(template.body, variables);
      }
    }

    const [artist] = dto.artistId
      ? await this.db.select().from(artists).where(eq(artists.id, dto.artistId)).limit(1)
      : [];

    // El contrato nace en borrador hasta que un abogado lo revise: nunca se
    // envía a firma automáticamente.
    const [created] = await this.db
      .insert(contracts)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        bookingId: dto.bookingId,
        templateId: template?.id,
        type: dto.type,
        title: dto.title,
        counterpartyName: dto.counterpartyName,
        counterpartyTaxId: dto.counterpartyTaxId,
        startDate: dto.startDate,
        endDate: dto.endDate,
        territory: dto.territory,
        exclusivity: dto.exclusivity ?? false,
        compensation: dto.compensation,
        clauses: dto.clauses,
        renderedBody:
          renderedBody ??
          this.renderFallbackBody({
            title: dto.title,
            type: dto.type,
            artistName: artist?.stageName,
            counterpartyName: dto.counterpartyName,
            startDate: dto.startDate,
            endDate: dto.endDate,
            territory: dto.territory,
          }),
        createdBy: user.userId,
      })
      .returning();
    return created;
  }

  private renderTemplate(body: string, variables: Record<string, string>) {
    const missing = new Set<string>();
    const rendered = body.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, key: string) => {
      const value = variables[key];
      if (value === undefined) {
        missing.add(key);
        return `{{${key}}}`;
      }
      return value;
    });
    if (missing.size > 0) {
      throw new BadRequestException(
        `Faltan variables obligatorias de la plantilla: ${[...missing].join(', ')}`,
      );
    }
    return rendered;
  }

  private renderFallbackBody(input: {
    title: string;
    type: string;
    artistName?: string;
    counterpartyName?: string;
    startDate?: string;
    endDate?: string;
    territory?: string;
  }) {
    return [
      `CONTRATO DE ${input.type.toUpperCase()}`,
      '',
      `Entre Hammock Productions y ${input.counterpartyName ?? '[CONTRAPARTE PENDIENTE]'}.`,
      input.artistName ? `Artista: ${input.artistName}.` : '',
      input.startDate || input.endDate
        ? `Vigencia: ${input.startDate ?? '—'} a ${input.endDate ?? '—'}.`
        : '',
      input.territory ? `Territorio: ${input.territory}.` : '',
      '',
      'Este documento es un borrador generado por la plataforma y requiere revisión legal antes de su firma. El contenido definitivo debe ser validado por un abogado competente en la jurisdicción aplicable.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  async update(user: AuthenticatedUser, id: string, dto: UpdateContractDto) {
    const contract = await this.get(user, id);
    if (!['draft', 'pending_review'].includes(contract.status)) {
      throw new BadRequestException('Solo se pueden editar contratos en borrador o revisión');
    }
    const patch: Partial<typeof contracts.$inferInsert> = { updatedAt: new Date() };
    for (const key of [
      'title',
      'counterpartyName',
      'counterpartyTaxId',
      'startDate',
      'endDate',
      'territory',
      'compensation',
      'clauses',
      'renderedBody',
      'type',
    ] as const) {
      const value = dto[key];
      if (value !== undefined) (patch as Record<string, unknown>)[key] = value;
    }
    if (dto.exclusivity !== undefined) patch.exclusivity = dto.exclusivity;
    if (dto.templateId) {
      const template = await this.resolveTemplate(user, dto.templateId);
      patch.templateId = template.id;
      if (dto.renderedBody === undefined && dto.variables) {
        patch.renderedBody = this.renderTemplate(template.body, dto.variables);
      } else if (dto.renderedBody === undefined) {
        patch.renderedBody = template.body;
      }
    }
    const [updated] = await this.db.update(contracts).set(patch).where(eq(contracts.id, id)).returning();
    return updated;
  }

  async legalReview(user: AuthenticatedUser, id: string, dto: LegalReviewDto) {
    const contract = await this.get(user, id);
    if (!['draft', 'pending_review'].includes(contract.status)) {
      throw new BadRequestException('El contrato no está en una etapa revisable');
    }
    if (!contract.renderedBody) throw new BadRequestException('El contrato no tiene cuerpo para revisar');
    if (dto.approved) {
      const [updated] = await this.db
        .update(contracts)
        .set({
          status: 'pending_signature',
          legalReviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(contracts.id, id))
        .returning();
      return { ...updated, legalNote: dto.notes ?? null };
    }
    const [updated] = await this.db
      .update(contracts)
      .set({ status: 'draft', legalReviewedAt: null, updatedAt: new Date() })
      .where(eq(contracts.id, id))
      .returning();
    return { ...updated, legalNote: dto.notes ?? null, rejected: true };
  }

  async sign(user: AuthenticatedUser, id: string, dto: SignContractDto, ip?: string, userAgent?: string) {
    const contract = await this.get(user, id);
    if (contract.status !== 'pending_signature') {
      throw new BadRequestException('El contrato debe estar en firma y contar con revisión legal');
    }
    if (!dto.consent) throw new BadRequestException('El firmante debe aceptar explícitamente el documento');
    if (dto.method === 'provider' && !dto.providerRef) {
      throw new BadRequestException('La firma con proveedor externo requiere referencia del proveedor');
    }
    if (!contract.renderedBody) throw new BadRequestException('El contrato no tiene cuerpo firmable');

    const existing = await this.db
      .select({ id: contractSignatures.id })
      .from(contractSignatures)
      .where(and(eq(contractSignatures.contractId, id), eq(contractSignatures.signerEmail, dto.signerEmail.toLowerCase())))
      .limit(1);
    if (existing.length > 0) throw new ConflictException('El firmante ya registró una firma para este contrato');

    const documentHash = createHash('sha256').update(contract.renderedBody).digest('hex');
    const [signature] = await this.db
      .insert(contractSignatures)
      .values({
        orgId: user.orgId,
        contractId: id,
        signerName: dto.signerName,
        signerEmail: dto.signerEmail.toLowerCase(),
        signerRole: dto.signerRole,
        method: dto.method,
        providerRef: dto.providerRef,
        documentHash,
        ip,
        userAgent: userAgent?.slice(0, 500),
      })
      .returning();

    const [updated] = await this.db
      .update(contracts)
      .set({ status: 'signed', signedAt: new Date(), updatedAt: new Date() })
      .where(eq(contracts.id, id))
      .returning();

    const pdf = await renderContractPdf({
      title: contract.title,
      organizationName: 'Hammock Productions',
      artistName: contract.artistName ?? undefined,
      counterpartyName: contract.counterpartyName ?? undefined,
      type: contract.type,
      startDate: contract.startDate,
      endDate: contract.endDate,
      territory: contract.territory,
      body: contract.renderedBody,
      contractId: contract.id,
    });
    const file = await this.files.createFromBuffer(
      user,
      pdf,
      `contrato-${contract.id.slice(0, 8)}.pdf`,
      'application/pdf',
      'contract',
      contract.id,
    );
    await this.db.update(contracts).set({ fileId: file.id }).where(eq(contracts.id, id));

    // La firma electrónica cualificada requiere un proveedor externo. Aquí se
    // registra evidencia interna (hash, IP, agente) y se declara el método.
    return {
      signed: true,
      signature: {
        id: signature!.id,
        method: signature!.method,
        documentHash,
        signedAt: signature!.signedAt,
      },
      contractStatus: updated!.status,
      fileId: file.id,
      legalNote:
        dto.method === 'internal_evidence'
          ? 'Evidencia interna registrada. No sustituye una firma electrónica cualificada.'
          : 'Firma registrada con referencia del proveedor externo.',
    };
  }

  async changeStatus(user: AuthenticatedUser, id: string, status: string) {
    const contract = await this.get(user, id);
    const allowed = TRANSITIONS[contract.status] ?? [];
    if (!allowed.includes(status)) {
      throw new BadRequestException(
        `Transición no permitida: ${contract.status} → ${status}. Posibles: ${allowed.join(', ') || 'ninguna'}`,
      );
    }
    if (status === 'signed') {
      throw new BadRequestException('La firma se registra mediante el endpoint de firma');
    }
    if (status === 'active' && !contract.legalReviewedAt) {
      throw new BadRequestException('No se puede activar un contrato sin revisión legal');
    }
    const [updated] = await this.db
      .update(contracts)
      .set({ status: status as typeof contracts.status.enumValues[number], updatedAt: new Date() })
      .where(eq(contracts.id, id))
      .returning();
    return updated;
  }

  async download(user: AuthenticatedUser, id: string) {
    const contract = await this.get(user, id);
    if (!contract.fileId) throw new NotFoundException('El contrato aún no tiene PDF firmado');
    return this.files.getRecord(user, contract.fileId);
  }

  async downloadPdf(user: AuthenticatedUser, id: string) {
    const contract = await this.get(user, id);
    if (contract.fileId) {
      return this.files.getRecord(user, contract.fileId);
    }
    // Borrador/sin firma: genera PDF de vista previa para descarga.
    const [org] = await this.db
      .select({ name: organizations.name, legalName: organizations.legalName })
      .from(organizations)
      .where(eq(organizations.id, user.orgId))
      .limit(1);
    const pdf = await renderContractPdf({
      title: contract.title,
      organizationName: org?.legalName ?? org?.name ?? 'Hammock Productions',
      artistName: contract.artistName ?? undefined,
      counterpartyName: contract.counterpartyName ?? undefined,
      type: contract.type,
      startDate: contract.startDate,
      endDate: contract.endDate,
      territory: contract.territory,
      body:
        contract.renderedBody ||
        (Array.isArray(contract.clauses)
          ? (contract.clauses as Array<{ title?: string; body?: string }>)
              .map((c, i) => `${i + 1}. ${c.title ?? 'Cláusula'}\n${c.body ?? ''}`)
              .join('\n\n')
          : 'Sin contenido.'),
      contractId: contract.id,
    });
    const filename = `contrato-${contract.id.slice(0, 8)}-preview.pdf`;
    const file = await this.files.createFromBuffer(user, pdf, filename, 'application/pdf', 'contract_preview', contract.id);
    await this.db.update(contracts).set({ fileId: file.id, updatedAt: new Date() }).where(eq(contracts.id, id));
    return this.files.getRecord(user, file.id);
  }

  async streamFile(user: AuthenticatedUser, fileId: string, res: import('express').Response) {
    return this.files.download(user, fileId, res);
  }

  async expiringSoon(user: AuthenticatedUser, days = 60) {
    const limit = new Date();
    limit.setDate(limit.getDate() + days);
    const scoped = this.access.artistFilter(user);
    const conditions = [
      eq(contracts.orgId, user.orgId),
      eq(contracts.status, 'active'),
      sql`${contracts.endDate} is not null`,
      sql`${contracts.endDate} <= ${limit.toISOString().slice(0, 10)}`,
    ];
    if (scoped && scoped.length > 0) conditions.push(inArray(contracts.artistId, scoped));
    if (scoped && scoped.length === 0) return [];
    return this.db
      .select({ id: contracts.id, title: contracts.title, endDate: contracts.endDate, artistName: artists.stageName })
      .from(contracts)
      .leftJoin(artists, eq(contracts.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(contracts.endDate);
  }
}
