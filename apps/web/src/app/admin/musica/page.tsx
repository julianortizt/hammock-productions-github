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

const releaseTypes = [
  { value: 'single', label: 'Sencillo' },
  { value: 'ep', label: 'EP' },
  { value: 'album', label: 'Álbum' },
];

export default function AdminMusicPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Lanzamientos',
          description:
            'Sencillos, EP y álbumes con fechas, UPC y distribuidor. Los códigos se registran cuando existen; no se generan automáticamente.',
          listPath: 'music/releases',
          createPath: 'music/releases',
          columns: ['title', 'type', 'releaseDate', 'upc', 'distributor', 'status', 'artistId'],
          fields: [
            artistField,
            { name: 'title', label: 'Título', required: true },
            { name: 'type', label: 'Tipo', type: 'select', options: releaseTypes, defaultValue: 'single' },
            { name: 'releaseDate', label: 'Fecha de lanzamiento', type: 'date' },
            { name: 'upc', label: 'UPC/EAN' },
            { name: 'coverUrl', label: 'Portada (URL)', type: 'url' },
            { name: 'distributor', label: 'Distribuidor' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Grabaciones',
          description:
            'Fonogramas con ISRC, duración y máster. Se vinculan a una obra cuando la composición está registrada.',
          listPath: 'music/recordings',
          createPath: 'music/recordings',
          columns: ['title', 'version', 'isrc', 'durationSeconds', 'releaseDate', 'artistId'],
          fields: [
            artistField,
            { name: 'title', label: 'Título', required: true },
            { name: 'version', label: 'Versión', placeholder: 'original, acústica…' },
            { name: 'isrc', label: 'ISRC' },
            { name: 'durationSeconds', label: 'Duración (segundos)', type: 'number' },
            { name: 'releaseDate', label: 'Fecha', type: 'date' },
            { name: 'masterUrl', label: 'Máster (URL)', type: 'url' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Obras y composiciones',
          description:
            'Obras musicales con ISWC e idioma. La titularidad se declara por separado en la matriz de derechos.',
          listPath: 'music/works',
          createPath: 'music/works',
          columns: ['title', 'iswc', 'language', 'genreId', 'createdAt'],
          fields: [
            { name: 'title', label: 'Título', required: true },
            { name: 'iswc', label: 'ISWC' },
            { name: 'language', label: 'Idioma', defaultValue: 'es' },
            { name: 'lyrics', label: 'Letra', type: 'textarea' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Titulares de derechos',
          description: 'Personas o empresas titulares de derechos sobre obras y fonogramas.',
          listPath: 'music/rights-holders',
          createPath: 'music/rights-holders',
          columns: ['name', 'type', 'taxId', 'email', 'country'],
          fields: [
            { name: 'name', label: 'Nombre', required: true },
            {
              name: 'type',
              label: 'Tipo',
              type: 'select',
              options: [
                { value: 'person', label: 'Persona' },
                { value: 'company', label: 'Empresa' },
              ],
              defaultValue: 'person',
            },
            { name: 'taxId', label: 'Identificación fiscal' },
            { name: 'email', label: 'Correo', type: 'email' },
            { name: 'country', label: 'País (ISO 2)', defaultValue: 'CO' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Matriz de derechos',
          description:
            'Participaciones por titular, tipo de derecho y territorio. La suma de porcentajes debe validarse en revisión jurídica.',
          listPath: 'music/rights-assignments',
          createPath: 'music/rights-assignments',
          columns: ['rightType', 'sharePercent', 'territory', 'holderId', 'workId', 'recordingId'],
          fields: [
            {
              name: 'holderId',
              label: 'Titular',
              type: 'select',
              required: true,
              optionsPath: 'music/rights-holders',
              optionValueKey: 'id',
              optionLabelKey: 'name',
            },
            {
              name: 'rightType',
              label: 'Tipo de derecho',
              type: 'select',
              required: true,
              options: [
                { value: 'composition', label: 'Composición' },
                { value: 'lyrics', label: 'Letra' },
                { value: 'master', label: 'Fonograma' },
                { value: 'performance', label: 'Interpretación' },
                { value: 'sync', label: 'Sincronización' },
              ],
            },
            { name: 'sharePercent', label: 'Porcentaje', type: 'number', required: true },
            { name: 'territory', label: 'Territorio', defaultValue: 'CO' },
            { name: 'startDate', label: 'Inicio', type: 'date' },
            { name: 'endDate', label: 'Fin', type: 'date' },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Licencias',
          description: 'Usos autorizados por territorio y tipo de explotación, con tarifa registrada cuando aplica.',
          listPath: 'music/licenses',
          createPath: 'music/licenses',
          columns: ['licenseeName', 'usageType', 'territory', 'startDate', 'endDate', 'feeAmount', 'currency'],
          fields: [
            { name: 'licenseeName', label: 'Licenciatario', required: true },
            { name: 'usageType', label: 'Tipo de uso', required: true, placeholder: 'sincronización, streaming…' },
            { name: 'territory', label: 'Territorio', required: true, defaultValue: 'CO' },
            { name: 'startDate', label: 'Inicio', type: 'date' },
            { name: 'endDate', label: 'Fin', type: 'date' },
            { name: 'feeAmount', label: 'Tarifa', type: 'number' },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
          ],
        }}
      />
    </div>
  );
}
