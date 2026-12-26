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

const productTypes = [
  { value: 'merch', label: 'Merchandising' },
  { value: 'vinyl', label: 'Vinilo' },
  { value: 'cd', label: 'CD' },
  { value: 'ticket', label: 'Entrada' },
  { value: 'digital', label: 'Digital' },
  { value: 'experience', label: 'Experiencia' },
];

const productStatuses = [
  { value: 'draft', label: 'Borrador' },
  { value: 'active', label: 'Activo' },
  { value: 'archived', label: 'Archivado' },
];

const orderStatuses = ['pending', 'paid', 'fulfilled', 'cancelled', 'refunded'].map((value) => ({
  value,
  label: value,
}));

export default function AdminCommercePage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Catálogo de productos',
          description:
            'Tienda por artista con inventario y precio. Un producto en borrador no puede venderse hasta activarse.',
          listPath: 'commerce/products',
          createPath: 'commerce/products',
          columns: ['name', 'sku', 'type', 'price', 'currency', 'stock', 'status', 'artistName'],
          fields: [
            artistField,
            { name: 'sku', label: 'SKU', required: true, placeholder: 'CAM-VAL-01' },
            { name: 'name', label: 'Nombre', required: true },
            { name: 'description', label: 'Descripción', type: 'textarea' },
            { name: 'type', label: 'Tipo', type: 'select', options: productTypes, defaultValue: 'merch' },
            { name: 'price', label: 'Precio', type: 'number', required: true },
            { name: 'currency', label: 'Moneda', defaultValue: 'COP' },
            { name: 'stock', label: 'Inventario', type: 'number' },
            { name: 'imageUrl', label: 'Imagen (URL)', type: 'url' },
            { name: 'status', label: 'Estado', type: 'select', options: productStatuses, defaultValue: 'draft' },
          ],
          actions: [
            {
              label: 'Estado',
              method: 'PATCH',
              path: (row) => `commerce/products/${row.id}`,
              body: (_row, value) => ({ status: value }),
              input: { label: 'Nuevo estado', name: 'status', options: productStatuses },
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Pedidos',
          description:
            'Pedidos registrados con sus totales. El pago se confirma con referencia del proveedor; no se marca como pagado sin evidencia.',
          listPath: 'commerce/orders',
          columns: ['number', 'customerName', 'customerEmail', 'total', 'currency', 'status', 'createdAt'],
          actions: [
            {
              label: 'Estado',
              method: 'PATCH',
              path: (row) => `commerce/orders/${row.id}/status`,
              body: (_row, value) => ({ status: value }),
              input: { label: 'Nuevo estado', name: 'status', options: orderStatuses },
            },
          ],
        }}
      />
    </div>
  );
}
