import { config as loadEnv } from 'dotenv';
loadEnv({ path: '../../.env' });
loadEnv();
import { eq, and, isNull } from 'drizzle-orm';
import { createDatabase } from './index';
import {
  organizations,
  users,
  roles,
  permissions,
  rolePermissions,
  userRoles,
  genres,
  artistTemplates,
  contractTemplates,
  artists,
  artistProfiles,
  artistBrands,
  websites,
  websitePages,
  websiteSections,
  talentCalls,
  talentCriteria,
  talentApplications,
  talentEvaluations,
  campaigns,
  bookings,
  contacts,
  transactions,
  orgSettings,
  podcasts,
  podcastEpisodes,
  products,
} from './schema';
import { hashPassword } from '@hammock/security';

const db = createDatabase();
const orgSlug = process.env.SEED_ORG_SLUG ?? process.env.DEFAULT_ORG_SLUG ?? 'cumbre';

const PERMISSIONS: Array<{ key: string; module: string; description: string }> = [
  { key: 'platform:admin', module: 'platform', description: 'Administración de la plataforma' },
  { key: 'org:read', module: 'org', description: 'Ver organización' },
  { key: 'org:write', module: 'org', description: 'Editar organización y ajustes' },
  { key: 'user:read', module: 'user', description: 'Ver usuarios' },
  { key: 'user:write', module: 'user', description: 'Crear y editar usuarios y roles' },
  { key: 'artist:read', module: 'artist', description: 'Ver artistas' },
  { key: 'artist:write', module: 'artist', description: 'Crear y editar artistas' },
  { key: 'talent:read', module: 'talent', description: 'Ver candidaturas y convocatorias' },
  { key: 'talent:write', module: 'talent', description: 'Gestionar candidaturas y evaluaciones' },
  { key: 'website:read', module: 'website', description: 'Ver sitios de artistas' },
  { key: 'website:write', module: 'website', description: 'Editar sitios y plantillas' },
  { key: 'website:publish', module: 'website', description: 'Publicar sitios y restaurar versiones' },
  { key: 'music:read', module: 'music', description: 'Ver catálogo musical' },
  { key: 'music:write', module: 'music', description: 'Gestionar obras, grabaciones y lanzamientos' },
  { key: 'contract:read', module: 'contract', description: 'Ver contratos y plantillas' },
  { key: 'contract:write', module: 'contract', description: 'Crear y editar contratos' },
  { key: 'contract:sign', module: 'contract', description: 'Registrar firmas de contratos' },
  { key: 'booking:read', module: 'booking', description: 'Ver solicitudes y eventos' },
  { key: 'booking:write', module: 'booking', description: 'Gestionar solicitudes y cotizaciones' },
  { key: 'booking:approve', module: 'booking', description: 'Confirmar contrataciones' },
  { key: 'crm:read', module: 'crm', description: 'Ver contactos y oportunidades' },
  { key: 'crm:write', module: 'crm', description: 'Gestionar contactos y oportunidades' },
  { key: 'campaign:read', module: 'campaign', description: 'Ver campañas' },
  { key: 'campaign:write', module: 'campaign', description: 'Crear y editar campañas' },
  { key: 'campaign:approve', module: 'campaign', description: 'Aprobar campañas y presupuestos' },
  { key: 'social:read', module: 'social', description: 'Ver cuentas y publicaciones' },
  { key: 'social:write', module: 'social', description: 'Gestionar publicaciones y calendario' },
  { key: 'social:publish', module: 'social', description: 'Programar y ejecutar publicaciones aprobadas' },
  { key: 'analytics:read', module: 'analytics', description: 'Ver métricas y reportes' },
  { key: 'finance:read', module: 'finance', description: 'Ver finanzas' },
  { key: 'finance:write', module: 'finance', description: 'Registrar movimientos y presupuestos' },
  { key: 'finance:approve', module: 'finance', description: 'Aprobar liquidaciones y pagos' },
  { key: 'royalty:read', module: 'royalty', description: 'Ver derechos y regalías' },
  { key: 'royalty:write', module: 'royalty', description: 'Gestionar derechos y liquidaciones de regalías' },
  { key: 'market:read', module: 'market', description: 'Ver investigación de mercados' },
  { key: 'market:write', module: 'market', description: 'Ejecutar investigación y oportunidades' },
  { key: 'ai:use', module: 'ai', description: 'Usar asistentes de IA' },
  { key: 'audit:read', module: 'audit', description: 'Consultar auditoría' },
  { key: 'integration:read', module: 'integration', description: 'Ver integraciones' },
  { key: 'integration:write', module: 'integration', description: 'Configurar integraciones' },
  { key: 'file:read', module: 'file', description: 'Descargar archivos' },
  { key: 'file:write', module: 'file', description: 'Subir archivos' },
  { key: 'product:read', module: 'product', description: 'Ver tienda y pedidos' },
  { key: 'product:write', module: 'product', description: 'Gestionar tienda y pedidos' },
  { key: 'podcast:read', module: 'podcast', description: 'Ver podcasts de artistas' },
  { key: 'podcast:write', module: 'podcast', description: 'Gestionar podcasts y episodios' },
];

const ROLE_MATRIX: Record<string, { name: string; description: string; perms: string[] }> = {
  superadmin: { name: 'Superadministrador', description: 'Control total de la organización', perms: ['*'] },
  admin: { name: 'Administrador general', description: 'Operación completa salvo plataforma', perms: PERMISSIONS.map((p) => p.key).filter((k) => k !== 'platform:admin') },
  artistic_director: {
    name: 'Director artístico',
    description: 'Desarrollo artístico, talento y sitios',
    perms: ['artist:read', 'artist:write', 'talent:read', 'talent:write', 'website:read', 'website:write', 'website:publish', 'music:read', 'music:write', 'market:read', 'market:write', 'analytics:read', 'ai:use', 'file:read', 'file:write', 'podcast:read', 'podcast:write'],
  },
  representative: {
    name: 'Representante',
    description: 'Gestión comercial de artistas asignados',
    perms: ['artist:read', 'booking:read', 'booking:write', 'crm:read', 'crm:write', 'contract:read', 'analytics:read', 'ai:use', 'file:read'],
  },
  manager: {
    name: 'Manager',
    description: 'Carrera, agenda y campañas de artistas asignados',
    perms: ['artist:read', 'artist:write', 'booking:read', 'booking:write', 'crm:read', 'crm:write', 'contract:read', 'campaign:read', 'campaign:write', 'social:read', 'social:write', 'social:publish', 'analytics:read', 'ai:use', 'file:read', 'file:write'],
  },
  producer: {
    name: 'Productor musical',
    description: 'Producción, catálogo y créditos',
    perms: ['artist:read', 'music:read', 'music:write', 'royalty:read', 'file:read', 'file:write', 'ai:use'],
  },
  marketing_director: {
    name: 'Director de marketing',
    description: 'Estrategia, campañas y mercados',
    perms: ['artist:read', 'website:read', 'campaign:read', 'campaign:write', 'campaign:approve', 'social:read', 'social:write', 'social:publish', 'analytics:read', 'market:read', 'market:write', 'ai:use', 'file:read', 'file:write'],
  },
  community_manager: {
    name: 'Community manager',
    description: 'Contenido y comunidad',
    perms: ['artist:read', 'campaign:read', 'social:read', 'social:write', 'analytics:read', 'ai:use', 'file:read', 'file:write'],
  },
  designer: {
    name: 'Diseñador',
    description: 'Identidad visual y sitios',
    perms: ['artist:read', 'website:read', 'website:write', 'file:read', 'file:write'],
  },
  audiovisual_editor: {
    name: 'Editor audiovisual',
    description: 'Material audiovisual',
    perms: ['artist:read', 'website:read', 'social:read', 'file:read', 'file:write'],
  },
  finance: {
    name: 'Departamento financiero',
    description: 'Finanzas, regalías y facturación',
    perms: ['artist:read', 'booking:read', 'contract:read', 'finance:read', 'finance:write', 'finance:approve', 'royalty:read', 'royalty:write', 'analytics:read', 'file:read'],
  },
  legal: {
    name: 'Departamento jurídico',
    description: 'Contratos y cumplimiento',
    perms: ['artist:read', 'contract:read', 'contract:write', 'contract:sign', 'royalty:read', 'audit:read', 'file:read', 'file:write'],
  },
  admin_assistant: {
    name: 'Asistente administrativo',
    description: 'Apoyo operativo',
    perms: ['artist:read', 'talent:read', 'booking:read', 'booking:write', 'crm:read', 'crm:write', 'file:read', 'file:write'],
  },
  artist: {
    name: 'Artista',
    description: 'Acceso al portal del artista asignado',
    perms: ['artist:read', 'website:read', 'website:write', 'music:read', 'analytics:read', 'ai:use', 'file:read', 'file:write'],
  },
  auditor: {
    name: 'Auditor',
    description: 'Lectura y auditoría',
    perms: ['org:read', 'user:read', 'artist:read', 'talent:read', 'website:read', 'music:read', 'contract:read', 'booking:read', 'crm:read', 'campaign:read', 'social:read', 'analytics:read', 'finance:read', 'royalty:read', 'market:read', 'audit:read', 'integration:read', 'file:read'],
  },
  client: {
    name: 'Cliente contratante',
    description: 'Reservado para el portal de contratantes (acceso por invitación, sin permisos internos)',
    perms: [],
  },
};

interface GenreSeed {
  key: string;
  name: string;
  description?: string;
}

const GENRES: GenreSeed[] = [
  { key: 'musica-popular', name: 'Música popular' },
  { key: 'regional-mexicano', name: 'Regional mexicano' },
  { key: 'vallenato', name: 'Vallenato' },
  { key: 'ranchera', name: 'Ranchera' },
  { key: 'nortena', name: 'Música norteña' },
  { key: 'banda', name: 'Banda' },
  { key: 'corridos', name: 'Corridos' },
  { key: 'cumbia', name: 'Cumbia' },
  { key: 'salsa', name: 'Salsa' },
  { key: 'bachata', name: 'Bachata' },
  { key: 'merengue', name: 'Merengue' },
  { key: 'reggaeton', name: 'Reguetón' },
  { key: 'pop-latino', name: 'Pop latino' },
  { key: 'urbana', name: 'Música urbana' },
  { key: 'tropical', name: 'Música tropical' },
  { key: 'balada', name: 'Balada' },
  { key: 'otros', name: 'Otros géneros' },
  { key: 'k-pop', name: 'K-pop', description: 'K-pop · Corea del Sur' },
  { key: 'reggae', name: 'Reggae', description: 'Reggae · Jamaica' },
  { key: 'afrobeats', name: 'Afrobeats', description: 'Afrobeats · Nigeria' },
  { key: 'samba', name: 'Samba', description: 'Samba · Brasil' },
];

const TEMPLATES = [
  {
    key: 'editorial-cobre',
    name: 'Editorial Cobre',
    genreKey: 'musica-popular',
    description: 'Estética editorial cálida, tipografía serif y fotografía cinematográfica.',
    config: {
      theme: { bg: '#0d0b0a', surface: '#171310', ink: '#f4ede3', accent: '#c8552b', muted: '#a79a8b', display: 'Cormorant Garamond', body: 'Manrope' },
      layout: 'editorial',
    },
  },
  {
    key: 'tierra-viva',
    name: 'Tierra Viva',
    genreKey: 'vallenato',
    description: 'Identidad cultural, texturas cálidas y narrativa de raíz.',
    config: {
      theme: { bg: '#14100b', surface: '#201a12', ink: '#f6ecd9', accent: '#d9a441', muted: '#b5a488', display: 'Fraunces', body: 'Manrope' },
      layout: 'narrative',
    },
  },
  {
    key: 'pulso-nocturno',
    name: 'Pulso Nocturno',
    genreKey: 'urbana',
    description: 'Contraste alto, movimiento y composición contemporánea.',
    config: {
      theme: { bg: '#07070a', surface: '#101018', ink: '#f5f5f7', accent: '#7c5cff', muted: '#9a9aab', display: 'Space Grotesk', body: 'Manrope' },
      layout: 'kinetic',
    },
  },
  {
    key: 'linea-clara',
    name: 'Línea Clara',
    genreKey: 'pop-latino',
    description: 'Minimalismo editorial, aire y elegancia.',
    config: {
      theme: { bg: '#f7f4ef', surface: '#ffffff', ink: '#151412', accent: '#b23a48', muted: '#6f6a62', display: 'Cormorant Garamond', body: 'Manrope' },
      layout: 'minimal',
    },
  },
  {
    key: 'raiz-abierta',
    name: 'Raíz Abierta',
    genreKey: 'tropical',
    description: 'Color, ritmo y composición orgánica.',
    config: {
      theme: { bg: '#0b1412', surface: '#10201b', ink: '#f1f5ef', accent: '#e07a3f', muted: '#9db3a8', display: 'Fraunces', body: 'Manrope' },
      layout: 'organic',
    },
  },
];

const CONTRACT_DISCLAIMER =
  '\n\nAVISO LEGAL: Esta plantilla es una base documental de uso interno y no constituye asesoría jurídica. Debe ser revisada y ajustada por un abogado habilitado en la jurisdicción aplicable antes de su firma. Las referencias normativas pueden cambiar; verifique la vigencia de las normas citadas.';

interface ContractTemplateSeed {
  key: string;
  name: string;
  type: string;
  jurisdiction: string;
  variables: string[];
  body: string;
}

const CONTRACT_TEMPLATES: ContractTemplateSeed[] = [
  {
    key: 'co-representacion-artistica',
    name: 'Colombia · Representación y management artístico',
    type: 'management',
    jurisdiction: 'CO',
    variables: [
      'artistName',
      'artistIdNumber',
      'artistAddress',
      'counterpartyName',
      'counterpartyTaxId',
      'startDate',
      'endDate',
      'territory',
      'commissionRate',
      'commissionBase',
      'advanceAmount',
      'paymentTerms',
      'noticePeriod',
      'governingLaw',
    ],
    body: `CONTRATO DE REPRESENTACIÓN ARTÍSTICA Y MANAGEMENT

Entre {{artistName}}, identificado(a) con documento {{artistIdNumber}}, con domicilio en {{artistAddress}} (el “Artista”), y {{counterpartyName}}, identificada con NIT {{counterpartyTaxId}} (el “Manager”), se celebra el presente contrato el {{startDate}}, regido por las siguientes cláusulas:

PRIMERA. OBJETO. El Artista otorga al Manager la representación artística y de management para la promoción, negociación y desarrollo de su carrera musical, incluyendo contrataciones en vivo, grabaciones, licencias, prensa, marca y patrocinios.

SEGUNDA. VIGENCIA. El contrato tendrá una duración desde el {{startDate}} hasta el {{endDate}}. Podrá prorrogarse por acuerdo escrito de las partes.

TERCERA. TERRITORIO. El alcance territorial será: {{territory}}.

CUARTA. EXCLUSIVIDAD. La representación se otorga en los términos de exclusividad pactados en el anexo comercial. El Artista no podrá suscribir acuerdos que colisionen con el objeto de este contrato durante su vigencia.

QUINTA. REMUNERACIÓN. El Manager percibirá una comisión del {{commissionRate}}% sobre {{commissionBase}}, calculada sobre los ingresos brutos efectivamente recaudados. Anticipo pactado: {{advanceAmount}}. Forma de pago: {{paymentTerms}}.

SEXTA. OBLIGACIONES DEL ARTISTA. Cumplir los compromisos artísticos, mantener disponibilidad para ensayos y presentaciones, entregar material promocional y respetar los derechos de terceros.

SÉPTIMA. OBLIGACIONES DEL MANAGER. Gestionar profesionalmente la carrera, rendir cuentas mensuales, registrar los ingresos y gastos y no comprometer al Artista más allá de lo autorizado por escrito.

OCTAVA. DERECHOS DE AUTOR Y CONEXOS. La titularidad de obras y grabaciones se mantiene en cabeza de sus titulares conforme a la Ley 23 de 1982, la Ley 1915 de 2018 y la Decisión Andina 351 de 1993. El Manager no adquiere derechos sobre las obras por razón de este contrato.

NOVENA. DATOS PERSONALES. El tratamiento de datos se sujetará a la Ley 1581 de 2012 y al Decreto 1377 de 2013; el Artista autoriza el uso necesario para la ejecución del contrato.

DÉCIMA. ESPECTÁCULOS PÚBLICOS. Las presentaciones en vivo se coordinarán conforme a la Ley 1493 de 2011 y la normativa municipal aplicable.

UNDÉCIMA. TERMINACIÓN. Cualquiera de las partes podrá terminar el contrato con aviso previo de {{noticePeriod}} días, sin perjuicio de las comisiones causadas sobre contratos ya celebrados durante la vigencia.

DUODÉCIMA. LEY APLICABLE Y RESOLUCIÓN DE CONFLICTOS. Este contrato se rige por las leyes de la República de Colombia, en especial el Código Civil y el Código de Comercio. Las partes procurarán solución directa y, en su defecto, acudirán a la jurisdicción de {{governingLaw}}.

DÉCIMOTERCERA. ANEXOS. Hacen parte del contrato el rider técnico, el plan de trabajo y la matriz de comisiones acordada.`,
  },
  {
    key: 'co-produccion-fonografica',
    name: 'Colombia · Producción y grabación fonográfica',
    type: 'recording',
    jurisdiction: 'CO',
    variables: [
      'artistName',
      'counterpartyName',
      'counterpartyTaxId',
      'projectName',
      'startDate',
      'endDate',
      'territory',
      'advanceAmount',
      'royaltyRate',
      'publishingSplit',
      'mechanicalRate',
      'paymentTerms',
      'recordingsCount',
      'governingLaw',
    ],
    body: `CONTRATO DE PRODUCCIÓN Y GRABACIÓN FONOGRÁFICA

Entre {{artistName}} (el “Artista”) y {{counterpartyName}}, NIT {{counterpartyTaxId}} (el “Productor Fonográfico”), se celebra el presente contrato el {{startDate}} para el proyecto musical denominado “{{projectName}}”.

PRIMERA. OBJETO. El Artista prestará sus servicios vocales e interpretativos y el Productor Fonográfico financiará, dirigirá y ejecutará la grabación, mezcla y masterización de {{recordingsCount}} fonogramas.

SEGUNDA. VIGENCIA. Desde el {{startDate}} hasta el {{endDate}}, o hasta la entrega del máster conforme al cronograma.

TERCERA. TERRITORIO. {{territory}}.

CUARTA. ANTICIPO. El Productor Fonográfico pagará un anticipo de {{advanceAmount}}, recuperable contra regalías, en los términos de pago: {{paymentTerms}}.

QUINTA. REGALÍAS. El Artista recibirá el {{royaltyRate}}% de los ingresos netos que efectivamente recaude el Productor Fonográfico por explotación de los fonogramas. La participación editorial será {{publishingSplit}}% y la tasa mecánica de referencia será {{mechanicalRate}}.

SEXTA. PROPIEDAD DE LOS FONOGRAMAS. La titularidad de las grabaciones maestras y de los derechos conexos se pacta conforme al anexo de licencia. El Artista conserva los derechos morales e intelectuales sobre sus obras.

SÉPTIMA. ENTREGA Y APROBACIÓN. El Productor entregará los másteres en formato de alta calidad; el Artista tendrá un plazo razonable para aprobar la mezcla final.

OCTAVA. CRÉDITOS. Los créditos de producción, composición e interpretación se incluirán en los metadatos y materiales promocionales.

NOVENA. GARANTÍAS. El Artista declara que sus aportes son originales o cuenta con autorización, y el Productor garantiza el uso de licencias de terceros (beats, samples, software).

DÉCIMA. REGALÍAS Y CONTABILIDAD. El Productor llevará registros y rendirá cuentas semestrales. El Artista podrá auditar mediante contador independiente con aviso previo.

UNDÉCIMA. DERECHOS DE AUTOR. Se aplican la Ley 23 de 1982, la Ley 1915 de 2018 y la Decisión Andina 351 de 1993. La gestión colectiva podrá realizarse ante la sociedad de gestión correspondiente.

DUODÉCIMA. TERMINACIÓN. El incumplimiento grave faculta a la parte cumplida para terminar el contrato y reclamar los perjuicios causados.

DÉCIMOTERCERA. LEY APLICABLE. Leyes de la República de Colombia; jurisdicción de {{governingLaw}}.`,
  },
  {
    key: 'co-presentacion-en-vivo',
    name: 'Colombia · Presentación en vivo (booking)',
    type: 'live',
    jurisdiction: 'CO',
    variables: [
      'artistName',
      'promoterName',
      'promoterTaxId',
      'eventName',
      'eventDate',
      'venue',
      'city',
      'feeAmount',
      'currency',
      'depositPercent',
      'paymentTerms',
      'setDuration',
      'governingLaw',
    ],
    body: `CONTRATO DE PRESENTACIÓN ARTÍSTICA EN VIVO

Entre {{artistName}} (el “Artista”) y {{promoterName}}, NIT {{promoterTaxId}} (el “Promotor”), se celebra este contrato para la presentación del evento “{{eventName}}”.

PRIMERA. FECHA Y LUGAR. La presentación se realizará el {{eventDate}} en {{venue}}, ubicado en {{city}}. Duración del show: {{setDuration}}.

SEGUNDA. CACHÉ. El Promotor pagará al Artista la suma de {{feeAmount}} {{currency}}. Anticipo: {{depositPercent}}% a la firma. Saldo: {{paymentTerms}}, contra entrega del show o según acuerdo escrito.

TERCERA. OBLIGACIONES DEL PROMOTOR. Gestionar permisos, logística, sonido, iluminación, seguridad, hospitality y el rider técnico. Tramitar las licencias de espectáculos públicos conforme a la Ley 1493 de 2011 y la normativa local.

CUARTA. OBLIGACIONES DEL ARTISTA. Presentarse puntualmente, ejecutar el repertorio acordado y permitir el uso de imagen y nombre para la promoción del evento dentro del territorio pactado.

QUINTA. DERECHOS DE EJECUCIÓN PÚBLICA. El Promotor gestionará el pago de derechos de autor y conexos por ejecución pública ante las sociedades de gestión colectiva competentes, conforme a la Ley 23 de 1982 y la Ley 1915 de 2018.

SEXTA. CANCELACIÓN. Si el Artista cancela sin causa justificada, devolverá el anticipo y responderá según la ley. Si cancela el Promotor, pagará el anticipo y el porcentaje del caché pactado en el anexo. Fuerza mayor: reprogramación dentro de los 90 días siguientes.

SÉPTIMA. IMAGEN Y GRABACIÓN. No se podrá grabar, transmitir ni comercializar el show sin autorización escrita del Artista y de sus titulares.

OCTAVA. IMPUESTOS. Cada parte asumirá sus obligaciones tributarias y de retención en la fuente ante la DIAN según la normativa vigente.

NOVENA. LEY APLICABLE. Leyes de Colombia; jurisdicción de {{governingLaw}}.`,
  },
  {
    key: 'co-edicion-musical',
    name: 'Colombia · Edición musical y coedición',
    type: 'publishing',
    jurisdiction: 'CO',
    variables: [
      'artistName',
      'counterpartyName',
      'counterpartyTaxId',
      'startDate',
      'endDate',
      'territory',
      'advanceAmount',
      'publishingSplit',
      'songwriterShare',
      'paymentTerms',
      'governingLaw',
    ],
    body: `CONTRATO DE EDICIÓN MUSICAL Y COEDICIÓN

Entre {{artistName}} (el “Autor”) y {{counterpartyName}}, NIT {{counterpartyTaxId}} (el “Editor”), se celebra el presente contrato el {{startDate}}.

PRIMERA. OBJETO. El Autor otorga al Editor los derechos de edición sobre las obras musicales que se relacionan en el anexo, para su explotación económica en el territorio {{territory}}.

SEGUNDA. VIGENCIA. Desde el {{startDate}} hasta el {{endDate}}. Los derechos cedidos revertirán al Autor al vencimiento, salvo prórroga escrita.

TERCERA. PARTICIPACIÓN. El Editor percibirá el {{publishingSplit}}% y el Autor el {{songwriterShare}}% de los ingresos editoriales netos. Anticipo editorial: {{advanceAmount}}, recuperable contra regalías. Pagos: {{paymentTerms}}.

CUARTA. PLATAFORMAS DIGITALES. El Editor administrará la recaudación de plataformas digitales dentro del territorio y rendirá cuentas semestrales con detalle por fuente.

QUINTA. DERECHOS MORALES. Los derechos morales son inalienables e irrenunciables conforme a la Ley 23 de 1982 y la Decisión Andina 351 de 1993. El Editor respetará la integridad y paternidad de las obras.

SEXTA. REGISTRO Y GESTIÓN COLECTIVA. El Autor podrá afiliarse a la sociedad de gestión colectiva correspondiente. El Editor no impedirá la gestión de los derechos no cedidos.

SÉPTIMA. RENDICIÓN DE CUENTAS Y AUDITORÍA. El Editor entregará reportes semestrales y permitirá auditoría con aviso previo de 15 días.

OCTAVA. REVERSIÓN. Si el Editor no explota comercialmente las obras en un plazo de 24 meses, el Autor podrá solicitar la reversión de los derechos cedidos.

NOVENA. LEY APLICABLE. Leyes de Colombia; jurisdicción de {{governingLaw}}. Se aplican la Ley 23 de 1982 y la Ley 1915 de 2018.`,
  },
  {
    key: 'co-licencia-sincronizacion',
    name: 'Colombia · Licencia de sincronización',
    type: 'synchronization',
    jurisdiction: 'CO',
    variables: [
      'artistName',
      'licenseeName',
      'licenseeTaxId',
      'workTitle',
      'audiovisualWork',
      'licenseFee',
      'currency',
      'licenseTerm',
      'media',
      'territory',
      'musicCue',
      'governingLaw',
    ],
    body: `LICENCIA DE SINCRONIZACIÓN DE OBRA MUSICAL

Entre {{artistName}} (el “Licenciante”) y {{licenseeName}}, NIT {{licenseeTaxId}} (el “Licenciatario”), se celebra esta licencia para la obra musical “{{workTitle}}”.

PRIMERA. OBJETO. El Licenciante autoriza la sincronización de la obra en la producción audiovisual “{{audiovisualWork}}”, limitada al fragmento y uso descritos: {{musicCue}}.

SEGUNDA. MEDIOS Y TERRITORIO. Medios autorizados: {{media}}. Territorio: {{territory}}.

TERCERA. VIGENCIA. Plazo de licencia: {{licenseTerm}}. Los usos promocionales del tráiler podrán extenderse por 12 meses salvo pacto distinto.

CUARTA. PRECIO. El Licenciatario pagará {{licenseFee}} {{currency}}, libre de deducciones, dentro de los 15 días siguientes a la firma.

QUINTA. DERECHOS RESERVADOS. La licencia es no exclusiva y no transfiere titularidad. Se aplican la Ley 23 de 1982, la Ley 1915 de 2018 y la Decisión Andina 351 de 1993. Queda prohibida la edición de la obra que altere su sentido o la use en contextos políticos, discriminatorios o ilícitos.

SEXTA. CRÉDITOS. El Licenciatario incluirá el crédito del autor y del intérprete en los términos del anexo.

SÉPTIMA. LEY APLICABLE. Leyes de Colombia; jurisdicción de {{governingLaw}}.`,
  },
  {
    key: 'us-artist-management',
    name: 'United States · Artist management agreement',
    type: 'management',
    jurisdiction: 'US',
    variables: [
      'artistLegalName',
      'artistAddress',
      'counterpartyName',
      'counterpartyAddress',
      'startDate',
      'endDate',
      'territory',
      'commissionRate',
      'commissionBase',
      'advanceAmount',
      'paymentTerms',
      'noticePeriod',
      'governingLaw',
    ],
    body: `ARTIST MANAGEMENT AGREEMENT (UNITED STATES)

This Artist Management Agreement (the “Agreement”) is entered into as of {{startDate}} by and between {{artistLegalName}}, an individual residing at {{artistAddress}} (the “Artist”), and {{counterpartyName}}, with an address at {{counterpartyAddress}} (the “Manager”).

1. ENGAGEMENT. The Artist engages the Manager as the Artist's exclusive personal manager in the music industry, including recording, live performance, publishing, licensing, branding, and sponsorship opportunities.

2. TERM. The term begins on {{startDate}} and ends on {{endDate}}, unless extended in writing. Any extension must comply with applicable state law, including California Labor Code § 2855 where applicable.

3. TERRITORY. {{territory}}.

4. SERVICES. The Manager will advise, negotiate, coordinate, and promote the Artist's career with industry-standard care and fiduciary loyalty. The Manager may not bind the Artist to any agreement without written authorization.

5. COMMISSION. The Manager receives {{commissionRate}}% of {{commissionBase}} actually received by the Artist. An advance of {{advanceAmount}} is recoupable solely from commissions. Payment terms: {{paymentTerms}}.

6. POST-TERM COMMISSION (“SUNSET”). The Manager shall receive commissions only on agreements entered into during the term and for a reasonable tail period, as further described in the attached Schedule.

7. EXPENSES. The Manager may not incur expenses on the Artist's behalf without prior written approval.

8. ACCOUNTING AND AUDIT. The Manager will provide monthly statements and maintain records. The Artist may audit the Manager's books once per calendar year with reasonable notice.

9. TERMINATION. Either party may terminate with {{noticePeriod}} days' prior written notice, subject to applicable law and accrued rights.

10. INTELLECTUAL PROPERTY. The Artist retains all rights in compositions, sound recordings, name, likeness, and logos. Nothing in this Agreement grants the Manager ownership of such rights.

11. INDEPENDENT CONTRACTOR. The Manager is an independent contractor and is responsible for its own taxes and insurance.

12. GOVERNING LAW AND DISPUTES. This Agreement is governed by the laws of the State of {{governingLaw}}, without regard to conflict-of-laws principles. Disputed matters shall first be submitted to good-faith negotiation and, if unresolved, to courts located in that state.

13. ENTIRE AGREEMENT; AMENDMENTS. This Agreement, together with its Schedules, is the entire agreement and may be amended only in a writing signed by both parties.

14. ELECTRONIC SIGNATURES. The parties agree that electronic signatures compliant with the ESIGN Act and applicable state UETA law are valid and binding.`,
  },
  {
    key: 'us-recording-agreement',
    name: 'United States · Exclusive recording agreement',
    type: 'recording',
    jurisdiction: 'US',
    variables: [
      'artistName',
      'counterpartyName',
      'counterpartyAddress',
      'projectName',
      'startDate',
      'endDate',
      'territory',
      'advanceAmount',
      'royaltyRate',
      'mechanicalRate',
      'paymentTerms',
      'recordingsCount',
      'governingLaw',
    ],
    body: `EXCLUSIVE RECORDING AGREEMENT (UNITED STATES)

This Exclusive Recording Agreement (the “Agreement”) is made as of {{startDate}} between {{artistName}} (the “Artist”) and {{counterpartyName}}, located at {{counterpartyAddress}} (the “Company”).

1. GRANT OF RIGHTS. The Artist agrees to render exclusive recording services to the Company for the project “{{projectName}}” and grants the Company exclusive rights to reproduce, distribute, and exploit the master recordings in the territory of {{territory}} for the term.

2. DELIVERY. The Artist will deliver {{recordingsCount}} commercially satisfactory master recordings by the delivery schedule attached as Exhibit A. The term runs from {{startDate}} through {{endDate}}.

3. ADVANCE AND RECOUPMENT. The Company will pay a recording advance of {{advanceAmount}}, recoupable against the Artist's royalties. Payment terms: {{paymentTerms}}.

4. ROYALTIES. The Artist will receive an all-in royalty of {{royaltyRate}}% of net receipts from exploitation of the masters, subject to the controlled composition provisions in Exhibit B. Mechanical rates shall not exceed {{mechanicalRate}} of the statutory rate under 17 U.S.C. § 115 unless otherwise negotiated.

5. OWNERSHIP AND WORK MADE FOR HIRE. To the maximum extent permitted by 17 U.S.C. § 101, the master recordings shall be the sole property of the Company. The Artist retains ownership of the underlying musical compositions, including all rights under the Copyright Act.

6. ARTISTIC APPROVAL. The Company shall consult the Artist on the selection of producers, mixes, and artwork, provided the Company retains final release decisions consistent with industry practice.

7. GRANTS AND LICENSES. The Company may license sound recordings under 17 U.S.C. § 114 and synchronize the masters in promotional videos for the term.

8. ACCOUNTING AND AUDITS. The Company will render semi-annual royalty statements and permit one audit per year at the Artist's expense, subject to standard audit recoupment rules.

9. REVERSION. If the Company fails to commercially release the masters within twelve (12) months after delivery, the affected masters may be subject to reversion as set forth in Exhibit C.

10. WARRANTIES. The Artist warrants that the performances are original and do not infringe third-party rights; the Company warrants obtained licenses for beats, samples, and third-party materials.

11. GOVERNING LAW. This Agreement is governed by the laws of the State of {{governingLaw}} and applicable United States federal copyright law (17 U.S.C. § 101 et seq.).

12. MISCELLANEOUS. This Agreement is binding on successors and permitted assigns; it contains the entire agreement and requires a signed writing to modify.`,
  },
  {
    key: 'us-live-performance',
    name: 'United States · Live performance agreement',
    type: 'live',
    jurisdiction: 'US',
    variables: [
      'artistName',
      'promoterName',
      'promoterAddress',
      'eventName',
      'eventDate',
      'venue',
      'city',
      'feeAmount',
      'currency',
      'depositPercent',
      'paymentTerms',
      'setDuration',
      'governingLaw',
    ],
    body: `LIVE PERFORMANCE AGREEMENT (UNITED STATES)

This Live Performance Agreement (the “Agreement”) is entered into for the event “{{eventName}}” between {{artistName}} (the “Artist”) and {{promoterName}}, located at {{promoterAddress}} (the “Promoter”).

1. PERFORMANCE. The Artist will perform a live set of {{setDuration}} on {{eventDate}} at {{venue}}, {{city}}.

2. FEE. The Promoter will pay {{feeAmount}} {{currency}} (the “Fee”). Deposit: {{depositPercent}}% due upon signing. Balance: {{paymentTerms}}, due before soundcheck or as otherwise agreed in writing.

3. PROMOTER RESPONSIBILITIES. The Promoter will provide a concert-ready venue, sound and lighting, security, hospitality, and the technical rider; secure all permits; and maintain public liability and event cancellation insurance.

4. PUBLIC PERFORMANCE RIGHTS. The Promoter is responsible for any license or fee for the public performance of compositions under 17 U.S.C. § 106(4) through ASCAP, BMI, SESAC, or other applicable licensing organizations.

5. RECORDING. The Promoter may not record, broadcast, stream, or commercially exploit the performance without the Artist's prior written consent.

6. CANCELLATION AND FORCE MAJEURE. If the Artist cancels without cause, the Artist will refund the unearned deposit and the Promoter's actual documented expenses. If the Promoter cancels without cause, the Promoter will pay the full Fee. Force majeure events permit rescheduling within ninety (90) days.

7. TAXES AND WITHHOLDING. Each party is responsible for its own taxes. The Promoter may withhold only as required by law and will provide documentation.

8. MERCHANDISING. The Artist retains all merchandise rights, unless the Promoter is granted a written percentage in Exhibit A.

9. GOVERNING LAW. This Agreement is governed by the laws of the State of {{governingLaw}}, and the parties consent to the jurisdiction of its courts.`,
  },
  {
    key: 'us-sync-license',
    name: 'United States · Synchronization and master license',
    type: 'synchronization',
    jurisdiction: 'US',
    variables: [
      'artistName',
      'licenseeName',
      'licenseeAddress',
      'workTitle',
      'masterOwner',
      'audiovisualWork',
      'licenseFee',
      'currency',
      'licenseTerm',
      'media',
      'territory',
      'musicCue',
      'governingLaw',
    ],
    body: `SYNCHRONIZATION AND MASTER USE LICENSE (UNITED STATES)

This Synchronization and Master Use License (the “License”) is made between {{artistName}} (the “Licensor”) and {{licenseeName}}, located at {{licenseeAddress}} (the “Licensee”).

1. GRANT. The Licensor grants the Licensee a non-exclusive license to synchronize the composition and master recording of “{{workTitle}}” (master owner: {{masterOwner}}) in the audiovisual production “{{audiovisualWork}}”, solely as described: {{musicCue}}.

2. MEDIA AND TERRITORY. Media: {{media}}. Territory: {{territory}}.

3. TERM. {{licenseTerm}}, subject to standard promotional trailer use extensions in Exhibit A.

4. LICENSE FEE. The Licensee will pay {{licenseFee}} {{currency}}, payable within fifteen (15) days after execution and recoupable only as stated in Exhibit A.

5. RIGHTS RESERVED. All rights not expressly granted are reserved to the Licensor, including rights under 17 U.S.C. § 106. The License does not include any right to use the composition in a new or derivative work, or to sublicense, except as expressly permitted.

6. CREDITS. The Licensee will provide credit to the artist and songwriter substantially in the form specified in Exhibit B.

7. WARRANTIES. The Licensor warrants it has authority to grant the license; the Licensee warrants it will not use the work in unlawful, defamatory, or infringing contexts.

8. GOVERNING LAW. This License is governed by the laws of the State of {{governingLaw}} and federal copyright law of the United States.`,
  },
  {
    key: 'us-co-publishing',
    name: 'United States · Co-publishing / songwriter agreement',
    type: 'publishing',
    jurisdiction: 'US',
    variables: [
      'artistName',
      'counterpartyName',
      'counterpartyAddress',
      'startDate',
      'endDate',
      'territory',
      'advanceAmount',
      'publishingSplit',
      'songwriterShare',
      'paymentTerms',
      'governingLaw',
    ],
    body: `CO-PUBLISHING / SONGWRITER AGREEMENT (UNITED STATES)

This Co-Publishing Agreement is entered into as of {{startDate}} between {{artistName}} (the “Songwriter”) and {{counterpartyName}}, located at {{counterpartyAddress}} (the “Publisher”).

1. GRANT. The Songwriter assigns to the Publisher a {{publishingSplit}}% undivided interest in the copyrights of the compositions listed in Exhibit A, including the right to administer, license, and collect income for the territory of {{territory}}.

2. RETAINED INTEREST. The Songwriter retains a {{songwriterShare}}% interest in the compositions and all songwriter income from performing rights organizations (ASCAP, BMI, SESAC, or equivalent).

3. TERM. This Agreement is effective from {{startDate}} through {{endDate}}, and continues for compositions delivered during the term as provided in Exhibit B.

4. ADVANCE AND ACCOUNTING. The Publisher will pay an advance of {{advanceAmount}}, recoupable against the Publisher's share of income. Statements and payments: {{paymentTerms}}.

5. MECHANICAL ROYALTIES. The Publisher will administer mechanical royalties under 17 U.S.C. § 115 and applicable rates, including controlled composition limitations only as set forth in Exhibit B.

6. ADMINISTRATION. The Publisher will use commercially reasonable efforts to promote, license, and collect for the compositions, and will provide semi-annual statements; the Songwriter may audit once per year.

7. REVERSION. If the Publisher fails to exploit a composition for twenty-four (24) months, the Songwriter may request reversion of the Publisher's interest in that composition.

8. GOVERNING LAW. This Agreement is governed by the laws of the State of {{governingLaw}} and copyright law of the United States.`,
  },
];

interface DemoArtistConfig {
  slug: string;
  stageName: string;
  legalName: string;
  country: string;
  city: string;
  shortBio: string;
  bio: string;
  imageUrl: string;
  heroImageUrl: string;
  accentColor: string;
  instagramUrl: string;
  youtubeUrl: string;
  genreKey?: string;
  artisticIdentity: string;
  influences: string;
  repertoire: string;
  stageExperience: string;
  targetMarkets: string[];
  templateKey: string;
  seoTitle: string;
  hero: { eyebrow: string; title: string; subtitle: string; ctaLabel: string; ctaHref: string; imageUrl: string };
  bioSection: { title: string; body: string };
  musicSection: { title: string; items: Array<{ title: string; year: string; url: string; note: string }> };
  eventsSection: { title: string; emptyText: string };
  gallerySection: { title: string; images: Array<{ url: string; alt: string }> };
  contactSection: { title: string; email: string; note: string };
  podcast?: {
    title: string;
    description: string;
    episodes: Array<{ title: string; description: string; audioUrl: string; publishedAt: string }>;
  };
  store?: {
    items: Array<{ sku: string; name: string; description: string; type: string; price: string; stock: number }>;
  };
  workflow?: boolean;
}

const DEMO_ARTISTS: DemoArtistConfig[] = [
  {
    slug: 'valentina-rios',
    stageName: 'Valentina Ríos',
    legalName: 'Valentina Ríos (personaje de demostración)',
    country: 'CO',
    city: 'Medellín',
    shortBio: 'Voz de música popular. Contenido de demostración para validar la plataforma.',
    bio: 'Valentina Ríos es un personaje ficticio creado únicamente para demostrar el funcionamiento del sitio de artista, el panel administrativo y los flujos de trabajo. No representa a una persona real ni contiene métricas reales.',
    imageUrl: '/images/artist-valentina.jpg',
    heroImageUrl: '/images/artist-valentina-hero.jpg',
    accentColor: '#C8552B',
    instagramUrl: 'https://instagram.com/',
    youtubeUrl: 'https://youtube.com/',
    genreKey: 'musica-popular',
    artisticIdentity: 'Música popular con narrativa emocional y producción contemporánea.',
    influences: 'Referencias de música popular latinoamericana (contenido de demostración).',
    repertoire: 'Repertorio original de demostración.',
    stageExperience: 'Datos de demostración.',
    targetMarkets: ['CO', 'MX', 'US'],
    templateKey: 'editorial-cobre',
    seoTitle: 'Valentina Ríos — Música popular',
    hero: {
      eyebrow: 'Música popular · Colombia',
      title: 'Valentina Ríos',
      subtitle: 'Historias que se cantan con el pecho. Un universo de música popular contemporánea.',
      ctaLabel: 'Escuchar',
      ctaHref: '#musica',
      imageUrl: '/images/artist-valentina-hero.jpg',
    },
    bioSection: {
      title: 'La voz',
      body: 'Este es un contenido de demostración. Valentina Ríos es un personaje ficticio; la sección existe para validar el editor visual, la plantilla editorial y la publicación del sitio. Reemplace este texto desde el panel administrativo.',
    },
    musicSection: {
      title: 'Música',
      items: [{ title: 'Canción de demostración', year: '2026', url: 'https://example.invalid', note: 'Contenido ficticio' }],
    },
    eventsSection: { title: 'Próximas fechas', emptyText: 'No hay fechas publicadas.' },
    gallerySection: { title: 'Galería', images: [{ url: '/images/artist-valentina.jpg', alt: 'Retrato de demostración' }] },
    contactSection: {
      title: 'Contrataciones',
      email: 'contrataciones@example.invalid',
      note: 'Formulario de demostración. No se envían correos reales sin configurar SMTP.',
    },
    podcast: {
      title: 'Podcast de presentación',
      description: 'Pódico de demostración para validar el módulo de podcasts de artistas.',
      episodes: [
        { title: 'Episodio uno', description: 'Presentación del artista y del concepto del pódico.', audioUrl: 'https://example.invalid/episode-1.mp3', publishedAt: '2026-09-15T20:00:00Z' },
        { title: 'Episodio dos', description: 'Detalles de la trayectoria de demostración.', audioUrl: 'https://example.invalid/episode-2.mp3', publishedAt: '2026-10-20T20:00:00Z' },
      ],
    },
    store: {
      items: [
        { sku: 'valentina-playera', name: 'Camiseta demo', description: 'Camiseta de demostración (contenido ficticio).', type: 'merch', price: '55000', stock: 25 },
        { sku: 'valentina-poster', name: 'Poster de demostración', description: 'Poster de demostración (contenido ficticio).', type: 'merch', price: '30000', stock: 40 },
      ],
    },
    workflow: true,
  },
  {
    slug: 'emauri-music',
    stageName: 'Emauri Music',
    legalName: 'Emauri Music (personaje de demostración)',
    country: 'CO',
    city: 'Bogotá',
    shortBio: 'Artista versátil que fusiona la esencia de la música popular con la fuerza y el sonido de la música urbana.',
    bio: 'Artista versátil que fusiona la esencia de la música popular con la fuerza y el sonido de la música urbana. Con más de 10 años de trayectoria, y otros que iran ingresandose.',
    imageUrl: '/images/artist-emauri.png',
    heroImageUrl: '/images/artist-emauri.png',
    accentColor: '#d9a441',
    instagramUrl: 'https://instagram.com/',
    youtubeUrl: 'https://youtube.com/',
    genreKey: 'musica-popular',
    artisticIdentity: 'Música popular con fuerza urbana y trayectoria de más de 10 años.',
    influences: 'Referencias de música popular y música urbana (contenido de demostración).',
    repertoire: 'Repertorio original de demostración.',
    stageExperience: 'Datos de demostración.',
    targetMarkets: ['CO', 'MX', 'US'],
    templateKey: 'editorial-cobre',
    seoTitle: 'Emauri Music — Música popular',
    hero: {
      eyebrow: 'Música popular · Colombia',
      title: 'Emauri Music',
      subtitle: 'Versátil: fusiona la esencia de la música popular con la fuerza y el sonido de la música urbana.',
      ctaLabel: 'Escuchar',
      ctaHref: '#musica',
      imageUrl: '/images/artist-emauri.png',
    },
    bioSection: {
      title: 'La esencia',
      body: 'Este es un contenido de demostración. Emauri Music es un personaje ficticio; la sección existe para validar el editor visual, la plantilla editorial y la publicación del sitio. Reemplace este texto desde el panel administrativo.',
    },
    musicSection: {
      title: 'Música',
      items: [{ title: 'Canción de demostración', year: '2026', url: 'https://example.invalid', note: 'Contenido ficticio' }],
    },
    eventsSection: { title: 'Próximas fechas', emptyText: 'No hay fechas publicadas.' },
    gallerySection: { title: 'Galería', images: [{ url: '/images/artist-emauri.png', alt: 'Retrato de demostración' }] },
    contactSection: {
      title: 'Contrataciones',
      email: 'contrataciones@example.invalid',
      note: 'Formulario de demostración. No se envían correos reales sin configurar SMTP.',
    },
    podcast: {
      title: 'Podcast de presentación',
      description: 'Pódico de demostración para validar el módulo de podcasts de artistas.',
      episodes: [
        { title: 'Episodio uno', description: 'Presentación del artista y del concepto del pódico.', audioUrl: 'https://example.invalid/episode-1.mp3', publishedAt: '2026-09-15T20:00:00Z' },
        { title: 'Episodio dos', description: 'Detalles de la trayectoria de demostración.', audioUrl: 'https://example.invalid/episode-2.mp3', publishedAt: '2026-10-20T20:00:00Z' },
      ],
    },
    store: {
      items: [
        { sku: 'emauri-playera', name: 'Playera Emauri Music', description: 'Playera de demostración (contenido ficticio).', type: 'merch', price: '55000', stock: 25 },
        { sku: 'emauri-gorra', name: 'Gorra de demostración', description: 'Gorra de demostración (contenido ficticio).', type: 'merch', price: '40000', stock: 30 },
      ],
    },
  },
];

const DEFAULT_CRITERIA = [
  ['vocal_quality', 'Calidad vocal', 15],
  ['pitch', 'Afinación', 10],
  ['interpretation', 'Interpretación', 12],
  ['artistic_personality', 'Personalidad artística', 12],
  ['originality', 'Originalidad', 10],
  ['stage_presence', 'Presencia escénica', 8],
  ['musical_identity', 'Identidad musical', 8],
  ['communication', 'Capacidad de comunicación', 6],
  ['commercial_potential', 'Potencial comercial', 8],
  ['differentiation', 'Diferenciación', 5],
  ['development', 'Capacidad de desarrollo', 3],
  ['professional_readiness', 'Preparación profesional', 3],
];

async function main() {
  console.log('→ Sembrando datos base...');

  let [org] = await db.select().from(organizations).where(eq(organizations.slug, orgSlug)).limit(1);
  if (!org) {
    [org] = await db
      .insert(organizations)
      .values({
        name: process.env.APP_NAME ?? 'Hammock Productions',
        slug: orgSlug,
        legalName: 'Hammock Productions S.A.S. (demo)',
        country: 'CO',
        city: 'Bogotá',
        email: 'contacto@example.invalid',
        brandPrimary: '#0B0B0F',
        brandAccent: '#C8552B',
      })
      .returning();
    console.log(`  ✓ Organización creada: ${org!.name}`);
  } else {
    console.log(`  · Organización existente: ${org.name}`);
  }
  const orgId = org!.id;

  // Permisos
  for (const p of PERMISSIONS) {
    await db.insert(permissions).values(p).onConflictDoNothing({ target: permissions.key });
  }
  const allPerms = await db.select().from(permissions);
  const permByKey = new Map(allPerms.map((p) => [p.key, p.id]));

  // Roles
  for (const [key, def] of Object.entries(ROLE_MATRIX)) {
    const [role] = await db
      .insert(roles)
      .values({ orgId, key, name: def.name, description: def.description, isSystem: true })
      .onConflictDoNothing({ target: [roles.orgId, roles.key] })
      .returning();
    const roleId =
      role?.id ?? (await db.select().from(roles).where(and(eq(roles.orgId, orgId), eq(roles.key, key))).limit(1))[0]?.id;
    if (!roleId) continue;
    const keys = def.perms.includes('*') ? PERMISSIONS.map((p) => p.key) : def.perms;
    for (const k of keys) {
      const permissionId = permByKey.get(k);
      if (permissionId) {
        await db.insert(rolePermissions).values({ roleId, permissionId }).onConflictDoNothing();
      }
    }
  }

  // Géneros
  const existingGenres = await db.select().from(genres).where(isNull(genres.orgId));
  const existingGenreKeys = new Set(existingGenres.map((g) => g.key));
  for (const g of GENRES) {
    if (existingGenreKeys.has(g.key)) continue;
    await db.insert(genres).values({ orgId: null, key: g.key, name: g.name, description: g.description ?? null, isSystem: true });
  }
  const allGenres = await db.select().from(genres).where(isNull(genres.orgId));
  const genreByKey = new Map(allGenres.map((g) => [g.key, g]));

  // Plantillas de sitios
  const existingTemplates = await db.select().from(artistTemplates).where(isNull(artistTemplates.orgId));
  const existingTemplateKeys = new Set(existingTemplates.map((t) => t.key));
  for (const t of TEMPLATES) {
    if (existingTemplateKeys.has(t.key)) continue;
    await db.insert(artistTemplates).values({
      orgId: null,
      key: t.key,
      name: t.name,
      genreKey: t.genreKey,
      description: t.description,
      config: t.config,
      isSystem: true,
    });
  }

  // Plantillas de contratos (sistema, EE. UU. y Colombia)
  const existingContractTemplates = await db.select().from(contractTemplates).where(isNull(contractTemplates.orgId));
  const existingContractKeys = new Set(existingContractTemplates.map((t) => t.key));
  for (const t of CONTRACT_TEMPLATES) {
    if (existingContractKeys.has(t.key)) continue;
    await db.insert(contractTemplates).values({
      orgId: null,
      key: t.key,
      name: t.name,
      type: t.type,
      jurisdiction: t.jurisdiction,
      body: `${t.body}${CONTRACT_DISCLAIMER}`,
      variables: t.variables,
      isSystem: true,
      legalReviewRequired: true,
    });
  }
  console.log(`  ✓ Plantillas de contrato verificadas: ${CONTRACT_TEMPLATES.length}`);

  // Administrador
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@hammock.local').toLowerCase();
  let [admin] = await db.select().from(users).where(and(eq(users.orgId, orgId), eq(users.email, adminEmail))).limit(1);
  if (!admin) {
    const password = process.env.SEED_ADMIN_PASSWORD ?? 'CambieEstaClave1!';
    const [created] = await db
      .insert(users)
      .values({
        orgId,
        email: adminEmail,
        passwordHash: await hashPassword(password),
        fullName: 'Administrador de Hammock Productions',
        status: 'active',
      })
      .returning();
    admin = created;
    const [superRole] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.orgId, orgId), eq(roles.key, 'superadmin')))
      .limit(1);
    if (superRole && admin) {
      await db.insert(userRoles).values({ userId: admin.id, roleId: superRole.id }).onConflictDoNothing();
    }
    console.log(`  ✓ Administrador creado: ${adminEmail}`);
  } else {
    console.log(`  · Administrador existente: ${adminEmail}`);
  }

  // Criterios de evaluación por defecto
  const existingCriteria = await db
    .select()
    .from(talentCriteria)
    .where(and(eq(talentCriteria.orgId, orgId), isNull(talentCriteria.callId)));
  const existingCriteriaKeys = new Set(existingCriteria.map((c) => c.key));
  for (const [key, label, weight] of DEFAULT_CRITERIA) {
    if (existingCriteriaKeys.has(key as string)) continue;
    await db.insert(talentCriteria).values({
      orgId,
      callId: null,
      key: key as string,
      label: label as string,
      weight: weight as number,
    });
  }

  await db
    .insert(orgSettings)
    .values({ orgId, key: 'demo_mode', value: { enabled: process.env.SEED_DEMO === 'true' } })
    .onConflictDoNothing({ target: [orgSettings.orgId, orgSettings.key] });

  // Contenido de demostración explícitamente marcado
  if (process.env.SEED_DEMO === 'true') {
    const seedDemoArtist = async (cfg: DemoArtistConfig) => {
      const genre = cfg.genreKey ? genreByKey.get(cfg.genreKey) : undefined;
      const [artist] = await db
        .insert(artists)
        .values({
          orgId,
          slug: cfg.slug,
          stageName: cfg.stageName,
          legalName: cfg.legalName,
          status: 'active',
          genreId: genre?.id,
          country: cfg.country,
          city: cfg.city,
          shortBio: cfg.shortBio,
          bio: cfg.bio,
          imageUrl: cfg.imageUrl,
          heroImageUrl: cfg.heroImageUrl,
          accentColor: cfg.accentColor,
          instagramUrl: cfg.instagramUrl,
          youtubeUrl: cfg.youtubeUrl,
        })
        .returning();
      await db.insert(artistProfiles).values({
        orgId,
        artistId: artist!.id,
        artisticIdentity: cfg.artisticIdentity,
        influences: cfg.influences,
        repertoire: cfg.repertoire,
        stageExperience: cfg.stageExperience,
        targetMarkets: cfg.targetMarkets,
      });
      await db.insert(artistBrands).values({
        orgId,
        artistId: artist!.id,
        palette: { primary: '#0d0b0a', accent: '#c8552b', ink: '#f4ede3' },
        fonts: { display: 'Cormorant Garamond', body: 'Manrope' },
        toneOfVoice: 'Cercano, elegante, emocional.',
      });

      const template = await db
        .select()
        .from(artistTemplates)
        .where(eq(artistTemplates.key, cfg.templateKey))
        .limit(1);

      const [site] = await db
        .insert(websites)
        .values({
          orgId,
          artistId: artist!.id,
          templateId: template[0]?.id,
          status: 'published',
          publishedAt: new Date(),
          theme: (template[0]?.config as { theme?: Record<string, unknown> })?.theme ?? {
            bg: '#0d0b0a',
            ink: '#f4ede3',
            accent: '#c8552b',
          },
          seo: {
            title: cfg.seoTitle,
            description: 'Sitio de demostración de artista. Contenido ficticio.',
            ogImage: cfg.imageUrl,
          },
        })
        .returning();

      const [page] = await db
        .insert(websitePages)
        .values({
          orgId,
          websiteId: site!.id,
          slug: 'inicio',
          title: 'Inicio',
          isHome: true,
          status: 'published',
          seoTitle: cfg.seoTitle,
          seoDescription: 'Sitio de demostración de artista.',
        })
        .returning();

      const sections = [
        {
          type: 'hero',
          position: '0',
          content: {
            eyebrow: cfg.hero.eyebrow,
            title: cfg.hero.title,
            subtitle: cfg.hero.subtitle,
            ctaLabel: cfg.hero.ctaLabel,
            ctaHref: cfg.hero.ctaHref,
            imageUrl: cfg.hero.imageUrl,
          },
        },
        {
          type: 'bio',
          position: '1',
          content: {
            title: cfg.bioSection.title,
            body: cfg.bioSection.body,
          },
        },
        {
          type: 'music',
          position: '2',
          content: {
            title: cfg.musicSection.title,
            items: cfg.musicSection.items,
          },
        },
        {
          type: 'events',
          position: '3',
          content: {
            title: cfg.eventsSection.title,
            emptyText: cfg.eventsSection.emptyText,
          },
        },
        {
          type: 'gallery',
          position: '4',
          content: {
            title: cfg.gallerySection.title,
            images: cfg.gallerySection.images,
          },
        },
        {
          type: 'contact',
          position: '5',
          content: {
            title: cfg.contactSection.title,
            email: cfg.contactSection.email,
            note: cfg.contactSection.note,
          },
        },
      ];
      await db.insert(websiteSections).values(
        sections.map((s) => ({ orgId, pageId: page!.id, type: s.type, position: s.position, content: s.content })),
      );

      if (cfg.workflow) {
        const [call] = await db
          .insert(talentCalls)
          .values({
            orgId,
            slug: 'nuevas-voces-2027',
            title: 'Nuevas voces de música popular 2027',
            genreId: genre?.id,
            description:
              'Convocatoria de demostración para validar el flujo de inscripción y evaluación. Requisitos ficticios, sin proceso real asociado.',
            requirements: 'Mayor de edad o autorización de tutor. Material de audio o video. Contenido de demostración.',
            country: 'CO',
            city: 'Bogotá',
            opensAt: new Date('2026-11-01T00:00:00Z'),
            closesAt: new Date('2027-02-28T23:59:59Z'),
            slots: 20,
            status: 'open',
            ownerId: admin?.id,
          })
          .returning();

        const demoApps = [
          {
            fullName: 'Candidata de Demostración A',
            stageName: 'Demo A',
            city: 'Medellín',
            bio: 'Candidatura ficticia creada para probar el panel de selección. No corresponde a una persona real.',
            status: 'in_evaluation' as const,
            email: 'demo.a@example.invalid',
          },
          {
            fullName: 'Candidato de Demostración B',
            stageName: 'Demo B',
            city: 'Cali',
            bio: 'Candidatura ficticia creada para probar el panel de selección. No corresponde a una persona real.',
            status: 'received' as const,
            email: 'demo.b@example.invalid',
          },
        ];
        for (const a of demoApps) {
          const [app] = await db
            .insert(talentApplications)
            .values({
              orgId,
              callId: call!.id,
              fullName: a.fullName,
              stageName: a.stageName,
              country: 'CO',
              city: a.city,
              genreId: genre?.id,
              experienceYears: 3,
              bio: a.bio,
              email: a.email,
              status: a.status,
              source: 'demo_seed',
              consentData: true,
            })
            .returning();
          if (a.status === 'in_evaluation') {
            await db.insert(talentEvaluations).values({
              orgId,
              applicationId: app!.id,
              evaluatorId: admin?.id,
              criteria: { vocal_quality: 8, pitch: 7, interpretation: 8, artistic_personality: 7, originality: 6, commercial_potential: 7 },
              weightedScore: '74.00',
              recommendation: 'call_audition',
              comments: 'Evaluación de demostración. Reemplazar por una evaluación humana real.',
            });
          }
        }

        const [contact] = await db
          .insert(contacts)
          .values({
            orgId,
            type: 'empresario',
            name: 'Contacto de Demostración',
            company: 'Eventos Demo S.A.S.',
            email: 'eventos@example.invalid',
            country: 'CO',
            city: 'Bogotá',
            ownerId: admin?.id,
            notes: 'Registro ficticio de demostración.',
          })
          .returning();

        await db.insert(bookings).values({
          orgId,
          artistId: artist!.id,
          contactId: contact?.id,
          eventName: 'Concierto de demostración',
          eventType: 'concierto',
          eventDate: '2027-03-14',
          startTime: '20:00',
          city: 'Bogotá',
          country: 'CO',
          capacity: 800,
          budgetAmount: '12000000',
          currency: 'COP',
          status: 'quote_sent',
          ownerId: admin?.id,
          notes: 'Solicitud ficticia de demostración.',
        });

        const [campaign] = await db
          .insert(campaigns)
          .values({
            orgId,
            artistId: artist!.id,
            name: 'Lanzamiento de demostración',
            objective: 'reproducciones',
            status: 'draft',
            startDate: '2027-01-10',
            endDate: '2027-02-10',
            budgetAmount: '1500000',
            currency: 'COP',
            territories: ['CO'],
            channels: ['Meta Ads', 'TikTok'],
            ownerId: admin?.id,
            resultSummary: { note: 'Campaña ficticia. No contiene resultados reales ni métricas simuladas.' },
          })
          .returning();

        await db.insert(transactions).values([
          {
            orgId,
            artistId: artist!.id,
            type: 'income',
            category: 'presentacion',
            description: 'Anticipo de presentación (DEMO)',
            amount: '4000000',
            currency: 'COP',
            occurredAt: '2026-11-20',
            source: 'demo_seed',
            createdBy: admin?.id,
          },
          {
            orgId,
            artistId: artist!.id,
            type: 'expense',
            category: 'produccion',
            description: 'Producción audiovisual (DEMO)',
            amount: '1800000',
            currency: 'COP',
            occurredAt: '2026-11-25',
            source: 'demo_seed',
            createdBy: admin?.id,
          },
          {
            orgId,
            artistId: artist!.id,
            type: 'expense',
            category: 'publicidad',
            description: 'Pauta de lanzamiento (DEMO)',
            amount: '750000',
            currency: 'COP',
            occurredAt: '2026-12-01',
            source: 'demo_seed',
            referenceType: 'campaign',
            referenceId: campaign?.id,
            createdBy: admin?.id,
          },
        ]);
      }
    };

    let createdDemoContent = false;
    for (const cfg of DEMO_ARTISTS) {
      const existing = await db
        .select()
        .from(artists)
        .where(and(eq(artists.orgId, orgId), eq(artists.slug, cfg.slug)))
        .limit(1);
      if (existing.length === 0) {
        await seedDemoArtist(cfg);
        createdDemoContent = true;
      }
      const [artist] = await db
        .select()
        .from(artists)
        .where(and(eq(artists.orgId, orgId), eq(artists.slug, cfg.slug)))
        .limit(1);
      if (cfg.podcast) {
        if (artist) {
          const [existingPodcast] = await db
            .select()
            .from(podcasts)
            .where(and(eq(podcasts.artistId, artist.id), eq(podcasts.title, cfg.podcast.title)))
            .limit(1);
          if (!existingPodcast) {
            const [podcast] = await db
              .insert(podcasts)
              .values({
                orgId,
                artistId: artist.id,
                title: cfg.podcast.title,
                description: cfg.podcast.description,
                status: 'active',
              })
              .returning();
            if (podcast) {
              await db.insert(podcastEpisodes).values(
                cfg.podcast.episodes.map((e) => ({
                  podcastId: podcast.id,
                  title: e.title,
                  description: e.description,
                  audioUrl: e.audioUrl,
                  publishedAt: e.publishedAt ? new Date(e.publishedAt) : null,
                })),
              );
            }
          }
        }
      }
      if (cfg.store && artist) {
        for (const item of cfg.store.items) {
          const [existingProduct] = await db
            .select()
            .from(products)
            .where(and(eq(products.orgId, orgId), eq(products.sku, item.sku)))
            .limit(1);
          if (!existingProduct) {
            await db.insert(products).values({
              orgId,
              artistId: artist.id,
              sku: item.sku,
              name: item.name,
              description: item.description,
              type: item.type,
              price: item.price,
              currency: 'COP',
              stock: item.stock,
              imageUrl: cfg.imageUrl,
              status: 'active',
            });
          }
        }
      }
    }
    if (createdDemoContent) {
      console.log('  ✓ Contenido de demostración creado (marcado como DEMO)');
    } else {
      console.log('  · Contenido de demostración ya existente');
    }
  }


  console.log('✓ Seed completado');
  process.exit(0);
}

main().catch((err) => {
  console.error('✗ Error en seed:', err);
  process.exit(1);
});
