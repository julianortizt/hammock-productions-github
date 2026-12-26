'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';

const stages = ['nuevo', 'contactado', 'propuesta', 'negociacion', 'ganado', 'perdido'].map((value) => ({
  value,
  label: value,
}));

const contactTypes = ['empresario', 'festival', 'promotor', 'productora', 'venue', 'marca', 'prensa', 'proveedor', 'otro'].map(
  (value) => ({ value, label: value }),
);

const artistField = {
  name: 'artistId',
  label: 'Artista',
  type: 'select' as const,
  optionsPath: 'artists',
  optionValueKey: 'id',
  optionLabelKey: 'stageName',
};

export default function AdminCrmPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Contactos',
          description:
            'Empresarios, festivales, promotores, prensa y proveedores. Cada interacción comercial parte de un contacto registrado.',
          listPath: 'crm/contacts',
          createPath: 'crm/contacts',
          columns: ['name', 'type', 'company', 'email', 'phone', 'city', 'country'],
          fields: [
            { name: 'type', label: 'Tipo', type: 'select', options: contactTypes, defaultValue: 'empresario' },
            { name: 'name', label: 'Nombre', required: true },
            { name: 'company', label: 'Empresa' },
            { name: 'taxId', label: 'NIT / RUT' },
            { name: 'email', label: 'Correo', type: 'email' },
            { name: 'phone', label: 'Teléfono' },
            { name: 'country', label: 'País (ISO 2)', defaultValue: 'CO' },
            { name: 'city', label: 'Ciudad' },
            { name: 'address', label: 'Dirección' },
            { name: 'notes', label: 'Notas', type: 'textarea' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Oportunidades',
          description:
            'Embudo comercial por etapas. El valor y la probabilidad son registros del equipo, no estimaciones automáticas.',
          listPath: 'crm/opportunities',
          createPath: 'crm/opportunities',
          columns: ['title', 'stage', 'valueAmount', 'currency', 'probability', 'expectedCloseDate', 'artistId'],
          fields: [
            { name: 'title', label: 'Título', required: true },
            { name: 'stage', label: 'Etapa', type: 'select', required: true, options: stages, defaultValue: 'nuevo' },
            {
              name: 'contactId',
              label: 'Contacto',
              type: 'select',
              optionsPath: 'crm/contacts',
              optionValueKey: 'id',
              optionLabelKey: 'name',
            },
            artistField,
            { name: 'valueAmount', label: 'Valor', type: 'number' },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
            { name: 'probability', label: 'Probabilidad (0-100)', type: 'number' },
            { name: 'expectedCloseDate', label: 'Cierre estimado', type: 'date' },
            { name: 'notes', label: 'Notas', type: 'textarea' },
          ],
          actions: [
            {
              label: 'Etapa',
              method: 'PATCH',
              path: (row) => `crm/opportunities/${row.id}`,
              body: (_row, value) => ({ stage: value }),
              input: { label: 'Nueva etapa', name: 'stage', options: stages },
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Venues',
          description: 'Recintos con aforo y contacto operativo, usados al evaluar solicitudes de contratación.',
          listPath: 'crm/venues',
          createPath: 'crm/venues',
          columns: ['name', 'city', 'country', 'capacity', 'contactName', 'contactPhone'],
          fields: [
            { name: 'name', label: 'Nombre', required: true },
            { name: 'country', label: 'País (ISO 2)', defaultValue: 'CO' },
            { name: 'city', label: 'Ciudad' },
            { name: 'address', label: 'Dirección' },
            { name: 'capacity', label: 'Aforo', type: 'number' },
            { name: 'contactName', label: 'Contacto' },
            { name: 'contactPhone', label: 'Teléfono' },
          ],
        }}
      />
    </div>
  );
}
