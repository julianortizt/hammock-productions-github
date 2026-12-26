"""Pruebas del contrato HTTP del servicio de IA (modo heurístico)."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

TASKS = [
    "artist_bio",
    "press_release",
    "social_caption",
    "campaign_ideas",
    "email_draft",
    "contract_summary",
    "talent_summary",
    "market_brief",
]

SAMPLE_INPUT = (
    "Valentina Ríos presentó su nuevo sencillo en Bogotá y prepara una gira "
    "acústica por tres ciudades durante el próximo trimestre."
)

SAMPLE_CONTEXT = {
    "artist": {"stageName": "Valentina Ríos", "city": "Bogotá", "country": "Colombia"}
}


# ---------------------------------------------------------------------------
# GET /health
# ---------------------------------------------------------------------------


def test_health_ok_en_modo_heuristico(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "hammock-ai"
    assert body["providerConfigured"] is False
    assert body["mode"] == "heuristic"
    assert body["humanReviewRequired"] is True


# ---------------------------------------------------------------------------
# GET /v1/capabilities
# ---------------------------------------------------------------------------


def test_capabilities_expone_las_ocho_tareas(client):
    response = client.get("/v1/capabilities")
    assert response.status_code == 200
    body = response.json()
    assert body["tasks"] == TASKS
    assert len(body["tasks"]) == 8
    assert body["providerConfigured"] is False
    assert body["decisionSupport"] is True
    assert body["humanReviewRequired"] is True
    assert isinstance(body["limitations"], list) and body["limitations"]
    limites = " ".join(body["limitations"]).lower()
    assert "no ejecuta" in limites
    assert "acciones contractuales" in limites


# ---------------------------------------------------------------------------
# POST /v1/assist
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("task", TASKS)
def test_assist_heuristico_para_cada_tarea(client, task):
    response = client.post(
        "/v1/assist",
        json={
            "task": task,
            "input": SAMPLE_INPUT,
            "context": SAMPLE_CONTEXT,
            "locale": "es",
            "requestedBy": "pytest",
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["task"] == task
    assert body["mode"] == "heuristic"
    assert body["provider"] == "hammock-heuristics"
    assert body["model"] == "deterministic-v1"
    assert isinstance(body["content"], str) and body["content"].strip()
    assert isinstance(body["warnings"], list) and body["warnings"]
    assert any("verifica" in w.lower() for w in body["warnings"])


@pytest.mark.parametrize("task", TASKS)
def test_assist_incluye_aviso_de_revision_humana(client, task):
    response = client.post(
        "/v1/assist",
        json={"task": task, "input": SAMPLE_INPUT, "context": SAMPLE_CONTEXT},
    )
    assert response.status_code == 200
    body = response.json()
    avisos = " ".join(body["warnings"]).lower()
    # Todas las tareas devuelven advertencias que exigen verificar el borrador
    # antes de publicar o firmar; ninguna se presenta como verdad final.
    assert "no se consultaron fuentes externas" in avisos
    assert "verifica cifras, fechas y declaraciones antes de publicar o firmar" in avisos
    assert body["content"].strip()


def test_assist_no_inventa_acciones_ni_campos_de_ejecucion(client):
    response = client.post(
        "/v1/assist",
        json={"task": "market_brief", "input": SAMPLE_INPUT, "context": SAMPLE_CONTEXT},
    )
    assert response.status_code == 200
    body = response.json()
    # El contrato solo devuelve texto y advertencias; no hay campos que
    # indiquen ejecución de publicaciones, pagos, correos o firmas.
    assert set(body.keys()) == {"task", "provider", "model", "mode", "content", "warnings"}
    serializado = str(body).lower()
    for verbo in ("actionexecuted", "published", "payment_sent", "email_sent", "signed"):
        assert verbo not in serializado
    assert "no se presentan estimaciones como datos observados" in body["content"].lower()


def test_assist_contract_summary_advierte_sin_valor_juridico(client):
    response = client.post(
        "/v1/assist",
        json={"task": "contract_summary", "input": SAMPLE_INPUT},
    )
    assert response.status_code == 200
    contenido = response.json()["content"].lower()
    assert "sin valor jurídico" in contenido
    assert "no sustituye" in contenido


def test_assist_talent_summary_deja_decision_en_humanos(client):
    response = client.post(
        "/v1/assist",
        json={"task": "talent_summary", "input": SAMPLE_INPUT},
    )
    assert response.status_code == 200
    assert "decisión final es humana" in response.json()["content"].lower()


def test_assist_contexto_territorial_agrega_advertencia(client):
    response = client.post(
        "/v1/assist",
        json={"task": "artist_bio", "input": SAMPLE_INPUT, "context": SAMPLE_CONTEXT},
    )
    assert response.status_code == 200
    body = response.json()
    assert any("Contexto territorial recibido" in w for w in body["warnings"])
    assert "Valentina Ríos" in body["content"]


# ---------------------------------------------------------------------------
# Validación de entrada
# ---------------------------------------------------------------------------


def test_assist_input_demasiado_corto_devuelve_422(client):
    response = client.post("/v1/assist", json={"task": "artist_bio", "input": "hola"})
    assert response.status_code == 422


def test_assist_tarea_invalida_devuelve_422(client):
    response = client.post(
        "/v1/assist",
        json={"task": "accion_no_permitida", "input": SAMPLE_INPUT},
    )
    assert response.status_code == 422


def test_assist_sin_input_devuelve_422(client):
    response = client.post("/v1/assist", json={"task": "artist_bio"})
    assert response.status_code == 422


def test_assist_input_mayor_al_maximo_del_esquema_devuelve_422(client):
    # El esquema AssistRequest limita input a 8000 caracteres.
    response = client.post(
        "/v1/assist",
        json={"task": "market_brief", "input": "a" * 8001},
    )
    assert response.status_code == 422


def test_assist_input_mayor_al_maximo_configurado_devuelve_413(client, main, monkeypatch):
    # Con un límite operativo menor que el del esquema, el handler responde 413.
    settings = main._settings
    monkeypatch.setattr(
        main,
        "_settings",
        SimpleNamespace(
            provider_configured=False,
            ai_provider_max_input_chars=1000,
            ai_provider_model=settings.ai_provider_model,
        ),
    )
    response = client.post(
        "/v1/assist",
        json={"task": "market_brief", "input": "a" * 1001},
    )
    assert response.status_code == 413


def test_assist_acepta_input_en_el_limite_del_esquema(client):
    response = client.post(
        "/v1/assist",
        json={"task": "artist_bio", "input": "a" * 8000},
    )
    assert response.status_code == 200
    assert response.json()["mode"] == "heuristic"
