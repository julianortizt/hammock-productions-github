'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';

const applicationStatuses = [
  'received', 'pending_review', 'in_evaluation', 'audition_requested', 'second_evaluation',
  'preselected', 'interview', 'approved', 'negotiating', 'contract_pending', 'represented',
  'rejected', 'on_hold',
].map((value) => ({ value, label: value.replace(/_/g, ' ') }));

export default function AdminTalentPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Candidaturas',
          description: 'Postulaciones reales recibidas por el formulario público o registradas internamente.',
          listPath: 'talent/applications',
          columns: ['applicationNumber', 'fullName', 'email', 'status', 'city', 'createdAt'],
          actions: [
            {
              label: 'Cambiar etapa',
              method: 'PATCH',
              path: (row) => `talent/applications/${row.id}/status`,
              body: (_row, value) => ({ status: value }),
              input: { label: 'Nueva etapa', name: 'status', options: applicationStatuses },
            },
          ],
        }}
      />
      <ResourcePanel
        config={{
          title: 'Convocatorias',
          description: 'Las convocatorias en estado open y dentro de fechas se publican en el sitio público.',
          listPath: 'talent/calls',
          createPath: 'talent/calls',
          columns: ['title', 'slug', 'status', 'country', 'city', 'closesAt'],
          fields: [
            { name: 'title', label: 'Título', required: true },
            { name: 'slug', label: 'Slug (opcional)', placeholder: 'nuevas-voces-2027' },
            { name: 'description', label: 'Descripción', type: 'textarea', required: true },
            { name: 'requirements', label: 'Requisitos', type: 'textarea' },
            { name: 'opensAt', label: 'Apertura (ISO)', type: 'text', required: true, placeholder: '2027-01-01T00:00:00Z' },
            { name: 'closesAt', label: 'Cierre (ISO)', type: 'text', required: true, placeholder: '2027-02-28T23:59:59Z' },
            { name: 'country', label: 'País (ISO 2)', defaultValue: 'CO' },
            { name: 'city', label: 'Ciudad' },
            { name: 'slots', label: 'Cupos', type: 'number' },
          ],
        }}
      />
    </div>
  );
}
