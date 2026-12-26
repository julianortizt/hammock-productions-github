import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Carrito',
  description: 'Estado del carrito y enlaces a las tiendas oficiales de nuestros artistas.',
};

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{ cancelado?: string | string[] }>;

export default async function CarritoPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = Array.isArray(params.cancelado) ? params.cancelado[0] : params.cancelado;
  const cancelado = raw === '1' || raw === 'true';

  return (
    <div className="wrap max-w-2xl py-20">
      <p className="eyebrow section-kicker text-brass">Tienda oficial</p>
      <h1 className="mt-4 text-4xl sm:text-5xl">Tu carrito está vacío.</h1>

      {cancelado ? (
        <p className="notice notice-error mt-6" role="alert">
          El pago fue cancelado y no se realizó ningún cargo. El pedido no se completó; puedes volver a intentarlo
          desde la tienda del artista cuando quieras.
        </p>
      ) : (
        <p className="mt-6 text-base leading-relaxed text-ink/70">
          El carrito no conserva artículos entre visitas. Cada compra se inicia desde la tienda oficial de un
          artista, donde eliges productos, cantidades y completas tus datos de envío.
        </p>
      )}

      <div className="mt-9 flex flex-wrap gap-3">
        <Link href="/artistas" className="btn btn-primary">
          Explorar artistas
        </Link>
        <Link href="/" className="btn btn-ghost">
          Volver al inicio
        </Link>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-ink/50">
        Los pagos se confirman únicamente cuando la pasarela los procesa correctamente. Ningún pedido se marca como
        pagado sin verificación.
      </p>
    </div>
  );
}
