'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';

export default function AdminAuditPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Bitácora de auditoría',
          description:
            'Registro de acciones administrativas: actor, acción, entidad afectada, IP y fecha. Es de solo lectura por diseño.',
          listPath: 'audit',
          columns: ['createdAt', 'action', 'entityType', 'entityId', 'actorId', 'ip', 'metadata'],
          emptyText: 'Aún no hay eventos registrados.',
        }}
      />

      <p className="text-xs text-ink/50">
        Los eventos se generan en el servidor mediante un interceptor global. No se pueden editar ni eliminar desde
        la interfaz.
      </p>
    </div>
  );
}
