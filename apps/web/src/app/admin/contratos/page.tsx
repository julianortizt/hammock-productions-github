'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ResourcePanel } from '@/components/admin/resource-panel';
import { adminFetch, asArray } from '@/lib/admin-api';

interface ContractRow {
  id: string;
  title: string;
  status: string;
  type: string;
  counterpartyName: string | null;
}

function SignContractForm() {
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [id, setId] = useState('');
  const [signerName, setSignerName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [signerRole, setSignerRole] = useState('');
  const [method, setMethod] = useState('internal_evidence');
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminFetch<unknown>('contracts').then((data) => setContracts(asArray<ContractRow>(data))).catch(() => undefined);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await adminFetch<{ status?: string; signatureMethod?: string; pdfFileId?: string }>(
        `contracts/${id}/sign`,
        {
          method: 'POST',
          body: JSON.stringify({ signerName, signerEmail, signerRole: signerRole || undefined, method, consent }),
        },
      );
      setNotice(`Firma registrada. Estado: ${result.status ?? 'firmado'}. Método: ${result.signatureMethod ?? method}.`);
      setConsent(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="rounded-sm border border-ink/15 bg-bone p-5">
      <summary className="cursor-pointer font-semibold">Registrar firma de contrato</summary>
      <p className="mt-3 text-sm text-ink/65">
        Solo se permite firmar tras revisión legal. Sin proveedor de firma configurado, el sistema registra
        evidencia interna: <strong>no es una firma electrónica cualificada</strong>.
      </p>
      <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="field sm:col-span-2">
          <label htmlFor="contractId">Contrato</label>
          <select id="contractId" value={id} onChange={(e) => setId(e.target.value)} required>
            <option value="" disabled>Seleccionar contrato</option>
            {contracts.map((contract) => (
              <option key={contract.id} value={contract.id}>
                {contract.title} · {contract.status}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="signerName">Nombre del firmante</label>
          <input id="signerName" value={signerName} onChange={(e) => setSignerName(e.target.value)} required minLength={2} />
        </div>
        <div className="field">
          <label htmlFor="signerEmail">Correo del firmante</label>
          <input id="signerEmail" type="email" value={signerEmail} onChange={(e) => setSignerEmail(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="signerRole">Rol</label>
          <input id="signerRole" value={signerRole} onChange={(e) => setSignerRole(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="method">Método</label>
          <select id="method" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="internal_evidence">Evidencia interna (no cualificada)</option>
            <option value="provider">Proveedor externo (requiere configuración)</option>
          </select>
        </div>
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required className="mt-1" />
          <span>Confirmo que el firmante aceptó expresamente el contenido del contrato.</span>
        </label>
        {error ? <p className="notice notice-error sm:col-span-2">{error}</p> : null}
        {notice ? <p className="notice notice-ok sm:col-span-2">{notice}</p> : null}
        <div className="sm:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={busy || !id}>
            {busy ? 'Registrando…' : 'Registrar firma'}
          </button>
        </div>
      </form>
    </details>
  );
}

interface TemplateRow {
  id: string;
  key: string;
  name: string;
  type: string;
  jurisdiction: string;
  body: string;
  variables: string[] | null;
  version: number;
  isSystem: boolean;
  legalReviewRequired: boolean;
}

function TemplateGallery() {
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetch<unknown>('contracts/templates')
      .then((data) => setTemplates(asArray<TemplateRow>(data)))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className='space-y-4'>
      <div>
        <h2 className='text-2xl'>Plantillas legales disponibles</h2>
        <p className='mt-2 max-w-3xl text-sm text-ink/65'>
          Plantillas de sistema para Colombia y Estados Unidos con variables rellenables y revisión legal
          obligatoria. Abre la vista previa para leer el documento o pulsa «Usar plantilla» para crear un
          contrato editable con todos los campos y el texto ajustable.
        </p>
      </div>
      {error ? <p className='notice notice-error'>{error}</p> : null}
      {loading ? <p className='text-sm text-ink/55'>Cargando plantillas…</p> : null}
      <div className='grid gap-4 lg:grid-cols-2'>
        {templates.map((template) => (
          <article key={template.id} className='rounded-xl border border-ink/15 bg-bone p-5'>
            <div className='flex flex-wrap items-start justify-between gap-3'>
              <div>
                <p className='eyebrow text-brass'>{template.jurisdiction} · {template.type}</p>
                <h3 className='mt-1 text-lg font-semibold'>{template.name}</h3>
              </div>
              <span className='rounded-full border border-ink/15 px-2 py-0.5 text-[0.65rem] uppercase tracking-wide text-ink/60'>
                v{template.version} {template.isSystem ? '· sistema' : '· propia'}
              </span>
            </div>
            <p className='mt-2 text-xs text-ink/55'>
              {template.variables?.length ?? 0} variables rellenables
              {template.legalReviewRequired ? ' · requiere revisión legal antes de firmar' : ''}
            </p>
            <details className='mt-4 rounded-lg border border-ink/10 bg-white/60 p-3'>
              <summary className='cursor-pointer text-sm font-medium'>Vista previa del documento</summary>
              <pre className='mt-3 max-h-80 overflow-auto whitespace-pre-wrap font-serif text-[0.78rem] leading-relaxed text-ink'>
                {template.body.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, '[$1]')}
              </pre>
            </details>
            <div className='mt-4'>
              <Link href={`/admin/contratos/nuevo?templateId=${template.id}`} className='btn btn-primary text-xs'>
                Usar plantilla
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function AdminContractsPage() {
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Contratos</h1>
          <p className="mt-2 max-w-3xl text-sm text-ink/65">
            Contratos musicales con base en plantillas vigentes de Colombia y Estados Unidos. Rellena las casillas,
            revisa la vista previa, edita el texto y descarga el PDF. Todo contrato inicia en borrador y requiere
            revisión legal antes de la firma.
          </p>
        </div>
        <Link href="/admin/contratos/nuevo" className="btn btn-primary">
          Nuevo contrato
        </Link>
      </div>

      <ResourcePanel
        config={{
          title: 'Listado de contratos',
          description: 'Usa «Editar» para abrir el editor con todas las casillas y la vista previa del documento.',
          listPath: 'contracts',
          columns: ['title', 'type', 'counterpartyName', 'status', 'startDate', 'endDate', 'createdAt'],
          detailHref: (row) => `/admin/contratos/${String(row.id)}`,
          showJson: false,
          actions: [
            { label: 'PDF', method: 'GET', path: (row) => `contracts/${row.id}/pdf`, download: true, tone: 'ghost' },
            {
              label: 'Enviar a revisión',
              method: 'PATCH',
              path: (row) => `contracts/${row.id}/status`,
              body: () => ({ status: 'pending_review' }),
            },
            {
              label: 'Revisión legal',
              method: 'POST',
              path: (row) => `contracts/${row.id}/legal-review`,
              body: (_row, value) => ({ approved: value === 'approved', notes: 'Revisión registrada desde el panel interno.' }),
              input: {
                label: 'Resultado',
                name: 'approved',
                options: [
                  { value: 'approved', label: 'Aprobar' },
                  { value: 'rejected', label: 'Observar' },
                ],
              },
            },
          ],
        }}
      />
      <SignContractForm />
      <TemplateGallery />
    </div>
  );
}
