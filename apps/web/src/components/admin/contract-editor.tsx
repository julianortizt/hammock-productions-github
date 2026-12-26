'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { adminFetch, asArray } from '@/lib/admin-api';

export const CONTRACT_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'management', label: 'Management / representación' },
  { value: 'representation', label: 'Representación artística' },
  { value: 'recording', label: 'Grabación / producción fonográfica' },
  { value: 'publishing', label: 'Edición musical / coedición' },
  { value: 'synchronization', label: 'Sincronización' },
  { value: 'live', label: 'Presentación en vivo' },
  { value: 'booking', label: 'Contratación (booking)' },
  { value: 'licensing', label: 'Licencia' },
  { value: 'distribution', label: 'Distribución' },
  { value: 'producer', label: 'Producción musical' },
  { value: 'merchandising', label: 'Merchandising' },
  { value: 'nda', label: 'Acuerdo de confidencialidad' },
  { value: 'other', label: 'Otro' },
];

interface Template {
  id: string;
  key: string;
  name: string;
  type: string;
  jurisdiction: string;
  body: string;
  variables: string[] | null;
  isSystem: boolean;
}

interface ContractData {
  id: string;
  title: string;
  type: string;
  status: string;
  artistId: string | null;
  artistName: string | null;
  counterpartyName: string | null;
  counterpartyTaxId: string | null;
  startDate: string | null;
  endDate: string | null;
  territory: string | null;
  exclusivity: boolean;
  compensation: Record<string, unknown> | null;
  clauses: Array<Record<string, unknown>> | null;
  renderedBody: string | null;
  templateId: string | null;
  template?: Template | null;
}

interface ArtistOption {
  id: string;
  stageName: string;
  legalName?: string | null;
}

const COMPENSATION_FIELDS: Array<{ key: string; label: string; placeholder?: string }> = [
  { key: 'advanceAmount', label: 'Anticipo', placeholder: '0' },
  { key: 'currency', label: 'Moneda', placeholder: 'COP / USD' },
  { key: 'royaltyRate', label: 'Regalía (%)', placeholder: '15' },
  { key: 'publishingSplit', label: 'Split editorial (%)', placeholder: '50' },
  { key: 'mechanicalRate', label: 'Tasa mecánica (%)', placeholder: '100' },
  { key: 'performanceFee', label: 'Caché / tarifa de show', placeholder: '0' },
  { key: 'commissionRate', label: 'Comisión de management (%)', placeholder: '20' },
  { key: 'depositPercent', label: 'Anticipo de show (%)', placeholder: '50' },
  { key: 'paymentTerms', label: 'Forma de pago', placeholder: '30 días' },
  { key: 'recoupment', label: 'Recuperación', placeholder: 'Contra regalías' },
];

const VARIABLE_LABELS: Record<string, string> = {
  artistName: 'Nombre artístico del artista',
  artistLegalName: 'Nombre legal del artista',
  artistIdNumber: 'Documento de identidad del artista',
  artistAddress: 'Dirección del artista',
  counterpartyName: 'Contraparte',
  counterpartyTaxId: 'NIT / RUT / ID fiscal',
  counterpartyAddress: 'Dirección de la contraparte',
  projectName: 'Nombre del proyecto',
  eventName: 'Nombre del evento',
  eventDate: 'Fecha del evento',
  venue: 'Lugar / venue',
  city: 'Ciudad',
  promoterName: 'Promotor',
  promoterTaxId: 'NIT del promotor',
  promoterAddress: 'Dirección del promotor',
  licenseeName: 'Licenciatario',
  licenseeTaxId: 'NIT del licenciatario',
  licenseeAddress: 'Dirección del licenciatario',
  workTitle: 'Título de la obra',
  audiovisualWork: 'Obra audiovisual',
  masterOwner: 'Titular del máster',
  musicCue: 'Uso / fragmento musical',
  media: 'Medios autorizados',
  licenseFee: 'Tarifa de licencia',
  licenseTerm: 'Plazo de licencia',
  startDate: 'Fecha de inicio',
  endDate: 'Fecha de fin',
  territory: 'Territorio',
  governingLaw: 'Ley / jurisdicción aplicable',
  commissionRate: 'Comisión (%)',
  commissionBase: 'Base de comisión',
  advanceAmount: 'Anticipo',
  paymentTerms: 'Forma de pago',
  noticePeriod: 'Preaviso de terminación (días)',
  recordingsCount: 'Número de grabaciones',
  royaltyRate: 'Regalía (%)',
  publishingSplit: 'Split editorial (%)',
  songwriterShare: 'Participación del autor (%)',
  mechanicalRate: 'Tasa mecánica (%)',
  feeAmount: 'Tarifa / caché',
  currency: 'Moneda',
  depositPercent: 'Anticipo (%)',
  setDuration: 'Duración del show',
};

function toStr(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

function compensationToForm(comp: Record<string, unknown> | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of COMPENSATION_FIELDS) out[field.key] = toStr(comp?.[field.key]);
  return out;
}

function formToCompensation(form: Record<string, string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(form)) {
    if (value.trim() !== '') out[key] = value.trim();
  }
  return out;
}

export function ContractEditor({
  contractId,
  initialTemplateId,
}: {
  contractId?: string;
  initialTemplateId?: string;
}) {
  const router = useRouter();
  const initialTemplateApplied = useRef(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [artists, setArtists] = useState<ArtistOption[]>([]);
  const [status, setStatus] = useState('draft');
  const [artistId, setArtistId] = useState('');
  const [artistName, setArtistName] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [type, setType] = useState('management');
  const [title, setTitle] = useState('');
  const [counterpartyName, setCounterpartyName] = useState('');
  const [counterpartyTaxId, setCounterpartyTaxId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [territory, setTerritory] = useState('');
  const [exclusivity, setExclusivity] = useState(false);
  const [compensation, setCompensation] = useState<Record<string, string>>(() => compensationToForm(null));
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [clauses, setClauses] = useState<Array<{ title: string; body: string }>>([]);
  const [renderedBody, setRenderedBody] = useState('');
  const [manualBody, setManualBody] = useState(false);
  const [loading, setLoading] = useState(Boolean(contractId));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === templateId) ?? null,
    [templates, templateId],
  );
  const templateVariables = selectedTemplate?.variables ?? [];

  const applyContract = useCallback((contract: ContractData) => {
    setStatus(contract.status);
    setArtistId(contract.artistId ?? '');
    setArtistName(contract.artistName ?? '');
    setTemplateId(contract.templateId ?? contract.template?.id ?? '');
    setType(contract.type);
    setTitle(contract.title);
    setCounterpartyName(contract.counterpartyName ?? '');
    setCounterpartyTaxId(contract.counterpartyTaxId ?? '');
    setStartDate(contract.startDate ?? '');
    setEndDate(contract.endDate ?? '');
    setTerritory(contract.territory ?? '');
    setExclusivity(Boolean(contract.exclusivity));
    setCompensation(compensationToForm(contract.compensation));
    setClauses(
      Array.isArray(contract.clauses)
        ? contract.clauses.map((clause) => ({
            title: toStr(clause.title),
            body: toStr(clause.body ?? clause.text ?? clause.content),
          }))
        : [],
    );
    setRenderedBody(contract.renderedBody ?? '');
    setManualBody(Boolean(contract.renderedBody));
    setVariables(() => ({
      artistName: contract.artistName ?? '',
      counterpartyName: contract.counterpartyName ?? '',
      counterpartyTaxId: contract.counterpartyTaxId ?? '',
      startDate: contract.startDate ?? '',
      endDate: contract.endDate ?? '',
      territory: contract.territory ?? '',
    }));
  }, []);

  useEffect(() => {
    adminFetch<unknown>('contracts/templates')
      .then((data) => setTemplates(asArray<Template>(data)))
      .catch(() => undefined);
    if (!contractId) {
      adminFetch<unknown>('artists')
        .then((data) => setArtists(asArray<ArtistOption>(data)))
        .catch(() => undefined);
    }
  }, [contractId]);

  useEffect(() => {
    if (contractId || initialTemplateApplied.current || !initialTemplateId || templates.length === 0) return;
    const found = templates.find((template) => template.id === initialTemplateId);
    if (found) {
      initialTemplateApplied.current = true;
      selectTemplate(found.id);
    }
  }, [contractId, initialTemplateId, templates]);

  useEffect(() => {
    if (!contractId) return;
    setLoading(true);
    adminFetch<ContractData>(`contracts/${contractId}`)
      .then(applyContract)
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [contractId, applyContract]);

  function selectArtist(id: string) {
    setArtistId(id);
    const artist = artists.find((item) => item.id === id);
    if (artist) {
      setArtistName(artist.stageName);
      setVariables((prev) => ({
        ...prev,
        artistName: artist.stageName,
        artistLegalName: artist.legalName ?? prev.artistLegalName ?? '',
      }));
    }
  }

  function selectTemplate(id: string) {
    setTemplateId(id);
    const template = templates.find((item) => item.id === id);
    if (template) {
      setType(template.type);
      setTitle((prev) => prev || template.name);
      setManualBody(false);
      setVariables((prev) => ({
        ...prev,
        artistName: prev.artistName ?? artistName,
        artistLegalName: prev.artistLegalName ?? '',
        artistIdNumber: prev.artistIdNumber ?? '',
        artistAddress: prev.artistAddress ?? '',
        counterpartyName: prev.counterpartyName || counterpartyName,
        counterpartyTaxId: prev.counterpartyTaxId || counterpartyTaxId,
        counterpartyAddress: prev.counterpartyAddress ?? '',
        startDate: prev.startDate || startDate,
        endDate: prev.endDate || endDate,
        territory: prev.territory || territory,
        governingLaw: prev.governingLaw || (template.jurisdiction === 'US' ? 'New York' : 'Colombia'),
      }));
    }
  }

  const mergePreviewVariables = useCallback(() => {
    const merged: Record<string, string> = {};
    for (const [key, value] of Object.entries(variables)) {
      if (value !== '') merged[key] = value;
    }
    if (counterpartyName) merged.counterpartyName = counterpartyName;
    if (startDate) merged.startDate = startDate;
    if (endDate) merged.endDate = endDate;
    if (territory) merged.territory = territory;
    return merged;
  }, [variables, counterpartyName, startDate, endDate, territory]);

  const requestPreview = useCallback(async () => {
    if (!templateId) return;
    try {
      const result = await adminFetch<{ renderedBody: string }>('contracts/preview', {
        method: 'POST',
        body: JSON.stringify({
          templateId,
          variables: mergePreviewVariables(),
          title,
          counterpartyName: counterpartyName || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          territory: territory || undefined,
        }),
      });
      setRenderedBody(result.renderedBody);
      setManualBody(false);
    } catch {
      // La vista previa local sigue mostrando el cuerpo actual.
    }
  }, [templateId, variables, mergePreviewVariables, counterpartyName, startDate, endDate, territory, title]);

  useEffect(() => {
    if (!templateId || manualBody || loading) return;
    const timer = setTimeout(() => void requestPreview(), 450);
    return () => clearTimeout(timer);
  }, [templateId, manualBody, loading, requestPreview]);

  async function save() {
    setBusy(true);
    setError('');
    setMessage('');
    const comp = formToCompensation(compensation);
    const clausePayload = clauses
      .filter((clause) => clause.title.trim() || clause.body.trim())
      .map((clause, index) => ({ order: index + 1, title: clause.title.trim(), body: clause.body.trim() }));
    const payload: Record<string, unknown> = {
      type,
      title,
      counterpartyName: counterpartyName || undefined,
      counterpartyTaxId: counterpartyTaxId || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      territory: territory || undefined,
      exclusivity,
      compensation: comp,
      clauses: clausePayload,
      renderedBody: renderedBody || undefined,
      templateId: templateId || undefined,
    };
    try {
      if (contractId) {
        await adminFetch(`contracts/${contractId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        setMessage('Contrato guardado.');
        const fresh = await adminFetch<ContractData>(`contracts/${contractId}`);
        applyContract(fresh);
      } else {
        const created = await adminFetch<{ id: string }>('contracts', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            artistId: artistId || undefined,
            variables: templateId ? mergePreviewVariables() : undefined,
          }),
        });
        router.push(`/admin/contratos/${created.id}`);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function runAction(path: string, body: Record<string, unknown>, okMessage: string) {
    if (!contractId) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(path, { method: 'POST', body: JSON.stringify(body) });
      const fresh = await adminFetch<ContractData>(`contracts/${contractId}`);
      applyContract(fresh);
      setMessage(okMessage);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function sendToReview() {
    if (!contractId) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await adminFetch(`contracts/${contractId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'pending_review' }),
      });
      const fresh = await adminFetch<ContractData>(`contracts/${contractId}`);
      applyContract(fresh);
      setMessage('Contrato enviado a revisión legal.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function downloadPdf() {
    if (!contractId) return;
    try {
      const res = await fetch(`/api/proxy/contracts/${contractId}/pdf`, { credentials: 'include' });
      if (!res.ok) throw new Error('No se pudo generar el PDF');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contrato-${contractId.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (loading) return <p className="text-sm text-ink/60">Cargando contrato…</p>;

  const editable = !contractId || ['draft', 'pending_review'].includes(status);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brass">Contratos</p>
          <h1 className="mt-2 text-4xl">{contractId ? 'Editor de contrato' : 'Nuevo contrato'}</h1>
          {contractId ? <p className="mt-1 text-sm text-ink/60">Estado: {status}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/contratos" className="btn btn-ghost">
            Volver al listado
          </Link>
          {contractId ? (
            <button type="button" className="btn btn-ghost" onClick={() => void downloadPdf()}>
              Descargar PDF
            </button>
          ) : null}
          <button type="button" className="btn btn-primary" disabled={busy || !editable} onClick={() => void save()}>
            {busy ? 'Guardando…' : contractId ? 'Guardar cambios' : 'Crear contrato'}
          </button>
        </div>
      </div>

      {message ? <p className="notice notice-ok">{message}</p> : null}
      {error ? <p className="notice notice-error">{error}</p> : null}
      {!editable ? (
        <p className="notice">
          Este contrato ya fue firmado o activado y su edición está bloqueada. Descarga el PDF o consulta las firmas.
        </p>
      ) : null}

      <section className="rounded-xl border border-ink/15 bg-bone p-5">
        <h2 className="text-lg font-semibold">Plantilla y base legal</h2>
        <p className="mt-1 text-sm text-ink/60">
          Elige una plantilla de sistema de Colombia o Estados Unidos. Las variables se rellenan abajo y generan la
          vista previa del documento.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="field sm:col-span-2">
            <label htmlFor="templateId">Plantilla</label>
            <select
              id="templateId"
              value={templateId}
              disabled={!editable}
              onChange={(event) => selectTemplate(event.target.value)}
            >
              <option value="">Sin plantilla (redacción libre)</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  [{template.jurisdiction}] {template.name}
                </option>
              ))}
            </select>
          </div>
          {templateVariables.map((variable) => (
            <div className="field" key={variable}>
              <label htmlFor={`var-${variable}`}>{VARIABLE_LABELS[variable] ?? variable}</label>
              <input
                id={`var-${variable}`}
                value={variables[variable] ?? ''}
                disabled={!editable}
                onChange={(event) => {
                  setManualBody(false);
                  setVariables((prev) => ({ ...prev, [variable]: event.target.value }));
                }}
              />
            </div>
          ))}
          {selectedTemplate ? (
            <div className="sm:col-span-2">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={!editable}
                onClick={() => {
                  setManualBody(false);
                  void requestPreview();
                }}
              >
                Regenerar desde plantilla
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <section className="rounded-xl border border-ink/15 bg-bone p-5">
        <h2 className="text-lg font-semibold">Datos generales</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="field lg:col-span-2">
            <label htmlFor="title">Título del contrato</label>
            <input id="title" value={title} disabled={!editable} onChange={(event) => setTitle(event.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="type">Tipo</label>
            <select id="type" value={type} disabled={!editable} onChange={(event) => setType(event.target.value)}>
              {CONTRACT_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {!contractId ? (
            <div className="field">
              <label htmlFor="artistId">Artista</label>
              <select id="artistId" value={artistId} onChange={(event) => selectArtist(event.target.value)}>
                <option value="">Sin artista</option>
                {artists.map((artist) => (
                  <option key={artist.id} value={artist.id}>
                    {artist.stageName}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="field">
              <label htmlFor="artistName">Artista</label>
              <input id="artistName" value={artistName || '—'} readOnly />
            </div>
          )}
          <div className="field">
            <label htmlFor="counterpartyName">Contraparte</label>
            <input
              id="counterpartyName"
              value={counterpartyName}
              disabled={!editable}
              onChange={(event) => {
                setManualBody(false);
                setCounterpartyName(event.target.value);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="counterpartyTaxId">NIT / RUT / ID fiscal</label>
            <input
              id="counterpartyTaxId"
              value={counterpartyTaxId}
              disabled={!editable}
              onChange={(event) => setCounterpartyTaxId(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="startDate">Inicio</label>
            <input
              id="startDate"
              type="date"
              value={startDate}
              disabled={!editable}
              onChange={(event) => {
                setManualBody(false);
                setStartDate(event.target.value);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="endDate">Fin</label>
            <input
              id="endDate"
              type="date"
              value={endDate}
              disabled={!editable}
              onChange={(event) => {
                setManualBody(false);
                setEndDate(event.target.value);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="territory">Territorio</label>
            <input
              id="territory"
              value={territory}
              disabled={!editable}
              onChange={(event) => {
                setManualBody(false);
                setTerritory(event.target.value);
              }}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={exclusivity}
              disabled={!editable}
              onChange={(event) => setExclusivity(event.target.checked)}
            />
            Exclusividad
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-ink/15 bg-bone p-5">
        <h2 className="text-lg font-semibold">Casillas económicas</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COMPENSATION_FIELDS.map((field) => (
            <div className="field" key={field.key}>
              <label htmlFor={`comp-${field.key}`}>{field.label}</label>
              <input
                id={`comp-${field.key}`}
                value={compensation[field.key] ?? ''}
                placeholder={field.placeholder}
                disabled={!editable}
                onChange={(event) => setCompensation((prev) => ({ ...prev, [field.key]: event.target.value }))}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-ink/15 bg-bone p-5">
          <h2 className="text-lg font-semibold">Texto del contrato (editable)</h2>
          <p className="text-sm text-ink/60">
            Puedes ajustar libremente el documento. Si editas aquí, la vista previa usa este texto.
          </p>
          <textarea
            rows={26}
            value={renderedBody}
            disabled={!editable}
            onChange={(event) => {
              setManualBody(true);
              setRenderedBody(event.target.value);
            }}
            className="w-full rounded border border-ink/20 bg-white p-3 font-mono text-xs leading-relaxed"
            placeholder="Selecciona una plantilla para generar el texto o redacta aquí."
          />
        </div>
        <div className="space-y-3 rounded-xl border border-ink/15 bg-bone p-5">
          <h2 className="text-lg font-semibold">Vista previa</h2>
          <p className="text-sm text-ink/60">Así se verá el documento antes de exportarlo a PDF.</p>
          <article className="max-h-[42rem] overflow-auto rounded border border-ink/15 bg-white p-6 text-sm leading-relaxed shadow-inner">
            <pre className="whitespace-pre-wrap font-serif text-[0.82rem] leading-relaxed text-ink">
              {renderedBody || 'Sin contenido todavía.'}
            </pre>
          </article>
        </div>
      </section>

      <section className="rounded-xl border border-ink/15 bg-bone p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Cláusulas adicionales</h2>
          <button
            type="button"
            className="btn btn-ghost px-3 py-1 text-xs"
            disabled={!editable}
            onClick={() => setClauses((prev) => [...prev, { title: '', body: '' }])}
          >
            + Añadir cláusula
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {clauses.length === 0 ? (
            <p className="text-sm text-ink/55">Sin cláusulas adicionales registradas.</p>
          ) : null}
          {clauses.map((clause, index) => (
            <div key={index} className="space-y-2 rounded border border-ink/10 p-3">
              <div className="flex items-center gap-2">
                <input
                  value={clause.title}
                  disabled={!editable}
                  placeholder={`Título de la cláusula ${index + 1}`}
                  className="flex-1 rounded border border-ink/20 bg-white px-3 py-1.5 text-sm"
                  onChange={(event) =>
                    setClauses((prev) => prev.map((item, i) => (i === index ? { ...item, title: event.target.value } : item)))
                  }
                />
                <button
                  type="button"
                  className="btn btn-ghost px-2 py-1 text-xs"
                  disabled={!editable}
                  onClick={() => setClauses((prev) => prev.filter((_, i) => i !== index))}
                >
                  Eliminar
                </button>
              </div>
              <textarea
                rows={2}
                value={clause.body}
                disabled={!editable}
                placeholder="Texto de la cláusula"
                className="w-full rounded border border-ink/20 bg-white px-3 py-1.5 text-sm"
                onChange={(event) =>
                  setClauses((prev) => prev.map((item, i) => (i === index ? { ...item, body: event.target.value } : item)))
                }
              />
            </div>
          ))}
        </div>
      </section>

      {contractId ? (
        <section className="flex flex-wrap gap-2 rounded-xl border border-ink/15 bg-bone p-5">
          <button type="button" className="btn btn-ghost" disabled={busy || status !== 'draft'} onClick={() => void sendToReview()}>
            Enviar a revisión legal
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy || !['draft', 'pending_review'].includes(status)}
            onClick={() =>
              void runAction(
                `contracts/${contractId}/legal-review`,
                { approved: true, notes: 'Revisión legal aprobada desde el editor.' },
                'Revisión legal aprobada. El contrato está listo para firma.',
              )
            }
          >
            Aprobar revisión legal
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy || !['draft', 'pending_review'].includes(status)}
            onClick={() =>
              void runAction(
                `contracts/${contractId}/legal-review`,
                { approved: false, notes: 'Observaciones registradas desde el editor.' },
                'Observaciones registradas. El contrato vuelve a borrador.',
              )
            }
          >
            Observar
          </button>
        </section>
      ) : null}
    </div>
  );
}
