'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { adminFetch, asArray } from '@/lib/admin-api';

export type Field = {
  name: string;
  label: string;
  type?: 'text' | 'email' | 'number' | 'date' | 'textarea' | 'json' | 'select' | 'multi-select' | 'checkbox' | 'url';
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  optionsPath?: string;
  optionValueKey?: string;
  optionLabelKey?: string;
  defaultValue?: string | number | boolean;
  placeholder?: string;
  hint?: string;
};

export type RowAction = {
  label: string;
  method: 'POST' | 'PATCH' | 'DELETE' | 'GET';
  path: (row: Record<string, unknown>) => string;
  body?: (row: Record<string, unknown>, value: string) => Record<string, unknown>;
  input?: {
    label: string;
    name: string;
    options?: Array<{ value: string; label: string }>;
    type?: 'select' | 'text' | 'number';
    placeholder?: string;
    defaultValue?: string;
  };
  tone?: 'primary' | 'ghost';
  download?: boolean;
};

export type PanelConfig = {
  title: string;
  description: string;
  listPath: string;
  createPath?: string;
  detailHref?: (row: Record<string, unknown>) => string;
  fields?: Field[];
  actions?: RowAction[];
  columns?: string[];
  emptyText?: string;
  /** Mostrar el botón «Ver» con el JSON crudo de la fila. */
  showJson?: boolean;
};

function valueOf(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') return JSON.stringify(value).slice(0, 120);
  return String(value).slice(0, 160);
}

function FieldInput({ field, id }: { field: Field; id: string }) {
  const type = field.type ?? 'text';
  const [remoteOptions, setRemoteOptions] = useState<Array<{ value: string; label: string }>>([]);

  useEffect(() => {
    if (!field.optionsPath) return;
    adminFetch<unknown>(field.optionsPath)
      .then((payload) => {
        const valueKey = field.optionValueKey ?? 'id';
        const labelKey = field.optionLabelKey ?? 'name';
        setRemoteOptions(
          asArray<Record<string, unknown>>(payload).map((row) => ({
            value: String(row[valueKey] ?? ''),
            label: String(row[labelKey] ?? row[valueKey] ?? '—'),
          })),
        );
      })
      .catch(() => setRemoteOptions([]));
  }, [field.optionsPath, field.optionValueKey, field.optionLabelKey]);

  if (type === 'textarea' || type === 'json') {
    return (
      <textarea
        id={id}
        name={field.name}
        required={field.required}
        placeholder={field.placeholder ?? (type === 'json' ? '{"clave":"valor"}' : undefined)}
        rows={type === 'json' ? 3 : 3}
      />
    );
  }
  if (type === 'select' || type === 'multi-select') {
    return (
      <select
        id={id}
        name={field.name}
        required={field.required}
        multiple={type === 'multi-select'}
        size={type === 'multi-select' ? 4 : undefined}
        defaultValue={type === 'multi-select' ? undefined : String(field.defaultValue ?? '')}
      >
        {type === 'select' ? (
          <option value="" disabled>
            Seleccionar…
          </option>
        ) : null}
        {(field.options ?? remoteOptions).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  if (type === 'checkbox') {
    return <input id={id} type="checkbox" name={field.name} defaultChecked={Boolean(field.defaultValue)} />;
  }
  return (
    <input
      id={id}
      type={type}
      name={field.name}
      required={field.required}
      defaultValue={field.defaultValue as string | number | undefined}
      placeholder={field.placeholder}
    />
  );
}

export function ResourcePanel({ config }: { config: PanelConfig }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [actionValues, setActionValues] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await adminFetch<unknown>(config.listPath);
      setRows(asArray<Record<string, unknown>>(payload));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [config.listPath]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body: Record<string, unknown> = {};
    for (const field of config.fields ?? []) {
      if (field.type === 'checkbox') {
        if (field.required) body[field.name] = data.get(field.name) === 'on';
        else if (data.get(field.name) === 'on') body[field.name] = true;
        continue;
      }
      if (field.type === 'multi-select') {
        const values = data.getAll(field.name).map(String).filter(Boolean);
        if (values.length === 0 && field.required) {
          setError(`Selecciona al menos una opción en ${field.label}.`);
          return;
        }
        if (values.length > 0) body[field.name] = values;
        continue;
      }
      const raw = String(data.get(field.name) ?? '').trim();
      if (!raw && !field.required) continue;
      if (field.type === 'json') {
        try {
          body[field.name] = JSON.parse(raw);
        } catch {
          setError(`JSON inválido en ${field.label}.`);
          return;
        }
        continue;
      }
      body[field.name] = field.type === 'number' ? Number(raw) : raw;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminFetch(config.createPath!, { method: 'POST', body: JSON.stringify(body) });
      setNotice('Registro creado correctamente.');
      form.reset();
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onAction(action: RowAction, row: Record<string, unknown>) {
    const key = String(row.id ?? '');
    const value = action.input
      ? (actionValues[`${action.label}-${key}`] ?? action.input.defaultValue ?? '')
      : '';
    if (action.input && !value) {
      setError(`Selecciona o ingresa un valor para «${action.input.label}».`);
      return;
    }
    if (!action.download && !window.confirm(`Confirmar: ${action.label}?`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (action.download || action.method === 'GET') {
        const res = await fetch(`/api/proxy/${action.path(row)}`, { credentials: 'include' });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error((data as { message?: string }).message || 'No se pudo descargar el archivo');
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const cd = res.headers.get('content-disposition') || '';
        const match = cd.match(/filename="?([^";]+)"?/i);
        a.href = url;
        a.download = match?.[1] || 'documento.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setNotice('PDF descargado.');
      } else {
        await adminFetch(action.path(row), {
          method: action.method,
          body: action.body ? JSON.stringify(action.body(row, value)) : undefined,
        });
        setNotice(`${action.label} ejecutado.`);
        await load();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const columns = config.columns ?? (rows[0] ? Object.keys(rows[0]).slice(0, 6) : []);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-4xl">{config.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">{config.description}</p>
      </div>

      {error ? <p className="notice notice-error">{error}</p> : null}
      {notice ? <p className="notice notice-ok">{notice}</p> : null}

      {config.createPath && config.fields ? (
        <details className="rounded-xl border border-ink/15 bg-bone p-5" open>
          <summary className="cursor-pointer font-semibold">Nuevo registro</summary>
          <form onSubmit={onCreate} className="mt-5 grid gap-4 sm:grid-cols-2">
            {config.fields.map((field) => (
              <div className="field" key={field.name}>
                <label htmlFor={`f-${field.name}`}>{field.label}</label>
                <FieldInput field={field} id={`f-${field.name}`} />
                {field.hint ? <span className="hint">{field.hint}</span> : null}
              </div>
            ))}
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </details>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-ink/15 bg-bone">
        <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
          <p className="text-sm font-semibold">{rows.length} registros</p>
          <button type="button" className="btn btn-ghost px-3 py-1 text-xs" onClick={() => void load()} disabled={loading}>
            {loading ? 'Cargando…' : 'Actualizar'}
          </button>
        </div>
        {loading ? (
          <p className="p-6 text-sm text-ink/55">Cargando datos reales…</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-sm text-ink/55">{config.emptyText ?? 'No hay registros todavía.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-bone-dim/60 uppercase tracking-[0.1em] text-ink/55">
                <tr>
                  {columns.map((column) => (
                    <th key={column} className="px-4 py-3 font-semibold">
                      {column}
                    </th>
                  ))}
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {rows.map((row, index) => {
                  const key = String(row.id ?? index);
                  return (
                    <FragmentRow
                      key={key}
                      row={row}
                      columns={columns}
                      expanded={expanded === key}
                      onToggle={() => setExpanded(expanded === key ? null : key)}
                      actions={config.actions}
                      detailHref={config.detailHref}
                      actionValues={actionValues}
                      setActionValues={setActionValues}
                      onAction={onAction}
                      busy={busy}
                      showJson={config.showJson !== false}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function FragmentRow({
  row,
  columns,
  expanded,
  onToggle,
  actions,
  actionValues,
  setActionValues,
  onAction,
  busy,
  detailHref,
  showJson,
}: {
  row: Record<string, unknown>;
  columns: string[];
  expanded: boolean;
  onToggle: () => void;
  actions?: RowAction[];
  detailHref?: (row: Record<string, unknown>) => string;
  actionValues: Record<string, string>;
  setActionValues: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onAction: (action: RowAction, row: Record<string, unknown>) => void;
  busy: boolean;
  showJson: boolean;
}) {
  const key = String(row.id ?? '');
  return (
    <>
      <tr>
        {columns.map((column) => (
          <td key={column} className="px-4 py-3 align-top">
            {valueOf(row, column)}
          </td>
        ))}
        <td className="px-4 py-3 text-right">
          <div className="flex flex-wrap justify-end gap-2">
            {(actions ?? []).map((action) => (
              <div key={action.label} className="flex items-center gap-1">
                {action.input ? (
                  action.input.type && action.input.type !== 'select' ? (
                    <input
                      type={action.input.type}
                      value={actionValues[`${action.label}-${key}`] ?? action.input.defaultValue ?? ''}
                      placeholder={action.input.placeholder ?? action.input.label}
                      onChange={(event) =>
                        setActionValues((prev) => ({ ...prev, [`${action.label}-${key}`]: event.target.value }))
                      }
                      className="w-36 rounded border border-ink/20 bg-bone px-2 py-1 text-xs"
                    />
                  ) : (
                    <select
                      value={actionValues[`${action.label}-${key}`] ?? action.input.defaultValue ?? ''}
                      onChange={(event) =>
                        setActionValues((prev) => ({ ...prev, [`${action.label}-${key}`]: event.target.value }))
                      }
                      className="rounded border border-ink/20 bg-bone px-2 py-1 text-xs"
                    >
                      <option value="">{action.input.label}</option>
                      {(action.input.options ?? []).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  )
                ) : null}
                <button
                  type="button"
                  className={`btn px-3 py-1 text-xs ${action.tone === 'primary' ? 'btn-primary' : 'btn-ghost'}`}
                  disabled={busy}
                  onClick={() => onAction(action, row)}
                >
                  {action.label}
                </button>
              </div>
            ))}
            {detailHref ? (
              <Link href={detailHref(row)} className="btn btn-ghost px-3 py-1 text-xs">
                Editar
              </Link>
            ) : null}
            {showJson ? (
              <button type="button" className="btn btn-ghost px-3 py-1 text-xs" onClick={onToggle}>
                {expanded ? 'Ocultar' : 'Ver'}
              </button>
            ) : null}
          </div>
        </td>
      </tr>
      {showJson && expanded ? (
        <tr>
          <td colSpan={columns.length + 1} className="bg-bone-dim/30 px-4 py-3">
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-[0.7rem] leading-relaxed">
              {JSON.stringify(row, null, 2)}
            </pre>
          </td>
        </tr>
      ) : null}
    </>
  );
}
