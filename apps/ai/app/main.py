"""Hammock Productions AI service.

Decision-support microservice used by the NestJS API. It always answers with a
deterministic, explainable draft when no LLM provider is configured, and never
executes actions: every output requires human review.
"""

from __future__ import annotations

import json
from typing import Any, Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .config import get_settings

Task = Literal[
    "artist_bio",
    "press_release",
    "social_caption",
    "campaign_ideas",
    "email_draft",
    "contract_summary",
    "talent_summary",
    "market_brief",
]

app = FastAPI(
    title="Hammock Productions AI Service",
    version="1.0.0",
    description="Borradores asistidos con revisión humana obligatoria.",
)

_settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=_settings.cors_allow_origins,
    allow_credentials=_settings.cors_allow_credentials,
    allow_methods=_settings.cors_allow_methods,
    allow_headers=_settings.cors_allow_headers,
)


class AssistRequest(BaseModel):
    task: Task
    input: str = Field(min_length=5, max_length=8000)
    context: dict[str, Any] = Field(default_factory=dict)
    locale: str = Field(default="es", max_length=10)
    requestedBy: str | None = Field(default=None, max_length=120)


class AssistResponse(BaseModel):
    task: str
    provider: str
    model: str
    mode: Literal["provider", "heuristic"]
    content: str
    warnings: list[str] = Field(default_factory=list)


def _artist_name(context: dict[str, Any]) -> str:
    artist = context.get("artist")
    if isinstance(artist, dict):
        name = artist.get("stageName")
        if isinstance(name, str) and name.strip():
            return name.strip()
    return "el artista"


def _heuristic(task: Task, request: AssistRequest) -> tuple[str, list[str]]:
    """Deterministic drafts derived only from the request. No invented facts."""
    subject = _artist_name(request.context)
    brief = request.input.strip()
    warnings = [
        "Borrador generado con plantillas determinísticas: no se consultaron fuentes externas.",
        "Verifica cifras, fechas y declaraciones antes de publicar o firmar.",
    ]

    if task == "artist_bio":
        content = (
            f"{subject.capitalize()} — perfil artístico (borrador)\n\n"
            f"{brief}\n\n"
            "Línea editorial sugerida: presentar la trayectoria, el territorio y la propuesta sonora sin "
            "atribuir logros no verificados. Cerrar con el enfoque de carrera y una invitación a escuchar "
            "el catálogo."
        )
    elif task == "press_release":
        content = (
            "COMUNICADO DE PRENSA (BORRADOR)\n\n"
            f"Tema: {brief}\n\n"
            f"Bogotá — Hammock Productions presenta una actualización sobre {subject}. "
            f"{brief}\n\n"
            "Sobre el artista: completar con biografía aprobada y enlaces oficiales.\n"
            "Contacto de prensa: completar nombre, correo y teléfono.\n\n"
            "Nota: este texto requiere aprobación de management y revisión de datos antes de su envío."
        )
    elif task == "social_caption":
        content = (
            f"{brief}\n\n"
            "Versión corta: una idea, un dato verificable y una llamada a la acción.\n"
            "Versión larga: contexto de la canción o la fecha, créditos y enlace.\n\n"
            "Hashtags sugeridos: solo los que correspondan al género, la ciudad y la campaña. "
            "No usar etiquetas ajenas al contenido."
        )
    elif task == "campaign_ideas":
        content = (
            f"Brief de campaña: {brief}\n\n"
            "1. Objetivo y público: definir un solo objetivo medible y el segmento prioritario.\n"
            "2. Territorio: ciudad o país donde existe audiencia comprobada.\n"
            "3. Canales: orgánico (contenido y comunidad) y pagado (solo con presupuesto aprobado).\n"
            "4. Piezas: video vertical, carrusel editorial y nota de prensa local.\n"
            "5. Medición: alcance, retención, clics, solicitudes de contratación y costo por resultado.\n"
            "6. Riesgos: no prometer viralidad ni comprar seguidores.\n"
        )
    elif task == "email_draft":
        content = (
            f"Asunto: {brief[:120]}\n\n"
            "Hola,\n\n"
            "Escribimos desde Hammock Productions para dar contexto sobre el siguiente paso. "
            f"{brief}\n\n"
            "Quedamos atentos a tus comentarios y a las fechas que propongas.\n\n"
            "Cordialmente,\nEquipo Hammock Productions"
        )
    elif task == "contract_summary":
        content = (
            "RESUMEN DE CONTRATO (BORRADOR, SIN VALOR JURÍDICO)\n\n"
            f"Documento: {brief[:300]}\n\n"
            "Puntos a verificar por revisión jurídica:\n"
            "1. Partes, representantes e identificación.\n"
            "2. Objeto, territorio y exclusividad.\n"
            "3. Duración, renovación y terminación.\n"
            "4. Honorarios, comisiones y forma de pago.\n"
            "5. Derechos administrados y derechos que conserva el artista.\n"
            "6. Confidencialidad y resolución de controversias.\n\n"
            "Este resumen no sustituye la lectura del contrato ni la asesoría de un profesional competente."
        )
    elif task == "talent_summary":
        content = (
            "FICHA DE CANDIDATURA (BORRADOR)\n\n"
            f"Material aportado: {brief}\n\n"
            "Evaluación sugerida: revisar calidad vocal, afinación, interpretación, presencia escénica, "
            "identidad y potencial comercial con la rúbrica configurada. La decisión final es humana.\n"
            "Siguiente paso: audición o entrevista, dejando registro en el expediente."
        )
    else:  # market_brief
        content = (
            f"BRIEF DE MERCADO (BORRADOR)\n\n"
            f"Consulta: {brief}\n\n"
            "Datos requeridos antes de decidir: demanda de búsqueda, audiencia del artista, competencia "
            "local, costos de adquisición y oportunidades de contratación.\n"
            "No se presentan estimaciones como datos observados. Registrar fuente y fecha de cada cifra."
        )

    if isinstance(request.context.get("artist"), dict):
        artist = request.context["artist"]
        if artist.get("city") or artist.get("country"):
            warnings.append(
                "Contexto territorial recibido: "
                f"{artist.get('city') or '—'}, {artist.get('country') or '—'}. Confirmar vigencia."
            )
    return content, warnings


def _provider_call(request: AssistRequest) -> tuple[str, list[str]] | None:
    """Call an OpenAI-compatible provider when fully configured."""
    settings = _settings
    if not settings.provider_configured:
        return None
    import urllib.error
    import urllib.request

    system = (
        "Eres un asistente editorial de una agencia musical. Responde en español neutro. "
        "No inventes cifras, premios ni contratos. Señala vacíos de información. "
        "Entrega un borrador claro y accionable para revisión humana."
    )
    payload = {
        "model": settings.ai_provider_model,
        "temperature": settings.ai_provider_temperature,
        "max_tokens": settings.ai_provider_max_tokens,
        "messages": [
            {"role": "system", "content": system},
            {
                "role": "user",
                "content": json.dumps(
                    {
                        "task": request.task,
                        "input": request.input,
                        "context": request.context,
                        "locale": request.locale,
                    },
                    ensure_ascii=False,
                ),
            },
        ],
    }
    http_request = urllib.request.Request(
        settings.provider_chat_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {settings.ai_provider_api_key.get_secret_value()}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(http_request, timeout=settings.ai_provider_timeout_seconds) as response:
            body = json.loads(response.read().decode("utf-8"))
        content = body["choices"][0]["message"]["content"]
        return str(content), ["Contenido generado por un proveedor externo; requiere revisión humana."]
    except (urllib.error.URLError, KeyError, IndexError, TimeoutError, ValueError):
        return None


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": _settings.service_name,
        "version": _settings.version,
        "providerConfigured": _settings.provider_configured,
        "mode": "provider" if _settings.provider_configured else "heuristic",
        "humanReviewRequired": True,
    }


@app.get("/v1/capabilities")
def capabilities() -> dict[str, Any]:
    return {
        "tasks": [
            "artist_bio",
            "press_release",
            "social_caption",
            "campaign_ideas",
            "email_draft",
            "contract_summary",
            "talent_summary",
            "market_brief",
        ],
        "providerConfigured": _settings.provider_configured,
        "decisionSupport": True,
        "humanReviewRequired": True,
        "limitations": [
            "No consulta plataformas externas ni inventa métricas.",
            "No ejecuta publicaciones, pagos ni acciones contractuales.",
        ],
    }


@app.post("/v1/assist", response_model=AssistResponse)
def assist(request: AssistRequest) -> AssistResponse:
    if len(request.input) > _settings.ai_provider_max_input_chars:
        raise HTTPException(status_code=413, detail="Entrada demasiado extensa")

    if _settings.provider_configured:
        result = _provider_call(request)
        if result is not None:
            content, warnings = result
            return AssistResponse(
                task=request.task,
                provider="openai-compatible",
                model=_settings.ai_provider_model or "unknown",
                mode="provider",
                content=content,
                warnings=warnings,
            )

    content, warnings = _heuristic(request.task, request)
    if _settings.provider_configured:
        warnings.append("El proveedor no respondió; se usó el generador heurístico local.")
    return AssistResponse(
        task=request.task,
        provider="hammock-heuristics",
        model="deterministic-v1",
        mode="heuristic",
        content=content,
        warnings=warnings,
    )
