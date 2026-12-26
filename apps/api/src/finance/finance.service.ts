import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import {
  artists,
  bookings,
  budgets,
  commissions,
  contracts,
  invoices,
  organizations,
  payments,
  transactions,
  type Database,
} from '@hammock/db';
import { DB } from '../database/database.service';
import { AccessService } from '../common/access.service';
import { FilesService } from '../files/files.service';
import { MailService } from '../common/mail.service';
import { renderQuotePdf } from '../bookings/quote-pdf';
import type { AuthenticatedUser } from '../common/auth.types';
import type {
  CreateBudgetDto,
  CreateCommissionDto,
  CreateInvoiceDto,
  CreateTransactionDto,
  RegisterPaymentDto,
} from './finance.dto';

@Injectable()
export class FinanceService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly access: AccessService,
    private readonly files: FilesService,
    private readonly mail: MailService,
  ) {}

  async listBudgets(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(budgets.orgId, user.orgId)];
    if (artistId) conditions.push(eq(budgets.artistId, artistId));
    else if (scoped) conditions.push(inArray(budgets.artistId, scoped));
    return this.db.select().from(budgets).where(and(...conditions)).orderBy(desc(budgets.periodStart));
  }

  async createBudget(user: AuthenticatedUser, dto: CreateBudgetDto) {
    if (dto.artistId) await this.access.assertArtist(user, dto.artistId);
    if (dto.periodEnd < dto.periodStart) throw new BadRequestException('El periodo del presupuesto es inválido');
    const [created] = await this.db
      .insert(budgets)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        campaignId: dto.campaignId,
        name: dto.name,
        category: dto.category,
        periodStart: dto.periodStart,
        periodEnd: dto.periodEnd,
        plannedAmount: dto.plannedAmount.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? 'USD',
      })
      .returning();
    return created;
  }

  async listTransactions(user: AuthenticatedUser, filters: { artistId?: string; type?: string; from?: string }) {
    const scoped = this.access.artistFilter(user);
    if (filters.artistId) await this.access.assertArtist(user, filters.artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(transactions.orgId, user.orgId)];
    if (filters.artistId) conditions.push(eq(transactions.artistId, filters.artistId));
    else if (scoped) conditions.push(inArray(transactions.artistId, scoped));
    if (filters.type) conditions.push(eq(transactions.type, filters.type as 'income' | 'expense'));
    if (filters.from) conditions.push(gte(transactions.occurredAt, filters.from));
    return this.db
      .select()
      .from(transactions)
      .where(and(...conditions))
      .orderBy(desc(transactions.occurredAt))
      .limit(500);
  }

  async createTransaction(user: AuthenticatedUser, dto: CreateTransactionDto) {
    if (dto.artistId) await this.access.assertArtist(user, dto.artistId);
    if (dto.amount <= 0) throw new BadRequestException('El monto debe ser mayor que cero');
    const [created] = await this.db
      .insert(transactions)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        type: dto.type,
        category: dto.category,
        description: dto.description,
        amount: dto.amount.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? 'USD',
        occurredAt: dto.occurredAt,
        referenceType: dto.referenceType,
        referenceId: dto.referenceId,
        createdBy: user.userId,
      })
      .returning();
    return created;
  }

  async listCommissions(user: AuthenticatedUser, artistId?: string) {
    const scoped = this.access.artistFilter(user);
    if (artistId) await this.access.assertArtist(user, artistId);
    if (scoped && scoped.length === 0) return [];
    const conditions = [eq(commissions.orgId, user.orgId)];
    if (artistId) conditions.push(eq(commissions.artistId, artistId));
    else if (scoped) conditions.push(inArray(commissions.artistId, scoped));
    return this.db
      .select({
        id: commissions.id,
        baseAmount: commissions.baseAmount,
        percent: commissions.percent,
        amount: commissions.amount,
        currency: commissions.currency,
        status: commissions.status,
        artistId: commissions.artistId,
        artistName: artists.stageName,
        bookingId: commissions.bookingId,
        createdAt: commissions.createdAt,
      })
      .from(commissions)
      .innerJoin(artists, eq(commissions.artistId, artists.id))
      .where(and(...conditions))
      .orderBy(desc(commissions.createdAt));
  }

  async createCommission(user: AuthenticatedUser, dto: CreateCommissionDto) {
    await this.access.assertArtist(user, dto.artistId);
    if (dto.percent <= 0 || dto.percent > 100) throw new BadRequestException('El porcentaje debe estar entre 0 y 100');
    const amount = Math.round(dto.baseAmount * (dto.percent / 100) * 100) / 100;
    const [created] = await this.db
      .insert(commissions)
      .values({
        orgId: user.orgId,
        artistId: dto.artistId,
        bookingId: dto.bookingId,
        contractId: dto.contractId,
        baseAmount: dto.baseAmount.toFixed(2),
        percent: dto.percent.toFixed(2),
        amount: amount.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? 'USD',
      })
      .returning();
    return created;
  }

  async approveCommission(user: AuthenticatedUser, id: string) {
    const [commission] = await this.db
      .select()
      .from(commissions)
      .where(and(eq(commissions.id, id), eq(commissions.orgId, user.orgId)))
      .limit(1);
    if (!commission) throw new NotFoundException('Comisión no encontrada');
    await this.access.assertArtist(user, commission.artistId);
    if (commission.status !== 'pending') throw new BadRequestException('La comisión ya fue procesada');
    const [updated] = await this.db
      .update(commissions)
      .set({ status: 'approved', approvedBy: user.userId })
      .where(eq(commissions.id, id))
      .returning();
    return updated;
  }

  async listInvoices(user: AuthenticatedUser, status?: string) {
    const conditions = [eq(invoices.orgId, user.orgId)];
    if (status) conditions.push(eq(invoices.status, status as typeof invoices.status.enumValues[number]));
    const rows = await this.db
      .select()
      .from(invoices)
      .where(and(...conditions))
      .orderBy(desc(invoices.issueDate));
    const paymentRows = await this.db
      .select()
      .from(payments)
      .where(eq(payments.orgId, user.orgId));
    return rows.map((invoice) => {
      const paid = paymentRows
        .filter((p) => p.invoiceId === invoice.id && p.status === 'confirmed')
        .reduce((sum, p) => sum + Number(p.amount), 0);
      return { ...invoice, paidAmount: paid, balance: Number(invoice.total) - paid };
    });
  }

  async createInvoice(user: AuthenticatedUser, dto: CreateInvoiceDto) {
    if (dto.bookingId) {
      const [booking] = await this.db
        .select({ id: bookings.id, artistId: bookings.artistId })
        .from(bookings)
        .where(and(eq(bookings.id, dto.bookingId), eq(bookings.orgId, user.orgId)))
        .limit(1);
      if (!booking) throw new BadRequestException('Contratación inválida');
      await this.access.assertArtist(user, booking.artistId);
    }
    if (dto.contractId) {
      const [contract] = await this.db
        .select({ id: contracts.id })
        .from(contracts)
        .where(and(eq(contracts.id, dto.contractId), eq(contracts.orgId, user.orgId)))
        .limit(1);
      if (!contract) throw new BadRequestException('Contrato inválido');
    }
    const taxes = dto.taxes ?? 0;
    const total = Math.round((dto.subtotal + taxes) * 100) / 100;
    const [countRow] = await this.db
      .select({ value: sql<number>`count(*)::int` })
      .from(invoices)
      .where(eq(invoices.orgId, user.orgId));
    const number = `FAC-${new Date().getFullYear()}-${String((countRow?.value ?? 0) + 1).padStart(4, '0')}`;

    let created: typeof invoices.$inferSelect | undefined;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        [created] = await this.db
          .insert(invoices)
          .values({
            orgId: user.orgId,
            bookingId: dto.bookingId,
            contractId: dto.contractId,
            number,
            counterpartyName: dto.counterpartyName,
            counterpartyTaxId: dto.counterpartyTaxId,
            issueDate: dto.issueDate,
            dueDate: dto.dueDate,
            currency: dto.currency?.toUpperCase() ?? 'USD',
            subtotal: dto.subtotal.toFixed(2),
            taxes: taxes.toFixed(2),
            total: total.toFixed(2),
            status: 'issued',
          })
          .returning();
        break;
      } catch (error) {
        if (attempt === 2) throw error;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
    if (!created) throw new ConflictException('No se pudo generar un número de factura único');

    const [org] = await this.db.select().from(organizations).where(eq(organizations.id, user.orgId)).limit(1);
    const pdf = await renderQuotePdf({
      number: created.number,
      issuedAt: new Date(created.issueDate),
      validUntil: created.dueDate,
      currency: created.currency,
      lineItems: [{ description: 'Servicios profesionales', quantity: 1, unitPrice: dto.subtotal }],
      subtotal: dto.subtotal,
      taxPercent: dto.subtotal > 0 ? Math.round((taxes / dto.subtotal) * 10000) / 100 : 0,
      taxes,
      total,
      terms: `Factura con vencimiento ${dto.dueDate ?? 'contado'}.`,
      organizationName: org?.legalName ?? org?.name ?? 'Hammock Productions',
      organizationTaxId: org?.taxId,
      organizationEmail: org?.email,
      artistName: '',
      eventName: dto.bookingId ? 'Evento contratado' : 'Servicios',
      eventDate: dto.issueDate,
      clientName: dto.counterpartyName,
      clientCompany: dto.counterpartyName,
    });
    const file = await this.files.createFromBuffer(user, pdf, `${number}.pdf`, 'application/pdf', 'invoice', created.id);
    const [withFile] = await this.db.update(invoices).set({ pdfFileId: file.id }).where(eq(invoices.id, created.id)).returning();
    return withFile;
  }

  async registerPayment(user: AuthenticatedUser, dto: RegisterPaymentDto) {
    const [invoice] = await this.db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, dto.invoiceId), eq(invoices.orgId, user.orgId)))
      .limit(1);
    if (!invoice) throw new NotFoundException('Factura no encontrada');
    if (!['issued', 'partially_paid', 'overdue'].includes(invoice.status)) {
      throw new BadRequestException(`No se puede registrar pago en estado ${invoice.status}`);
    }
    const existing = await this.db
      .select({ amount: payments.amount })
      .from(payments)
      .where(and(eq(payments.invoiceId, invoice.id), eq(payments.status, 'confirmed')));
    const alreadyPaid = existing.reduce((sum, p) => sum + Number(p.amount), 0);
    if (alreadyPaid + dto.amount > Number(invoice.total) + 0.01) {
      throw new BadRequestException('El pago supera el saldo pendiente de la factura');
    }
    const [payment] = await this.db
      .insert(payments)
      .values({
        orgId: user.orgId,
        invoiceId: invoice.id,
        bookingId: invoice.bookingId,
        amount: dto.amount.toFixed(2),
        currency: dto.currency?.toUpperCase() ?? invoice.currency,
        method: dto.method,
        reference: dto.reference,
        paidAt: new Date(dto.paidAt),
      })
      .returning();
    const newPaid = alreadyPaid + dto.amount;
    const status = newPaid >= Number(invoice.total) - 0.01 ? 'paid' : 'partially_paid';
    await this.db.update(invoices).set({ status }).where(eq(invoices.id, invoice.id));
    await this.db.insert(transactions).values({
      orgId: user.orgId,
      type: 'income',
      category: 'facturacion',
      description: `Pago factura ${invoice.number}`,
      amount: dto.amount.toFixed(2),
      currency: dto.currency?.toUpperCase() ?? invoice.currency,
      occurredAt: dto.paidAt,
      source: 'payment',
      referenceType: 'invoice',
      referenceId: invoice.id,
      createdBy: user.userId,
    });
    return { payment, invoiceStatus: status, balance: Number(invoice.total) - newPaid };
  }

  async getInvoiceFile(user: AuthenticatedUser, id: string) {
    const [invoice] = await this.db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, id), eq(invoices.orgId, user.orgId)))
      .limit(1);
    if (!invoice) throw new NotFoundException('Factura no encontrada');
    if (!invoice.pdfFileId) throw new NotFoundException('La factura no tiene PDF generado');
    return this.files.getRecord(user, invoice.pdfFileId);
  }

  async streamFile(user: AuthenticatedUser, fileId: string, res: import('express').Response) {
    return this.files.download(user, fileId, res);
  }

  async dashboard(user: AuthenticatedUser, artistId?: string) {
    if (artistId) await this.access.assertArtist(user, artistId);
    const scoped = this.access.artistFilter(user);
    const txConditions = [eq(transactions.orgId, user.orgId)];
    if (artistId) txConditions.push(eq(transactions.artistId, artistId));
    else if (scoped && scoped.length > 0) txConditions.push(inArray(transactions.artistId, scoped));
    const txRows = await this.db.select().from(transactions).where(and(...txConditions));
    const byCurrency = new Map<string, { income: number; expense: number }>();
    const byMonth = new Map<string, { income: number; expense: number }>();
    for (const tx of txRows) {
      const amount = Number(tx.amount);
      const bucket = byCurrency.get(tx.currency) ?? { income: 0, expense: 0 };
      bucket[tx.type] += amount;
      byCurrency.set(tx.currency, bucket);
      const month = tx.occurredAt.slice(0, 7);
      const monthBucket = byMonth.get(month) ?? { income: 0, expense: 0 };
      monthBucket[tx.type] += amount;
      byMonth.set(month, monthBucket);
    }
    const allInvoices = await this.listInvoices(user);
    return {
      totals: [...byCurrency.entries()].map(([currency, value]) => ({
        currency,
        income: Math.round(value.income * 100) / 100,
        expense: Math.round(value.expense * 100) / 100,
        net: Math.round((value.income - value.expense) * 100) / 100,
      })),
      monthly: [...byMonth.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, value]) => ({ month, ...value, net: Math.round((value.income - value.expense) * 100) / 100 })),
      invoices: {
        scope: 'organizacion',
        total: allInvoices.length,
        outstanding:
          Math.round(
            allInvoices.filter((i) => i.balance > 0.01).reduce((sum, i) => sum + i.balance, 0) * 100,
          ) / 100,
        overdue: allInvoices.filter((i) => i.status === 'overdue').length,
      },
      currencyNote: 'Los totales se agrupan por moneda; no se suman monedas distintas. Los saldos de facturas son de toda la organización.',
    };
  }
}
