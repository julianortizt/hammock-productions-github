'use client';

import { ResourcePanel } from '@/components/admin/resource-panel';

export default function AdminUsersPage() {
  return (
    <div className="space-y-10">
      <ResourcePanel
        config={{
          title: 'Usuarios',
          description:
            'Altas y cambios de estado. El rol se asigna al crear; los permisos se validan en el servidor en cada petición.',
          listPath: 'users',
          createPath: 'users',
          columns: ['fullName', 'email', 'status', 'mfaEnabled', 'assignments', 'lastLoginAt'],
          fields: [
            { name: 'fullName', label: 'Nombre completo', required: true },
            { name: 'email', label: 'Correo', type: 'email', required: true },
            { name: 'password', label: 'Contraseña inicial', required: true, hint: 'Mínimo 12 caracteres.' },
            {
              name: 'roleKey',
              label: 'Rol',
              type: 'select',
              required: true,
              optionsPath: 'roles',
              optionValueKey: 'key',
              optionLabelKey: 'name',
            },
            {
              name: 'artistId',
              label: 'Artista asignado (opcional)',
              type: 'select',
              optionsPath: 'artists',
              optionValueKey: 'id',
              optionLabelKey: 'stageName',
            },
          ],
          actions: [
            {
              label: 'Activar',
              method: 'PATCH',
              path: (row) => `users/${row.id}`,
              body: () => ({ status: 'active' }),
            },
            {
              label: 'Suspender',
              method: 'PATCH',
              path: (row) => `users/${row.id}`,
              body: () => ({ status: 'suspended' }),
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Roles',
          description:
            'Roles de la organización. Los roles de sistema no se eliminan desde aquí; los permisos se guardan por módulo.',
          listPath: 'roles',
          createPath: 'roles',
          columns: ['name', 'key', 'description', 'isSystem', 'createdAt'],
          fields: [
            { name: 'key', label: 'Clave', required: true, placeholder: 'manager-regional' },
            { name: 'name', label: 'Nombre', required: true },
            { name: 'description', label: 'Descripción', type: 'textarea' },
            {
              name: 'permissions',
              label: 'Permisos',
              type: 'multi-select',
              required: true,
              optionsPath: 'permissions',
              optionValueKey: 'key',
              optionLabelKey: 'key',
              hint: 'Selecciona uno o varios con Ctrl/Cmd.',
            },
          ],
        }}
      />

      <ResourcePanel
        config={{
          title: 'Catálogo de permisos',
          description: 'Permisos disponibles en la plataforma, agrupados por módulo.',
          listPath: 'permissions',
          columns: ['key', 'module', 'description'],
        }}
      />
    </div>
  );
}
