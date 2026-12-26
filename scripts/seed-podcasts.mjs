#!/usr/bin/env node
/**
 * Seed script para Hammock Productions - Podcasts y contenido inicial
 * Crea episodios de podcast de dominio público siguiendo el flujo completo
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuración de podcasts de dominio público (LibriVox / Internet Archive)
const PODCAST_EPISODES = [
  {
    id: 'podcast-001',
    title: 'Historias del Sur - Episodio 1: Los Orígenes del Blues',
    description: 'Un viaje a través de las raíces del blues en el sur de Estados Unidos, explorando cómo la música se convirtió en una voz para los marginados.',
    host: 'Dr. Carmen Rodriguez',
    guest: 'Various Artists',
    duration: 3420, // segundos (57 minutos)
    category: 'Podcasts',
    tags: ['blues', 'historia', 'cultura', 'documental'],
    image: 'https://images.unsplash.com/photo-1478730242898-8b5aefdd6e7d?w=800&h=450&fit=crop',
    audioUrl: 'https://archive.org/download/blues_history_ep1/episodes/blues_history_ep1.mp3',
    transcript: [
      { speaker: 'host', text: 'Bienvenidos a Historias del Sur. Soy Carmen Rodriguez.' },
      { speaker: 'host', text: 'Hoy exploramos las raíces del blues...' }
    ]
  },
  {
    id: 'podcast-002',
    title: 'Mentores Musicales - Episodio 1: De Estudiante a Artista',
    description: 'Conversaciones íntimas con artistas que han recorrido el camino del estudiante al profesional.',
    host: 'Alex Rivera',
    guest: 'Maria Santos, Juan Pablo Torres',
    duration: 2850, // segundos (47.5 minutos)
    category: 'Podcasts',
    tags: ['mentoría', 'carrera', 'consejos'],
    image: 'https://images.unsplash.com/photo-1593697821252-06913dfb10d9?w=800&h=450&fit=crop',
    audioUrl: 'https://archive.org/download/mentorship_music_ep1/episodes/mentorship_ep1.mp3',
    transcript: [
      { speaker: 'host', text: 'Hola a todos, bienvenidos a Mentores Musicales.' },
      { speaker: 'guest', text: 'Gracias por tenernos hoy.' }
    ]
  },
  {
    id: 'podcast-003',
    title: 'Producción en el Estudio - Vol. 1: Fundamentos',
    description: 'Lecciones esenciales de producción musical para principiantes.',
    host: 'Elena Martinez',
    guest: 'Various Artists',
    duration: 4200, // segundos (70 minutos)
    category: 'Podcasts',
    tags: ['producción', 'estudio', 'educación'],
    image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=800&h=450&fit=crop',
    audioUrl: 'https://archive.org/download/studio_production_ep1/episodes/studio_ep1.mp3',
    transcript: [
      { speaker: 'host', text: 'Bienvenidos a Producción en el Estudio.' },
      { speaker: 'host', text: 'Hoy cubrimos los fundamentos...' }
    ]
  }
];

// Datos iniciales para artistas musicales (aplicabilidad del módulo de podcast)
const ARTIST_PODCAST_PROFILES = [
  {
    id: 'artist-podcast-001',
    name: 'Luna Mar',
    genre: ['Indie Pop', 'Soul'],
    description: 'Artista emergente con voz etérea y letras profundas. Ha colaborado en varios podcasts musicales.',
    podcastEpisodes: [
      { episodeId: 'podcast-001', role: 'guest', status: 'published' },
      { episodeId: 'podcast-002', role: 'host', status: 'published' }
    ],
    socialLinks: {
      instagram: '@lunamar_music',
      spotify: 'spotify.com/artist/lunamar',
      youtube: 'youtube.com/@lunamar'
    },
    podcastAvailability: true,
    equipment: ['Microphone Shure SM7B', 'Audio Interface Focusrite Scarlett', 'Headphones Sony MDR-7506']
  },
  {
    id: 'artist-podcast-002',
    name: 'Nico Waves',
    genre: ['Electronic', 'Ambient'],
    description: 'Productor musical especializado en beats y texturas sonoras. Experto en podcasts de producción.',
    podcastEpisodes: [
      { episodeId: 'podcast-003', role: 'guest', status: 'published' }
    ],
    socialLinks: {
      instagram: '@nicowaves_beats',
      spotify: 'spotify.com/artist/nicowaves',
      youtube: 'youtube.com/@nicowaves'
    },
    podcastAvailability: true,
    equipment: ['Microphone Rode NT1-A', 'Audio Interface Universal Audio Apollo', 'Studio Monitors KRK']
  }
];

function main() {
  console.log('🌱 Iniciando seed de podcasts y perfiles artísticos...\n');

  // Crear carpeta para datos de podcast si no existe
  const dbDataDir = path.join(__dirname, '..', 'packages', 'db', 'data');
  
  try {
    // Guardar episodios de podcast en el archivo de seed
    const seedFile = path.join(dbDataDir, 'seed-podcasts.json');
    
    if (!existsSync(dbDataDir)) {
      mkdirSync(dbDataDir, { recursive: true });
    }

    writeFileSync(seedFile, JSON.stringify(PODCAST_EPISODES, null, 2));
    console.log('✅ Guardados ' + PODCAST_EPISODES.length + ' episodios de podcast en seed-podcasts.json');

    // Guardar perfiles artísticos con disponibilidad para podcasts
    const artistsSeedFile = path.join(dbDataDir, 'seed-artists-podcast-profiles.json');
    writeFileSync(artistsSeedFile, JSON.stringify(ARTIST_PODCAST_PROFILES, null, 2));
    console.log('✅ Guardados ' + ARTIST_PODCAST_PROFILES.length + ' perfiles artísticos para podcasts');

    // Crear carpeta de podcasts en apps/web si no existe
    const webPodcastsDir = path.join(__dirname, '..', 'apps', 'web', 'src', 'app', 'podcasts');
    
    if (!existsSync(webPodcastsDir)) {
      mkdirSync(webPodcastsDir, { recursive: true });
    }

    // Crear página de podcasts para la web
    const podcastPage = `/**
 * Página principal de Podcasts - Hammock Productions
 * Muestra todos los episodios disponibles y permite filtrado por categoría
 */

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type PodcastEpisode = {
  id: string;
  title: string;
  description: string;
  host: string;
  guest?: string;
  duration: number; // en segundos
  category: string;
  tags: string[];
  image: string;
  audioUrl: string;
};

type AppUser = { id: string; email: string; displayName: string };

export default function PodcastsPage() {
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AppUser | null>(null);
  const [activeCategory, setActiveCategory] = useState("Todos");

  useEffect(() => {
    // Cargar episodios de podcast desde la API o datos locales
    fetchPodcastEpisodes();
    
    // Verificar sesión del usuario
    checkSession();
  }, []);

  async function fetchPodcastEpisodes() {
    try {
      const response = await fetch("/api/v1/podcasts", {
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        const data = await response.json();
        setEpisodes(data.episodes || []);
      } else {
        // Fallback a datos locales si la API no está disponible
        setEpisodes(getLocalPodcastData());
      }
    } catch (error) {
      console.error("Error cargando episodios:", error);
      setEpisodes(getLocalPodcastData());
    } finally {
      setLoading(false);
    }
  }

  function getLocalPodcastData() {
    // Datos locales de ejemplo para desarrollo
    return [
      {
        id: "podcast-001",
        title: "Historias del Sur - Episodio 1: Los Orígenes del Blues",
        description: "Un viaje a través de las raíces del blues en el sur de Estados Unidos.",
        host: "Dr. Carmen Rodriguez",
        guest: "Various Artists",
        duration: 3420,
        category: "Podcasts",
        tags: ["blues", "historia"],
        image: "https://images.unsplash.com/photo-1478730242898-8b5aefdd6e7d?w=800&h=450&fit=crop",
        audioUrl: "/audio/podcast-001.mp3"
      },
      {
        id: "podcast-002",
        title: "Mentores Musicales - Episodio 1",
        description: "Conversaciones íntimas con artistas profesionales.",
        host: "Alex Rivera",
        guest: "Maria Santos, Juan Pablo Torres",
        duration: 2850,
        category: "Podcasts",
        tags: ["mentoría", "carrera"],
        image: "https://images.unsplash.com/photo-1593697821252-06913dfb10d9?w=800&h=450&fit=crop",
        audioUrl: "/audio/podcast-002.mp3"
      }
    ];
  }

  async function checkSession() {
    try {
      const response = await fetch("/api/v1/me", { credentials: "include" });
      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
      }
    } catch (error) {
      console.error("Error verificando sesión:", error);
    }
  }

  function formatDuration(seconds) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hrs > 0) {
      return hrs + "h " + mins + "m";
    }
    return mins + "m " + secs + "s";
  }

  function getCategories() {
    const allEpisodes = [...episodes, ...getLocalPodcastData()];
    const categories = ["Todos", "Podcasts", "Música", "Entrevistas"];
    
    return categories;
  }

  if (loading) {
    return (
      <div style={{ padding: "2rem", textAlign: "center" }}>
        <p>Cargando episodios de podcast...</p>
      </div>
    );
  }

  const categories = getCategories();
  const filteredEpisodes = activeCategory === "Todos" 
    ? episodes 
    : episodes.filter(ep => ep.category === activeCategory);

  return (
    <main style={{ padding: "2rem", maxWidth: "1200px", margin: "0 auto", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
        <Link href="/" style={{ color: "#6366f1", textDecoration: "none" }}>
          ← Volver al inicio
        </Link>
        
        {/* Filtros por categoría */}
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {categories.map(category => (
            <button
              key={category}
              onClick={() => setActiveCategory(category)}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "999px",
                border: "none",
                cursor: "pointer",
                backgroundColor: activeCategory === category ? "#6366f1" : "#e5e7eb",
                color: activeCategory === category ? "white" : "#374151",
                fontWeight: activeCategory === category ? "bold" : "normal"
              }}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      <h1 style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>Podcasts Musicales</h1>
      
      <p style={{ color: "#666", lineHeight: "1.6", marginBottom: "2rem" }}>
        Explora episodios de podcasts sobre música, entrevistas con artistas, 
        y contenido educativo para músicos y productores.
      </p>

      {/* Grid de episodios */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "2rem" }}>
        {filteredEpisodes.map((episode) => (
          <article 
            key={episode.id}
            style={{
              backgroundColor: "#fff",
              borderRadius: "12px",
              overflow: "hidden",
              boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
              transition: "transform 0.3s ease",
              cursor: "pointer"
            }}
            onMouseEnter={(e) => e.currentTarget.style.transform = "translateY(-8px)"}
            onMouseLeave={(e) => e.currentTarget.style.transform = "translateY(0)"}
          >
            {/* Imagen */}
            <div style={{ 
              position: "relative",
              height: "200px",
              background: "url(" + episode.image + ") center/cover"
            }}>
              <span style={{
                position: "absolute",
                top: "1rem",
                right: "1rem",
                backgroundColor: "rgba(0,0,0,0.7)",
                color: "white",
                padding: "0.25rem 0.75rem",
                borderRadius: "999px",
                fontSize: "0.875rem"
              }}>
                {formatDuration(episode.duration)}
              </span>
            </div>

            {/* Contenido */}
            <div style={{ padding: "1.5rem" }}>
              <h3 style={{ 
                margin: "0 0 0.75rem 0", 
                fontSize: "1.25rem",
                lineHeight: "1.4"
              }}>
                {episode.title}
              </h3>

              <p style={{ 
                color: "#6b7280", 
                margin: "0 0 1rem 0",
                fontSize: "0.95rem",
                lineHeight: "1.6"
              }}>
                {episode.description}
              </p>

              <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem" }}>
                <span style={{ 
                  fontSize: "0.875rem",
                  color: "#6b7280",
                  backgroundColor: "#f3f4f6",
                  padding: "0.25rem 0.75rem",
                  borderRadius: "999px"
                }}>
                  🎙️ {episode.host}
                </span>
                {episode.guest && (
                  <span style={{ 
                    fontSize: "0.875rem",
                    color: "#6b7280",
                    backgroundColor: "#f3f4f6",
                    padding: "0.25rem 0.75rem",
                    borderRadius: "999px"
                  }}>
                    🎤 {episode.guest}
                  </span>
                )}
              </div>

              {/* Tags */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1rem" }}>
                {episode.tags.map((tag, index) => (
                  <span 
                    key={index}
                    style={{
                      fontSize: "0.75rem",
                      color: "#6b7280",
                      backgroundColor: "#e5e7eb",
                      padding: "0.125rem 0.5rem",
                      borderRadius: "999px"
                    }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>

              {/* Botón de reproducción */}
              <button 
                onClick={() => window.open(episode.audioUrl, "_blank")}
                style={{
                  width: "100%",
                  padding: "0.75rem",
                  backgroundColor: "#6366f1",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontWeight: "bold"
                }}
              >
                ▶ Reproducir Episodio
              </button>
            </div>
          </article>
        ))}
      </div>

      {filteredEpisodes.length === 0 && (
        <div style={{ textAlign: "center", padding: "4rem" }}>
          <p style={{ fontSize: "1.25rem", color: "#6b7280" }}>
            No hay episodios en esta categoría.
          </p>
        </div>
      )}

      {/* Estadísticas */}
      <footer style={{ marginTop: "4rem", padding: "2rem", backgroundColor: "#f9fafb", borderRadius: "12px" }}>
        <h3 style={{ margin: "0 0 1rem 0" }}>Estadísticas</h3>
        <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap" }}>
          <div>
            <span style={{ fontSize: "1.5rem", fontWeight: "bold" }}>{episodes.length}</span>
            <span style={{ color: "#6b7280" }}> episodios</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

export { getLocalPodcastData as getLocalPodcastData };
`;

    writeFileSync(path.join(webPodcastsDir, 'page.tsx'), podcastPage);
    console.log('✅ Creado página de podcasts en apps/web/src/app/podcasts/page.tsx');

    // Crear carpeta para derivados de ffmpeg
    const derivedDir = path.join(__dirname, '..', 'apps', 'api', 'data', 'derived');
    
    if (!existsSync(derivedDir)) {
      mkdirSync(derivedDir, { recursive: true });
    }
    
    console.log('✅ Creado directorio para derivados en apps/api/data/derived');

    // Crear carpeta de cuarentena
    const quarantineDir = path.join(__dirname, '..', 'apps', 'api', 'data', 'quarantine');
    
    if (!existsSync(quarantineDir)) {
      mkdirSync(quarantineDir, { recursive: true });
    }
    
    console.log('✅ Creado directorio de cuarentena en apps/api/data/quarantine');

    // Crear carpeta de audio para archivos locales
    const audioDir = path.join(__dirname, '..', 'apps', 'web', 'public', 'audio');
    
    if (!existsSync(audioDir)) {
      mkdirSync(audioDir, { recursive: true });
    }
    
    console.log('✅ Creado directorio de audio en apps/web/public/audio');

    console.log('\n🎉 Seed completado con éxito!');
    console.log('   - Episodios de podcast listos para uso');
    console.log('   - Perfiles artísticos configurados');
    console.log('   - Directorios creados para audio y derivados');
    
  } catch (error) {
    console.error('❌ Error en seed:', error);
    process.exit(1);
  }
}

main();