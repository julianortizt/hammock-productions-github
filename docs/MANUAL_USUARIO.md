# Manual de usuario — Hammock Productions

Guía funcional por rol para operar la plataforma. Para instalación y desarrollo
consulte [`README.md`](../README.md) y [`QUICKSTART.md`](../QUICKSTART.md).

## 1. Roles y permisos

Los permisos se asignan por rol y se validan en el servidor (`@RequirePermissions`).
Un usuario con alcance de organización opera sobre todos los artistas; un usuario
asignado a un artista solo ve y edita los datos de ese artista.

| Rol de semilla | Uso principal |
| --- | --- |
| `superadmin` | Administración de plataforma (`platform:admin`). |
| `admin` | Operación completa de la organización. |
| `manager` | Artistas, contrataciones, contratos, CRM, marketing y finanzas. |
| `finance` | Finanzas, facturación, derechos y regalías. |
| `legal` | Revisión jurídica y firma registrada de contratos. |
| `artist` | Portal de artista: sus propios perfiles, solicitudes y agenda. |

Un administrador puede crear roles personalizados con permisos concretos en
`/admin/usuarios` (pestaña de roles). El catálogo de permisos disponibles se
consulta en la misma pantalla.

## 2. Acceso y seguridad

1. Entre en `/admin/login` con organización (`orgSlug`), correo y contraseña.
2. Si la cuenta tiene MFA activa, la pantalla pedirá el código TOTP de 6 dígitos.
3. Si olvidó la contraseña, use el enlace **¿Olvidaste tu contraseña?** de la
   pantalla de acceso o abra `/recuperar-contrasena`.
   - Se envía un enlace de un solo uso válido por 30 minutos.
   - El envío real requiere `SMTP_*` configurado. Sin SMTP no se simula el correo.
   - Al cambiar la contraseña se revocan todas las sesiones del usuario.
4. En `/admin/seguridad` cada usuario gestiona su MFA (activar, confirmar con
   código, desactivar) y consulta sus sesiones activas con IP, agente y fecha de
   expiración.

Los tokens de acceso se guardan en cookies `HttpOnly`; el refresh token rota en
cada uso y se reutiliza como mecanismo de revocación si se detecta reuso.

## 3. Operación diaria del panel (`/admin`)

- **Resumen (`/admin`)**: indicadores calculados sobre registros reales
  (artistas, talento, contrataciones, contratos, finanzas y notificaciones).
- **Portal de artista (`/admin/portal`)**: vista del usuario con sus artistas
  asignados, solicitudes y agenda.
- **Artistas (`/admin/artistas`)**: ficha maestra (nombre artístico, estado,
  país, ciudad, biografía, color de acento). Crear un artista no publica su sitio.
- **Sitios web (`/admin/sitios`)**: crear sitio desde plantilla. En
  `/admin/sitios/<id>` está el constructor visual: páginas (crear, editar título
  y SEO, eliminar), secciones con formularios por tipo (música, galería, redes,
  noticias, prensa, premios, testimonios, merch), tema, plantillas, dominios,
  versiones y publicar (crea versión restaurable). Cada página se sirve en
  `/artistas/<slug>/<pagina>`. La verificación de dominio usa el registro DNS TXT
  `_hammock-verification.<dominio>`.
- **Música y derechos (`/admin/musica`)**: lanzamientos, grabaciones, obras,
  titulares de derechos, matriz de derechos y licencias.
- **Podcasts (`/admin/podcast` y `/admin/podcast/episodios`)**: podcasts por
  artista y episodios con audio publicado.
- **Talento (`/admin/talento`)**: convocatorias, candidaturas y cambio de etapa.
  El cambio de etapa respeta la máquina de estados del servidor.
- **Contrataciones (`/admin/contrataciones`)**: solicitudes, cambio de estado,
  descarga de cotización PDF y agenda de eventos.
- **Contratos (`/admin/contratos`)**: cree un contrato en **Nuevo contrato**.
  El editor permite elegir una de las 10 plantillas de sistema (5 de Colombia y
  5 de Estados Unidos), rellenar las casillas generales y económicas, añadir
  cláusulas y editar el texto. La vista previa se actualiza al escribir; si
  edita el texto a mano, la vista previa usa ese texto. El botón **Guardar**
  guarda el contrato y **Editar** abre el editor desde el listado. Solo se puede
  editar en borrador o revisión. Desde el editor o el listado se envía a revisión
  legal, se aprueba u observa, se descarga el PDF y se registra la firma interna
  (evidencia con hash, IP y agente). La firma registrada es interna; no sustituye
  firma electrónica cualificada.
- **CRM (`/admin/crm`)**: contactos, oportunidades por etapa y recintos.
- **Marketing (`/admin/marketing`)**: campañas, cuentas sociales, publicaciones
  (borradores con plataformas, aprobación, programación y entrega registrada),
  influencers, métricas y boletines.
  La entrega en redes registra el estado internamente; la publicación automática
  en cada red requiere OAuth y credenciales aprobadas por el proveedor.
- **Comercio (`/admin/comercio`)**: productos por artista con inventario y
  pedidos. El pedido descuenta stock al crearse; el pago solo se marca como
  pagado con webhook firmado de Stripe.
- **Finanzas (`/admin/finanzas`)**: presupuestos, transacciones, comisiones,
  facturas con PDF y registro de pagos con saldo validado.
- **Mercado (`/admin/mercado`)**: investigación con fuente declarada y
  oportunidades con puntajes ponderados y justificación.
- **Usuarios y roles (`/admin/usuarios`)**: alta de usuarios, asignación de rol
  y artista, activación/suspensión, definición de roles y permisos.
- **Seguridad (`/admin/seguridad`)**: MFA TOTP y sesiones activas del usuario.
- **Integraciones (`/admin/integraciones`)**: catálogo honesto de proveedores,
  guardado cifrado (AES-256-GCM) de credenciales y prueba de configuración.
- **Asistente IA (`/admin/ia`)**: borradores para 8 tareas. Toda salida requiere
  revisión humana; el asistente nunca ejecuta pagos, correos ni publicaciones.
- **Auditoría (`/admin/auditoria`)**: bitácora de solo lectura de acciones
  administrativas (actor, acción, entidad, IP, fecha).

## 4. Sitio público y sitio por artista

- Sitio corporativo: `/`, `/nosotros`, `/servicios`, `/artistas`, `/podcasts`,
  `/talento`, `/contrataciones`, `/contacto`, `/carrito`, `/gracias`.
- Cada artista activo con sitio publicado tiene `/artistas/<slug>`, subpáginas
  `/musica`, `/fechas`, `/tienda`, `/galeria` y `/contrataciones`, y las páginas
  personalizadas que cree el constructor en `/artistas/<slug>/<pagina>`.
- En desarrollo el sitio responde también en `<slug>.localhost`; en producción,
  en el dominio verificado por la organización.
- La tienda crea pedidos reales validando stock y moneda. Con `STRIPE_SECRET_KEY`
  redirige a Stripe Checkout; el webhook firmado confirma el pago.
- La analítica web es de primera parte (`POST /api/public/track`), anónima, sin
  IP ni User-Agent en claro, e ignora rutas `/admin`.

## 5. Errores frecuentes

| Síntoma | Causa probable | Acción |
| --- | --- | --- |
| `Sesión no iniciada` | Cookie de acceso ausente o expirada sin refresh | Iniciar sesión de nuevo en `/admin/login`. |
| `Permisos insuficientes: ...` | El rol no incluye el permiso | Ajustar el rol en `/admin/usuarios`. |
| `No se puede confirmar sin una cotización aceptada` | Falta aceptar cotización | Crear y aceptar cotización antes de confirmar. |
| Correo no llega | `SMTP_*` no configurado | Configurar SMTP en el servidor; el correo no se simula. |
| Pago queda `pending` | Falta `STRIPE_SECRET_KEY` / webhook | Configurar claves o confirmar por medio manual registrado. |
| IA responde 503 | `AI_SERVICE_URL` no configurado o servicio caído | Levantar `apps/ai` y revisar la variable. |
