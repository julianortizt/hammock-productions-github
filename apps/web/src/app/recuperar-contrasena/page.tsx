import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetPasswordForm } from '@/components/reset-password-form';

export const metadata: Metadata = {
  title: 'Recuperar contraseña',
  description: 'Solicita un enlace para restablecer la contraseña de tu cuenta.',
};

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{ token?: string | string[] }>;

export default async function RecuperarContrasenaPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = Array.isArray(params.token) ? params.token[0] : params.token;
  const token = (raw ?? '').trim();

  return (
    <div className="wrap max-w-md py-20">
      <p className="eyebrow text-brass">Acceso</p>
      <h1 className="mt-3 text-4xl">{token ? 'Nueva contraseña' : 'Recuperar contraseña'}</h1>
      <p className="mt-3 text-sm leading-relaxed text-ink/65">
        {token
          ? 'Ingresa una contraseña nueva de al menos 10 caracteres. Al confirmarla se cerrarán todas tus sesiones activas.'
          : 'Escribe el correo de tu cuenta y la organización. Si existe una cuenta activa, se enviará un enlace de recuperación válido por 30 minutos.'}
      </p>

      <div className="mt-8 rounded-sm border border-ink/15 bg-bone p-6">
        <ResetPasswordForm token={token} />
      </div>

      <p className="mt-6 text-xs leading-relaxed text-ink/50">
        {token
          ? 'Si el enlace expiró, solicita uno nuevo.'
          : 'El envío real requiere SMTP configurado en el servidor. Sin SMTP no se simula el correo.'}{' '}
        <Link href="/recuperar-contrasena" className="underline underline-offset-4">
          Solicitar otro enlace
        </Link>
        {' · '}
        <Link href="/admin/login" className="underline underline-offset-4">
          Volver al panel
        </Link>
      </p>
    </div>
  );
}
