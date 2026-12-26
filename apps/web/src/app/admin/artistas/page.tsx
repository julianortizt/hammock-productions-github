'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';

export default function AdminArtistsPage() {
  return (
    <ResourcePanel
      config={{
        title: 'Artistas',
        description: 'Ficha maestra de artistas. La creación aquí no publica automáticamente un sitio web.',
        listPath: 'artists',
        createPath: 'artists',
        columns: ['stageName', 'slug', 'status', 'city', 'country', 'accentColor'],
        fields: [
          { name: 'stageName', label: 'Nombre artístico', required: true },
          { name: 'legalName', label: 'Nombre legal' },
          {
            name: 'status',
            label: 'Estado',
            type: 'select',
            defaultValue: 'prospect',
            options: [
              { value: 'prospect', label: 'Prospecto' },
              { value: 'active', label: 'Activo' },
              { value: 'paused', label: 'En pausa' },
              { value: 'archived', label: 'Archivado' },
            ],
          },
          { name: 'country', label: 'País (ISO 2)', defaultValue: 'CO' },
          { name: 'city', label: 'Ciudad' },
          { name: 'shortBio', label: 'Biografía corta', type: 'textarea' },
          { name: 'accentColor', label: 'Color de acento', placeholder: '#C8552B' },
        ],
      }}
    />
  );
}
