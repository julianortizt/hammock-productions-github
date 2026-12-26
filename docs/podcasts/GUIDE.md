# Guía del Módulo de Podcasts - Hammock Productions

## 🎙️ Introducción

El módulo de podcasts permite a los artistas musicales participar como hosts o invitados en episodios de podcast, ampliando su alcance y visibilidad.

## 📋 Características Principales

### Para Artistas Musicales

1. **Disponibilidad para Podcasts**
   - Registro de interés en ser host o guest
   - Perfil con equipo de grabación documentado
   - Historial de episodios publicados

2. **Beneficios del Módulo**
   - Aumento de visibilidad y credibilidad
   - Conexión con otros artistas y productores
   - Contenido educativo para fans
   - Oportunidades de patrocinio

### Para la Plataforma

1. **Gestión de Episodios**
   - Catálogo organizado por categorías
   - Transcripciones disponibles
   - Estadísticas de reproducción
   - Integración con redes sociales

2. **Monetización**
   - Patrocinios por episodio
   - Membresías premium para contenido exclusivo
   - Merchandising integrado

## 🚀 Configuración Inicial

### 1. Ejecutar Seed de Podcasts

```bash
node scripts/seed-podcasts.mjs
```

Esto creará:
- ✅ 3 episodios iniciales de podcast
- ✅ Perfiles de artistas disponibles
- ✅ Estructura de directorios para audio

### 2. Verificar Instalación

```bash
# Listar episodios creados
cat packages/db/data/seed-podcasts.json

# Ver perfiles artísticos
cat packages/db/data/seed-artists-podcast-profiles.json
```

## 📂 Estructura de Archivos

```
apps/web/src/app/podcasts/
├── page.tsx              # Página principal de podcasts
└── api/v1/podcasts/route.ts  # API endpoint

packages/db/data/
├── seed-podcasts.json    # Datos iniciales de episodios
└── seed-artists-podcast-profiles.json  # Perfiles artísticos

apps/web/public/audio/    # Directorio para archivos de audio
```

## 🎯 Uso del Módulo

### Para Artistas (Registro)

1. **Acceder al panel de artista**
   ```
   http://localhost:3000/admin/artist
   ```

2. **Configurar disponibilidad para podcasts**
   - Marcar "Disponible para entrevistas"
   - Seleccionar géneros musicales
   - Documentar equipo de grabación
   - Añadir enlaces a redes sociales

3. **Crear perfil completo**
   - Biografía profesional
   - Portafolio de trabajos anteriores
   - Preferencias de formato (entrevista, panel, etc.)

### Para Administradores (Gestión)

1. **Revisar solicitudes de podcast**
   ```bash
   http://localhost:4000/admin/podcasts
   ```

2. **Aprobar episodios propuestos**
   - Revisar derechos y permisos
   - Verificar disponibilidad de invitados
   - Aprobar fecha de grabación

3. **Publicar episodios**
   - Subir archivos de audio
   - Escribir transcripciones
   - Añadir metadatos y tags

## 📊 Estadísticas Disponibles

El módulo proporciona métricas clave:

- **Reproducciones totales** por episodio
- **Tiempo promedio de escucha**
- **Crecimiento de audiencia** mensual
- **Interacciones en redes sociales**
- **Conversiones a membresías**

## 🔧 Integración con API

### Endpoints Disponibles

```javascript
// Listar todos los episodios
GET /api/v1/podcasts

// Crear nuevo episodio (admin)
POST /api/v1/podcasts

// Obtener episodio específico
GET /api/v1/podcasts/:id

// Actualizar estado de episodio
PUT /api/v1/podcasts/:id/status

// Eliminar episodio (admin)
DELETE /api/v1/podcasts/:id
```

### Ejemplo de Respuesta API

```json
{
  "success": true,
  "count": 3,
  "episodes": [
    {
      "id": "podcast-001",
      "title": "Historias del Sur - Episodio 1",
      "description": "...",
      "host": "Dr. Carmen Rodriguez",
      "guest": "Various Artists",
      "duration": 3420,
      "category": "Podcasts",
      "tags": ["blues", "historia"],
      "image": "https://...",
      "audioUrl": "/audio/podcast-001.mp3"
    }
  ]
}
```

## 🎨 Personalización

### Cambiar Tema de Podcasts

Edita `apps/web/src/app/podcasts/page.tsx`:

```typescript
// Cambiar colores primarios
const primaryColor = "#6366f1"; // Indigo
const secondaryColor = "#8b5cf6"; // Violet

// Cambiar fuente
fontFamily: "system-ui, sans-serif"
```

### Añadir Categorías Personalizadas

En `apps/web/src/app/podcasts/page.tsx`:

```typescript
const categories = [
  "Todos", 
  "Podcasts", 
  "Música", 
  "Entrevistas",
  "Educación",      // Nueva categoría
  "Behind the Scenes"  // Otra nueva
];
```

## 📈 Métricas de Éxito

### KPIs Recomendados

1. **Crecimiento de Audiencia**
   - +20% mensual objetivo
   - Retención promedio >40%

2. **Engagement**
   - Likes/compartidos por episodio: 50+
   - Comentarios por episodio: 10+

3. **Conversión**
   - Suscriptores nuevos: 5% de oyentes
   - Membresías activas: 3% de suscriptores

## 🔐 Consideraciones Legales

### Derechos de Autor

- ✅ Verificar permisos para invitados
- ✅ Confirmar derechos de composición y master
- ✅ Documentar licencias de samples
- ✅ Revisar acuerdos con patrocinadores

### Privacidad

- ✅ Consentimiento informado para grabación
- ✅ Política de uso de imagen
- ✅ Términos de participación claros
- ✅ Cumplimiento GDPR/LOPD según región

## 🛠️ Troubleshooting

### Problemas Comunes

#### Episodios no aparecen en la lista

**Solución:**
```bash
# Verificar archivo de seed
cat packages/db/data/seed-podcasts.json

# Reiniciar API
npm run dev -w @hammock/api
```

#### Audio no reproduce

**Posibles causas:**
- Archivo de audio no existe en `apps/web/public/audio/`
- URL incorrecta en el objeto episodio
- CORS issues si es URL externa

**Solución:**
```bash
# Crear archivo placeholder
touch apps/web/public/audio/podcast-placeholder.mp3
```

#### Categorías no filtran correctamente

**Verificar:**
1. Todos los episodios tienen `category` definido
2. Valores coinciden exactamente con las categorías en el frontend

## 📚 Recursos Adicionales

- [Documentación de Next.js para Podcasts](https://nextjs.org/docs/pages/building-your-application/routing/dynamic-routes)
- [Best Practices para Podcasts Web](https://podcasters.net/web-podcast-player/)
- [HTML5 Audio API Reference](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement)

## 🤝 Contribuyendo

Si deseas mejorar el módulo de podcasts:

1. **Reportar bugs** en GitHub Issues
2. **Sugerir features** con casos de uso claros
3. **Contribuir código** siguiendo las guidelines del proyecto

---

**Última actualización:** Diciembre 2024  
**Versión:** 1.0.0  
**Licencia:** MIT