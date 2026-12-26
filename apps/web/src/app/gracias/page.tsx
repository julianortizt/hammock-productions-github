import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Gracias por tu pedido',
  description: 'Confirmación de recepción del pedido en la tienda oficial.',
};

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{ pedido?: string | string[] }>;

export default async function GraciasPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = Array.isArray(params.pedido) ? params.pedido[0] : params.pedido;
  const pedido = typeof raw === 'string' ? raw.trim() : '';

  return (
    <div className="wrap max-w-2xl py-20">
      <p className="eyebrow section-kicker text-brass">Pedido recibido</p>
      <h1 className="mt-4 text-4xl sm:text-5xl">Gracias por tu compra.</h1>

      {pedido ? (
        <p className="mt-6 text-base text-ink/75">
          Tu pedido <strong className="text-ink">{pedido}</strong> quedó registrado.
        </p>
      ) : (
        <p className="mt-6 text-base text-ink/75">Tu pedido quedó registrado en la plataforma.</p>
      )}

      <div className="notice mt-6">
        <strong>El pago se confirma cuando la pasarela lo procese.</strong> Hasta entonces el pedido figura como
        pendiente; recibirás la confirmación por el correo indicado al comprar. Si el pago no se completa, el
        pedido no se marcará como pagado.
      </div>

      <div className="mt-9 flex flex-wrap gap-3">
        <Link href="/" className="btn btn-dark">
          Volver al inicio
        </Link>
        <Link href="/artistas" className="btn btn-ghost">
          Ver artistas
        </Link>
      </div>
    </div>
  );
}
