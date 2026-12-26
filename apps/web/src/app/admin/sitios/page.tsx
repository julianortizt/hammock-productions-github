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

export default function AdminWebsitesPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Sitios de artistas',
          description:
            'Cada artista puede tener un sitio independiente con tema, páginas y secciones propias. Publicar genera una versión recuperable.',
          listPath: 'websites',
          detailHref: (row) => `/admin/sitios/${String(row.id)}`,
          createPath: 'websites',
          columns: ['artistName', 'status', 'artistSlug', 'templateName', 'publishedAt', 'updatedAt'],
          fields: [
            artistField,
            {
              name: 'templateId',
              label: 'Plantilla',
              type: 'select',
              optionsPath: 'website-templates',
              optionValueKey: 'id',
              optionLabelKey: 'name',
            },
          ],
          actions: [
            {
              label: 'Publicar',
              method: 'POST',
              path: (row) => `websites/${row.id}/publish`,
              body: () => ({ publicationNote: 'Publicación desde el panel administrativo' }),
              tone: 'primary',
            },
            {
              label: 'Añadir dominio',
              method: 'POST',
              path: (row) => `websites/${row.id}/domains`,
              body: (_row, value) => ({ hostname: value }),
              input: {
                label: 'Dominio',
                name: 'hostname',
                type: 'text',
                placeholder: 'www.artista.com',
              },
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Plantillas de sitio',
          description:
            'Puntos de partida por género. El contenido de config se aplica al crear un sitio y puede editarse después.',
          listPath: 'website-templates',
          createPath: 'website-templates',
          columns: ['name', 'key', 'genreKey', 'isSystem', 'createdAt'],
          fields: [
            { name: 'key', label: 'Clave', required: true, placeholder: 'popular-editorial' },
            { name: 'name', label: 'Nombre', required: true },
            { name: 'genreKey', label: 'Género', placeholder: 'popular' },
            { name: 'description', label: 'Descripción', type: 'textarea' },
            {
              name: 'config',
              label: 'Configuración (JSON)',
              type: 'json',
              required: true,
              defaultValue: '{"theme":{"bg":"#0d0b0a","surface":"#171310","ink":"#f4ede3","accent":"#8a6428","muted":"#a79a8b"}}',
            },
          ],
        }}
      />
    </div>
  );
}
