"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgSlug, setOrgSlug] = useState("cumbre");
  const [mfaCode, setMfaCode] = useState("");
  const [needsMfa, setNeedsMfa] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, orgSlug, mfaCode: mfaCode || undefined }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message ?? "No se pudo iniciar sesión");
      if (payload.mfaRequired) {
        setNeedsMfa(true);
        setLoading(false);
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[70vh] bg-bone-dim/50 py-14">
      <div className="wrap max-w-md">
        <div className="rounded-sm border border-ink/15 bg-bone p-8">
          <p className="eyebrow text-brass">Acceso restringido</p>
          <h1 className="mt-3 text-3xl">Panel interno</h1>
          <p className="mt-2 text-sm text-ink/60">
            Credenciales de demostración: <code className="text-xs">admin@hammock.local</code> /{" "}
            <code className="text-xs">CambieEstaClave1!</code>. Cámbialas en producción antes de exponer el
            sistema.
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="field">
              <label htmlFor="orgSlug">Organización</label>
              <input id="orgSlug" value={orgSlug} onChange={(e) => setOrgSlug(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="email">Correo</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="password">Contraseña</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {needsMfa ? (
              <div className="field">
                <label htmlFor="mfaCode">Código de autenticación (TOTP)</label>
                <input
                  id="mfaCode"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                />
              </div>
            ) : null}
            {error ? <p className="notice notice-error">{error}</p> : null}
            <button type="submit" className="btn btn-primary w-full" disabled={loading}>
              {loading ? "Verificando..." : needsMfa ? "Verificar código" : "Entrar"}
            </button>
          </form>
          <p className="mt-5 text-xs text-ink/50">
            Las sesiones usan cookies HttpOnly. Los tokens de acceso se renuevan automáticamente mediante el
            token de refresco.
          </p>
          <p className="mt-2 text-xs text-ink/60">
            <Link href="/recuperar-contrasena" className="underline underline-offset-4">
              ¿Olvidaste tu contraseña?
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
