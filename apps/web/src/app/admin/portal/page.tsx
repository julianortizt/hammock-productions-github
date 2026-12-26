"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { adminFetch, asArray } from "@/lib/admin-api";

type Me = { fullName?: string; email?: string; roles?: string[]; artistIds?: string[] };
type Artist = { id: string; stageName: string; status?: string; city?: string; country?: string };
type Booking = { id: string; status: string; requesterName?: string; eventDate?: string; city?: string; artistId?: string; eventName?: string };

export default function ArtistPortalPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        // Prefer dedicated portal endpoint; fallback for compatibility.
        try {
          const portal = await adminFetch<any>("portal/me");
          const user = portal?.user ?? null;
          const artistList = asArray<Artist>(portal?.artists);
          setMe({
            fullName: user?.fullName,
            email: user?.email,
            roles: asArray<any>(portal?.assignments).map((a: any) => a.roleName || a.roleKey).filter(Boolean),
            artistIds: artistList.map((a) => a.id),
          });
          setArtists(artistList);
          setBookings(asArray<Booking>(portal?.bookings));
          setEvents(asArray<any>(portal?.events));
          return;
        } catch {
          // fallback below
        }

        const m = await adminFetch<Me>("auth/me");
        setMe(m);
        const [a, b, e] = await Promise.all([
          adminFetch<unknown>("artists").catch(() => []),
          adminFetch<unknown>("bookings").catch(() => []),
          adminFetch<unknown>("events").catch(() => []),
        ]);
        const artistList = asArray<Artist>(a);
        const mine = m.artistIds?.length ? artistList.filter((x) => m.artistIds!.includes(x.id)) : artistList;
        setArtists(mine);
        const bookingList = asArray<Booking>(b);
        setBookings(m.artistIds?.length ? bookingList.filter((x) => !x.artistId || m.artistIds!.includes(x.artistId)) : bookingList);
        setEvents(asArray(e));
      } catch (err) {
        setError((err as Error).message);
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow text-brass">Portal privado</p>
        <h1 className="mt-2 text-4xl">Mi espacio de artista</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/65">
          Acceso individual para revisar información autorizada, solicitudes/eventos relacionados y accesos rápidos de operación. Los datos mostrados dependen de tus permisos y artista asignado.
        </p>
      </div>
      {error ? <p className="notice notice-error">{error}</p> : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="surface rounded-2xl p-5">
          <p className="text-xs uppercase tracking-[0.14em] text-ink/50">Usuario</p>
          <p className="mt-2 text-lg font-semibold">{me?.fullName ?? "—"}</p>
          <p className="text-sm text-ink/60">{me?.email ?? ""}</p>
          <p className="mt-2 text-xs text-ink/50">{me?.roles?.join(", ") ?? "—"}</p>
        </div>
        <div className="surface rounded-2xl p-5">
          <p className="text-xs uppercase tracking-[0.14em] text-ink/50">Artistas asignados</p>
          <p className="mt-2 font-display text-4xl text-ink">{artists.length}</p>
          <p className="text-sm text-ink/60">Con acceso autorizado</p>
        </div>
        <div className="surface rounded-2xl p-5">
          <p className="text-xs uppercase tracking-[0.14em] text-ink/50">Solicitudes visibles</p>
          <p className="mt-2 font-display text-4xl text-ink">{bookings.length}</p>
          <p className="text-sm text-ink/60">Contrataciones relacionadas</p>
        </div>
      </section>

      <section className="surface rounded-2xl p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl">Mis perfiles</h2>
          <Link href="/admin/artistas" className="btn btn-ghost px-4 py-2 text-xs">Gestionar</Link>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {artists.length === 0 ? <p className="text-sm text-ink/55">No hay artistas asignados o visibles para este usuario.</p> : artists.map((a) => (
            <div key={a.id} className="rounded-xl border border-ink/10 bg-white/70 p-4">
              <p className="font-semibold">{a.stageName}</p>
              <p className="text-sm text-ink/60">{[a.city, a.country].filter(Boolean).join(", ") || "Sin ubicación"}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.12em] text-brass">{a.status ?? "—"}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="surface rounded-2xl p-6">
          <h2 className="text-2xl">Solicitudes y contrataciones</h2>
          <div className="mt-4 space-y-3">
            {bookings.slice(0, 8).map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-3 border-b border-ink/10 pb-3 text-sm">
                <div>
                  <p className="font-medium">{b.eventName ?? b.requesterName ?? "Solicitud"}</p>
                  <p className="text-ink/55">{b.city ?? "—"} {b.eventDate ? `· ${b.eventDate}` : ""}</p>
                </div>
                <span className="rounded-full bg-ink/5 px-3 py-1 text-xs capitalize">{String(b.status || "").replace(/_/g, " ")}</span>
              </div>
            ))}
            {bookings.length === 0 ? <p className="text-sm text-ink/55">No hay solicitudes visibles.</p> : null}
          </div>
        </div>
        <div className="surface rounded-2xl p-6">
          <h2 className="text-2xl">Agenda / eventos</h2>
          <div className="mt-4 space-y-3">
            {events.slice(0, 8).map((e: any) => (
              <div key={e.id} className="border-b border-ink/10 pb-3 text-sm">
                <p className="font-medium">{e.title ?? e.name ?? "Evento"}</p>
                <p className="text-ink/55">{e.date ?? e.eventDate ?? e.startsAt ?? "Sin fecha"} {e.city ? `· ${e.city}` : ""}</p>
              </div>
            ))}
            {events.length === 0 ? <p className="text-sm text-ink/55">No hay eventos visibles.</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
