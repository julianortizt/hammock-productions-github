'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';

const artistField = {
  name: 'artistId',
  label: 'Artista',
  type: 'select' as const,
  optionsPath: 'artists',
  optionValueKey: 'id',
  optionLabelKey: 'stageName',
};

const statuses = ['new', 'analyzing', 'qualified', 'dismissed', 'converted'].map((value) => ({
  value,
  label: value.replace(/_/g, ' '),
}));

export default function AdminMarketPage() {
  return (
    <div className="space-y-6">
      <p className="notice">
        El módulo de mercado no consulta APIs externas sin credenciales. Toda observación y puntaje se registran
        con fuente declarada; el campo <code>dataMode</code> distingue datos internos de estimaciones revisadas.
      </p>
      <ResourcePanel
        config={{
          title: 'Investigación de mercado',
          description: 'Hallazgos verificables con fuente y periodo. El objeto observed debe contener datos concretos.',
          listPath: 'market/research',
          createPath: 'market/research',
          columns: ['country', 'city', 'source', 'observed', 'createdAt'],
          fields: [
            { ...artistField, required: false },
            { name: 'country', label: 'País (ISO 2)', required: true, defaultValue: 'CO' },
            { name: 'city', label: 'Ciudad' },
            { name: 'source', label: 'Fuente', required: true, placeholder: 'observación propia, entrevista, plataforma…' },
            {
              name: 'observed',
              label: 'Datos observados (JSON)',
              type: 'json',
              required: true,
              placeholder: '{"sampleSize":120,"note":"..."}',
            },
            {
              name: 'estimated',
              label: 'Estimaciones (JSON, opcional)',
              type: 'json',
              placeholder: '{"range":[10,20],"assumptions":"..."}',
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Oportunidades',
          description: 'Puntajes 0–100 sobre demanda, crecimiento, afinidad, competencia, monetización, costo de adquisición y contratación.',
          listPath: 'market/opportunities',
          createPath: 'market/opportunities',
          columns: ['title', 'country', 'city', 'totalScore', 'status', 'dataMode'],
          fields: [
            { ...artistField, required: false },
            { name: 'country', label: 'País (ISO 2)', required: true, defaultValue: 'CO' },
            { name: 'city', label: 'Ciudad' },
            { name: 'title', label: 'Título', required: true },
            { name: 'demandScore', label: 'Demanda', type: 'number', required: true },
            { name: 'growthScore', label: 'Crecimiento', type: 'number', required: true },
            { name: 'affinityScore', label: 'Afinidad', type: 'number', required: true },
            { name: 'competitionScore', label: 'Competencia', type: 'number', required: true },
            { name: 'monetizationScore', label: 'Monetización', type: 'number', required: true },
            { name: 'acquisitionCostScore', label: 'Costo de adquisición', type: 'number', required: true },
            { name: 'hiringScore', label: 'Contratación', type: 'number', required: true },
            { name: 'rationale', label: 'Justificación', type: 'textarea', required: true },
            { name: 'dataMode', label: 'Modo de datos', defaultValue: 'internal', hint: 'internal o estimated' },
          ],
          actions: [
            {
              label: 'Estado',
              method: 'PATCH',
              path: (row) => `market/opportunities/${row.id}/status`,
              body: (_row, value) => ({ status: value }),
              input: { label: 'Nuevo estado', name: 'status', options: statuses },
            },
          ],
        }}
      />
    </div>
  );
}
