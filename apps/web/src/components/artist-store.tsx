'use client';

import { useMemo, useState } from 'react';
import { publicPost } from '@/lib/client';

export interface StoreProduct {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  type: string;
  price: string;
  currency: string;
  stock: number | null;
  imageUrl: string | null;
}

type OrderResult = {
  order: { number: string; total: string; currency: string; status: string };
  payment: { provider: string; status: string; checkoutUrl?: string; note?: string };
};

function formatMoney(value: number, currency: string) {
  try {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString('es-CO')}`;
  }
}

export function ArtistStore({ artistSlug, products }: { artistSlug: string; products: StoreProduct[] }) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');
  const [result, setResult] = useState<OrderResult | null>(null);

  const currency = products[0]?.currency ?? 'COP';
  const total = useMemo(
    () =>
      Object.entries(cart).reduce((sum, [id, quantity]) => {
        const product = products.find((item) => item.id === id);
        return sum + (product ? Number(product.price) * quantity : 0);
      }, 0),
    [cart, products],
  );
  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);

  function change(id: string, delta: number, stock: number | null) {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      if (stock !== null && next > stock) return prev;
      const copy = { ...prev };
      if (next === 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  }

  async function checkout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const str = (key: string) => String(data.get(key) ?? '').trim();
    setStatus('loading');
    setError('');
    try {
      const payload = await publicPost<OrderResult>(`/sites/${artistSlug}/orders`, {
        customerName: str('customerName'),
        customerEmail: str('customerEmail'),
        country: str('country').toUpperCase() || undefined,
        city: str('city') || undefined,
        address: str('address') || undefined,
        items: Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity })),
      });
      setResult(payload);
      setCart({});
      if (payload.payment.checkoutUrl) {
        window.location.href = payload.payment.checkoutUrl;
        return;
      }
      setStatus('done');
      form.reset();
    } catch (err) {
      setError((err as Error).message);
      setStatus('error');
    }
  }

  if (products.length === 0) return null;

  return (
    <section id="tienda" className="border-t py-20" style={{ borderColor: 'color-mix(in srgb, currentColor 15%, transparent)' }}>
      <div className="mx-auto w-full max-w-6xl px-6">
        <p className="eyebrow" style={{ color: 'var(--site-accent)' }}>
          Tienda oficial
        </p>
        <h2 className="mt-3 text-4xl">Merchandising y ediciones</h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed opacity-65">
          Compra directa con la agencia. El pedido queda registrado y el pago se confirma por el medio disponible;
          ninguna compra se marca como pagada sin verificación.
        </p>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-4 sm:grid-cols-2">
            {products.map((product) => {
              const quantity = cart[product.id] ?? 0;
              const soldOut = product.stock !== null && product.stock <= 0;
              return (
                <article
                  key={product.id}
                  className="overflow-hidden rounded-sm border"
                  style={{ borderColor: 'color-mix(in srgb, currentColor 18%, transparent)' }}
                >
                  {product.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={product.imageUrl} alt={product.name} className="aspect-square w-full object-cover" />
                  ) : (
                    <div
                      className="flex aspect-square items-center justify-center text-sm opacity-40"
                      style={{ background: 'var(--site-surface)' }}
                    >
                      {product.name}
                    </div>
                  )}
                  <div className="p-5">
                    <p className="text-lg">{product.name}</p>
                    {product.description ? <p className="mt-1 text-xs opacity-60">{product.description}</p> : null}
                    <p className="mt-2 text-sm" style={{ color: 'var(--site-accent)' }}>
                      {formatMoney(Number(product.price), product.currency)}
                    </p>
                    <p className="mt-1 text-[0.7rem] uppercase tracking-[0.12em] opacity-45">
                      {soldOut ? 'Agotado' : product.stock === null ? 'Disponible' : `${product.stock} disponibles`}
                    </p>
                    <div className="mt-4 flex items-center gap-3">
                      <button
                        type="button"
                        className="btn btn-ghost px-3 py-1 text-xs"
                        disabled={soldOut || quantity === 0}
                        onClick={() => change(product.id, -1, product.stock)}
                      >
                        −
                      </button>
                      <span className="min-w-6 text-center text-sm">{quantity}</span>
                      <button
                        type="button"
                        className="btn btn-ghost px-3 py-1 text-xs"
                        disabled={soldOut}
                        onClick={() => change(product.id, 1, product.stock)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div
            className="self-start rounded-sm p-6"
            style={{ background: 'var(--site-surface)' }}
          >
            {status === 'done' && result ? (
              <div>
                <p className="text-xl">Pedido registrado</p>
                <p className="mt-2 text-sm opacity-70">
                  Número <strong>{result.order.number}</strong> · {formatMoney(Number(result.order.total), result.order.currency)}
                </p>
                <p className="mt-3 text-xs opacity-60">{result.payment.note}</p>
                <button
                  type="button"
                  className="btn btn-ghost mt-5 px-4 py-2 text-xs"
                  onClick={() => {
                    setStatus('idle');
                    setResult(null);
                  }}
                >
                  Hacer otro pedido
                </button>
              </div>
            ) : (
              <form onSubmit={checkout} className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="uppercase tracking-[0.14em] opacity-60">Carrito</span>
                  <span>{count} artículo(s)</span>
                </div>
                <p className="text-3xl">{formatMoney(total, currency)}</p>

                <div className="field">
                  <label htmlFor="customerName">Nombre completo *</label>
                  <input id="customerName" name="customerName" required minLength={2} maxLength={180} />
                </div>
                <div className="field">
                  <label htmlFor="customerEmail">Correo *</label>
                  <input id="customerEmail" name="customerEmail" type="email" required maxLength={180} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="field">
                    <label htmlFor="city">Ciudad</label>
                    <input id="city" name="city" maxLength={120} />
                  </div>
                  <div className="field">
                    <label htmlFor="country">País (ISO 2)</label>
                    <input id="country" name="country" maxLength={2} defaultValue="CO" className="uppercase" />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="address">Dirección de envío</label>
                  <input id="address" name="address" maxLength={400} />
                </div>

                {status === 'error' ? <p className="notice notice-error">{error}</p> : null}
                <button type="submit" className="btn btn-primary w-full" disabled={status === 'loading' || count === 0}>
                  {status === 'loading' ? 'Procesando…' : 'Confirmar pedido'}
                </button>
                <p className="text-[0.7rem] leading-relaxed opacity-50">
                  Al confirmar se registra un pedido real. El envío y el pago se coordinan después; no se cobra en
                  este paso salvo que exista una pasarela configurada.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
