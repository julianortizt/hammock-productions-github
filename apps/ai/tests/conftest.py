"""Configuración aislada de pytest para el servicio de IA.

Fuerza modo heurístico (sin proveedor externo configurado) antes de importar
la aplicación, sin importar lo que contenga el ``.env`` de la raíz.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

AI_DIR = Path(__file__).resolve().parents[1]
if str(AI_DIR) not in sys.path:
    sys.path.insert(0, str(AI_DIR))

# Cualquier valor en blanco se normaliza a None en app.config.
for _key in (
    "AI_PROVIDER_BASE_URL",
    "AI_PROVIDER_URL",
    "AI_PROVIDER_API_KEY",
    "AI_API_KEY",
    "AI_PROVIDER_MODEL",
    "AI_MODEL",
):
    os.environ[_key] = ""

from app import main as main_module  # noqa: E402
from app.config import get_settings  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

get_settings.cache_clear()


@pytest.fixture(scope="session")
def client() -> TestClient:
    with TestClient(main_module.app) as test_client:
        yield test_client


@pytest.fixture()
def main():
    return main_module
