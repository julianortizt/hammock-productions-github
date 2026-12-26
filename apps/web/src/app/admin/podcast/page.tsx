'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';

const artistField = {
  name: 'artistId',
  label: 'Artista',
  type: 'select' as const,
  required: true,
  optionsPath: 'artists',
  optionValueKey: 'id',
  optionLabelKey: 'stageName',
};

const podcastStatuses = [
  { value: 'active', label: 'Activo' },
  { value: 'draft', label: 'Borrador' },
];

export default function AdminPodcastPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Podcasts',
          description:
            'Podcasts por artista con descripción. Los episodios se gestionan desde el panel de episodios.',
          listPath: 'podcasts',
          createPath: 'podcasts',
          columns: ['title', 'status', 'artistId', 'createdAt'],
          fields: [
            artistField,
            { name: 'title', label: 'Título', required: true },
            { name: 'description', label: 'Descripción', type: 'textarea' },
          ],
          actions: [
            {
              label: 'Cambiar estado',
              method: 'PATCH',
              path: (row) => `podcasts/${row.id}`,
              body: (_row, value) => ({ status: value }),
              input: { label: 'Nuevo estado', name: 'status', options: podcastStatuses },
            },
            {
              label: 'Eliminar',
              method: 'DELETE',
              path: (row) => `podcasts/${row.id}`,
            },
          ],
        }}
      />
    </div>
  );
}
