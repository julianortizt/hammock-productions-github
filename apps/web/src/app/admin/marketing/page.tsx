'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';
import { PLATFORM_OPTIONS } from '@/lib/platforms';

const artistField = {
  name: 'artistId',
  label: 'Artista',
  type: 'select' as const,
  required: true,
  optionsPath: 'artists',
  optionValueKey: 'id',
  optionLabelKey: 'stageName',
};

const campaignStatuses = ['draft', 'pending_approval', 'active', 'paused', 'completed', 'cancelled'].map(
  (value) => ({ value, label: value.replace(/_/g, ' ') }),
);

const platforms = PLATFORM_OPTIONS.map((item) => ({ value: item.value, label: `${item.label} · ${item.group}` }));

export default function AdminMarketingPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Campañas',
          description: 'Planificación y aprobación de campañas. Los cambios de estado válidos se aplican en el servidor.',
          listPath: 'marketing/campaigns',
          createPath: 'marketing/campaigns',
          columns: ['name', 'objective', 'status', 'startDate', 'endDate', 'currency'],
          fields: [
            artistField,
            { name: 'name', label: 'Nombre de campaña', required: true },
            { name: 'objective', label: 'Objetivo', required: true, placeholder: 'lanzamiento, prensa, radios…' },
            { name: 'startDate', label: 'Inicio', type: 'date' },
            { name: 'endDate', label: 'Fin', type: 'date' },
            { name: 'budgetAmount', label: 'Presupuesto', type: 'number' },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
          ],
          actions: [
            {
              label: 'Estado',
              method: 'PATCH',
              path: (row) => `marketing/campaigns/${row.id}/status`,
              body: (_row, value) => ({ status: value }),
              input: { label: 'Nuevo estado', name: 'status', options: campaignStatuses },
            },
            {
              label: 'Aprobar',
              method: 'POST',
              path: (row) => `marketing/campaigns/${row.id}/approve`,
              tone: 'primary',
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Cuentas sociales',
          description: 'Cuentas propias de cada artista. Los seguidores se registran aquí; no se sincronizan automáticamente sin integración configurada.',
          listPath: 'marketing/social-accounts',
          createPath: 'marketing/social-accounts',
          columns: ['platform', 'handle', 'followers', 'profileUrl', 'artistId'],
          fields: [
            artistField,
            {
              name: 'platform',
              label: 'Plataforma',
              type: 'select',
              required: true,
              options: platforms,
            },
            { name: 'handle', label: 'Usuario / handle', required: true },
            { name: 'profileUrl', label: 'URL del perfil', type: 'url' },
            { name: 'followers', label: 'Seguidores registrados', type: 'number' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Publicaciones',
          description: 'Borradores con aprobación, programación y entrega. La entrega registra el estado; no publica en redes sin una integración conectada.',
          listPath: 'marketing/publications',
          createPath: 'marketing/publications',
          columns: ['title', 'status', 'scheduledFor', 'platforms', 'artistId'],
          fields: [
            artistField,
            { name: 'title', label: 'Título', required: true },
            { name: 'baseText', label: 'Texto base', type: 'textarea', required: true },
            {
              name: 'platforms',
              label: 'Plataformas',
              type: 'multi-select',
              required: true,
              options: platforms,
              hint: 'Selecciona una o varias con Ctrl/Cmd.',
            },
            { name: 'linkUrl', label: 'Enlace', type: 'url' },
            { name: 'scheduledFor', label: 'Programación ISO', placeholder: '2027-01-15T18:00:00Z' },
          ],
          actions: [
            {
              label: 'Aprobar',
              method: 'POST',
              path: (row) => `marketing/publications/${row.id}/approve`,
              tone: 'primary',
            },
            {
              label: 'Programar',
              method: 'POST',
              path: (row) => `marketing/publications/${row.id}/schedule`,
              body: (_row, value) => ({ scheduledFor: value }),
              input: {
                label: 'Fecha ISO',
                name: 'scheduledFor',
                type: 'text',
                placeholder: '2027-01-15T18:00:00Z',
              },
            },
            {
              label: 'Marcar entregada',
              method: 'POST',
              path: (row) => `marketing/publications/${row.id}/deliver`,
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Influencers',
          description: 'Base de contactos para alianzas. El engagement se registra cuando lo aporta el equipo, nunca se estima automáticamente.',
          listPath: 'marketing/influencers',
          createPath: 'marketing/influencers',
          columns: ['name', 'niche', 'followers', 'engagementRate', 'country', 'contactEmail'],
          fields: [
            { name: 'name', label: 'Nombre', required: true },
            { name: 'niche', label: 'Nicho' },
            { name: 'country', label: 'País (ISO 2)', defaultValue: 'CO' },
            { name: 'city', label: 'Ciudad' },
            { name: 'followers', label: 'Seguidores', type: 'number' },
            { name: 'engagementRate', label: 'Engagement (%)', type: 'number' },
            { name: 'contactEmail', label: 'Correo', type: 'email' },
            { name: 'rateAmount', label: 'Tarifa', type: 'number' },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Métricas sociales registradas',
          description: 'Series de métricas cargadas manualmente o por una integración autorizada. Cada fila conserva su periodo y origen.',
          listPath: 'marketing/metrics',
          createPath: 'marketing/metrics',
          columns: ['platform', 'metricKey', 'value', 'kind', 'periodStart', 'periodEnd'],
          fields: [
            artistField,
            { name: 'platform', label: 'Plataforma', type: 'select', required: true, options: platforms },
            { name: 'metricKey', label: 'Métrica', required: true, placeholder: 'reach, impressions, streams…' },
            { name: 'value', label: 'Valor', type: 'number', required: true },
            {
              name: 'kind',
              label: 'Tipo',
              type: 'select',
              defaultValue: 'organic',
              options: [
                { value: 'organic', label: 'Orgánico' },
                { value: 'paid', label: 'Pagado' },
              ],
            },
            { name: 'periodStart', label: 'Desde', type: 'date', required: true },
            { name: 'periodEnd', label: 'Hasta', type: 'date', required: true },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Newsletters',
          description: 'Boletines con audiencia de fanáticos consentidos. El envío real depende de SMTP configurado; sin él queda registrado el estado.',
          listPath: 'marketing/newsletters',
          createPath: 'marketing/newsletters',
          columns: ['subject', 'status', 'scheduledFor', 'artistId', 'createdAt'],
          fields: [
            { ...artistField, required: false },
            { name: 'subject', label: 'Asunto', required: true },
            { name: 'body', label: 'Contenido', type: 'textarea', required: true },
            { name: 'scheduledFor', label: 'Programación ISO', placeholder: '2027-01-15T18:00:00Z' },
          ],
          actions: [
            {
              label: 'Enviar',
              method: 'POST',
              path: (row) => `marketing/newsletters/${row.id}/send`,
              tone: 'primary',
            },
          ],
        }}
      />
    </div>
  );
}
