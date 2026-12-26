'use client';

import { useEffect, useState } from 'react';
import { ResourcePanel } from '@/components/admin/resource-panel';
import { adminFetch, asArray } from '@/lib/admin-api';

const artistField = {
  name: 'artistId',
  label: 'Artista',
  type: 'select' as const,
  optionsPath: 'artists',
  optionValueKey: 'id',
  optionLabelKey: 'stageName',
};

function FinanceSummary() {
  const [data, setData] = useState<{
    totals: Array<{ currency: string; income: number; expense: number; net: number }>;
    invoices: { total: number; outstanding: number; overdue: number };
  } | null>(null);

  useEffect(() => {
    adminFetch<typeof data>('finance/dashboard').then(setData).catch(() => undefined);
  }, []);

  if (!data) return null;
  return (
    <div className="rounded-sm bg-ink p-6 text-bone">
      <p className="eyebrow text-brass-light">Totales por moneda</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {data.totals.length === 0 ? <p className="text-sm opacity-60">Sin movimientos registrados.</p> : null}
        {data.totals.map((row) => (
          <div key={row.currency} className="rounded-lg bg-bone/5 p-4">
            <p className="text-xs uppercase tracking-[0.12em] opacity-50">{row.currency}</p>
            <p className="mt-2 text-xl">
              {row.income.toLocaleString('es-CO')} / {row.expense.toLocaleString('es-CO')}
            </p>
            <p className="mt-1 text-xs opacity-60">Ingresos / egresos · Neto {row.net.toLocaleString('es-CO')}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs opacity-60">
        Facturas: {data.invoices.total} · Pendiente {data.invoices.outstanding.toLocaleString('es-CO')} · Vencidas{' '}
        {data.invoices.overdue}. No se suman monedas distintas.
      </p>
    </div>
  );
}

export default function AdminFinancePage() {
  return (
    <div className="space-y-10">
      <FinanceSummary />
      <ResourcePanel
        config={{
          title: 'Presupuestos',
          description: 'Presupuestos por periodo, artista o campaña. Los montos se controlan por moneda.',
          listPath: 'finance/budgets',
          createPath: 'finance/budgets',
          columns: ['name', 'category', 'periodStart', 'periodEnd', 'plannedAmount', 'currency'],
          fields: [
            { name: 'name', label: 'Nombre', required: true },
            { name: 'category', label: 'Categoría', required: true },
            { ...artistField, required: false },
            { name: 'periodStart', label: 'Desde', type: 'date', required: true },
            { name: 'periodEnd', label: 'Hasta', type: 'date', required: true },
            { name: 'plannedAmount', label: 'Monto planeado', type: 'number', required: true },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Transacciones',
          description: 'Ingresos y egresos reales registrados por el equipo. No se importan movimientos bancarios automáticamente.',
          listPath: 'finance/transactions',
          createPath: 'finance/transactions',
          columns: ['description', 'type', 'category', 'amount', 'currency', 'occurredAt'],
          fields: [
            {
              name: 'type',
              label: 'Tipo',
              type: 'select',
              required: true,
              defaultValue: 'income',
              options: [
                { value: 'income', label: 'Ingreso' },
                { value: 'expense', label: 'Egreso' },
              ],
            },
            { name: 'description', label: 'Descripción', required: true },
            { name: 'category', label: 'Categoría', required: true },
            { name: 'amount', label: 'Monto', type: 'number', required: true },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
            { name: 'occurredAt', label: 'Fecha', type: 'date', required: true },
            { ...artistField, required: false },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Comisiones',
          description: 'Cálculo de comisiones sobre una base real. Requieren aprobación separada.',
          listPath: 'finance/commissions',
          createPath: 'finance/commissions',
          columns: ['artistId', 'baseAmount', 'percent', 'amount', 'status', 'currency'],
          fields: [
            { ...artistField, required: true },
            { name: 'baseAmount', label: 'Base', type: 'number', required: true },
            { name: 'percent', label: 'Porcentaje', type: 'number', required: true },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
          ],
          actions: [
            {
              label: 'Aprobar',
              method: 'POST',
              path: (row) => `finance/commissions/${row.id}/approve`,
              tone: 'primary',
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Facturas',
          description: 'Facturación emitida desde el sistema. El pago se registra por separado para conservar trazabilidad. Usa PDF para descargar la factura.',
          listPath: 'finance/invoices',
          createPath: 'finance/invoices',
          columns: ['number', 'counterpartyName', 'issueDate', 'dueDate', 'total', 'status'],
          fields: [
            { name: 'counterpartyName', label: 'Contraparte', required: true },
            { name: 'counterpartyTaxId', label: 'NIT / RUT' },
            { name: 'issueDate', label: 'Emisión', type: 'date', required: true },
            { name: 'dueDate', label: 'Vencimiento', type: 'date' },
            { name: 'subtotal', label: 'Subtotal', type: 'number', required: true },
            { name: 'taxes', label: 'Impuestos', type: 'number' },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
          ],
          actions: [
            { label: 'PDF', method: 'GET', path: (row) => `finance/invoices/${row.id}/pdf`, download: true, tone: 'ghost' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Registrar pago',
          description: 'Aplica un pago a una factura existente. Los montos se validan contra el saldo pendiente.',
          listPath: 'finance/invoices',
          createPath: 'finance/payments',
          columns: ['number', 'counterpartyName', 'total', 'status'],
          fields: [
            {
              name: 'invoiceId',
              label: 'Factura',
              type: 'select',
              required: true,
              optionsPath: 'finance/invoices',
              optionValueKey: 'id',
              optionLabelKey: 'number',
            },
            { name: 'amount', label: 'Monto pagado', type: 'number', required: true },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
            { name: 'method', label: 'Método', required: true, placeholder: 'transferencia, efectivo…' },
            { name: 'reference', label: 'Referencia' },
            { name: 'paidAt', label: 'Fecha de pago', type: 'date', required: true },
          ],
          emptyText: 'No hay facturas a las que registrar pagos.',
        }}
      />
    </div>
  );
}
