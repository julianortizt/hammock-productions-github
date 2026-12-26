'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';

const bookingStatuses = [
  'received', 'pending', 'evaluating', 'quote_sent', 'negotiating', 'approved',
  'contract_pending', 'deposit_pending', 'confirmed', 'in_progress', 'completed', 'cancelled',
].map((value) => ({ value, label: value.replace(/_/g, ' ') }));

export default function AdminBookingsPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Contrataciones',
          description: 'Solicitudes, cotizaciones y transiciones de estado. Las transiciones inválidas son rechazadas por el servidor. Descarga la cotización más reciente en PDF.',
          listPath: 'bookings',
          columns: ['eventName', 'eventDate', 'city', 'country', 'status', 'artistName'],
          actions: [
            { label: 'PDF cotización', method: 'GET', path: (row) => `bookings/${row.id}/quote-pdf`, download: true, tone: 'ghost' },
            {
              label: 'Cambiar estado',
              method: 'PATCH',
              path: (row) => `bookings/${row.id}/status`,
              body: (_row, value) => ({ status: value }),
              input: { label: 'Nuevo estado', name: 'status', options: bookingStatuses },
            },
          ],
        }}
      />
      <ResourcePanel
        config={{
          title: 'Eventos',
          description: 'Agenda derivada de contrataciones confirmadas.',
          listPath: 'events',
          columns: ['title', 'startsAt', 'city', 'country', 'status'],
          emptyText: 'No hay eventos registrados.',
        }}
      />
    </div>
  );
}
