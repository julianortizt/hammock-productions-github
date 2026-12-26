"""Environment configuration for the Hammock Productions AI service.

Canonical provider variables:

* ``AI_PROVIDER_BASE_URL``
* ``AI_PROVIDER_API_KEY``
* ``AI_PROVIDER_MODEL``

The existing monorepo aliases ``AI_API_KEY``, ``AI_MODEL`` and
``AI_TIMEOUT_SECONDS`` are also accepted so the service can be started from the
root ``.env`` without duplicating secrets. Blank values never count as
configured. Secrets are stored as :class:`~pydantic.SecretStr` and are never
rendered in logs or API responses.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Annotated, Any
from urllib.parse import urlparse

from pydantic import AliasChoices, Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

CsvList = Annotated[list[str], NoDecode]


def _csv(value: Any) -> Any:
    """Accept both ``a,b`` strings and JSON/list forms for env list values."""
    if isinstance(value, str):
        return [part.strip() for part in value.split(",") if part.strip()]
    if isinstance(value, (list, tuple, set)):
        return [str(part).strip() for part in value if str(part).strip()]
    return value


def _optional_text(value: Any) -> Any:
    """Normalize blank strings to ``None`` so empty env vars are not credentials."""
    if isinstance(value, str):
        stripped = value.strip()
        return stripped or None
    return value


def _env_files() -> tuple[Path, ...]:
    """Load the monorepo env first and a service-local env second.

    pydantic-settings applies multiple files in order, so ``apps/ai/.env`` wins
    over the root ``.env``. Process environment variables still win over both.
    """
    service_dir = Path(__file__).resolve().parents[1]
    ancestors = [parent / ".env" for parent in service_dir.parents]
    local_env = service_dir / ".env"
    return tuple(path for path in (*ancestors, local_env) if path.exists())


class Settings(BaseSettings):
    """Validated runtime settings. No credential is ever exposed by repr/logs."""

    model_config = SettingsConfigDict(
        env_file=_env_files(),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
        populate_by_name=True,
    )

    service_name: str = "hammock-ai"
    environment: str = "development"
    version: str = "1.0.0"

    ai_provider_base_url: str | None = Field(
        default=None,
        validation_alias=AliasChoices("AI_PROVIDER_BASE_URL", "AI_PROVIDER_URL"),
    )
    ai_provider_api_key: SecretStr | None = Field(
        default=None,
        validation_alias=AliasChoices("AI_PROVIDER_API_KEY", "AI_API_KEY"),
    )
    ai_provider_model: str | None = Field(
        default=None,
        validation_alias=AliasChoices("AI_PROVIDER_MODEL", "AI_MODEL"),
    )
    ai_provider_timeout_seconds: float = Field(
        default=25.0,
        ge=0.1,
        le=120.0,
        validation_alias=AliasChoices("AI_PROVIDER_TIMEOUT_SECONDS", "AI_TIMEOUT_SECONDS"),
    )
    ai_provider_temperature: float = Field(default=0.2, ge=0.0, le=2.0)
    ai_provider_max_tokens: int = Field(default=700, ge=64, le=4000)
    ai_provider_max_input_chars: int = Field(default=12_000, ge=1_000, le=200_000)

    cors_allow_origins: CsvList = Field(
        default_factory=lambda: ["http://localhost:3000"],
        validation_alias=AliasChoices(
            "AI_CORS_ALLOW_ORIGINS", "CORS_ALLOW_ORIGINS", "WEB_ORIGIN"
        ),
    )
    cors_allow_credentials: bool = Field(
        default=False,
        validation_alias=AliasChoices("AI_CORS_ALLOW_CREDENTIALS", "CORS_ALLOW_CREDENTIALS"),
    )
    cors_allow_methods: CsvList = Field(
        default_factory=lambda: ["GET", "POST", "OPTIONS"],
        validation_alias=AliasChoices("AI_CORS_ALLOW_METHODS", "CORS_ALLOW_METHODS"),
    )
    cors_allow_headers: CsvList = Field(
        default_factory=lambda: ["Authorization", "Content-Type"],
        validation_alias=AliasChoices("AI_CORS_ALLOW_HEADERS", "CORS_ALLOW_HEADERS"),
    )

    @field_validator("ai_provider_base_url", "ai_provider_model", mode="before")
    @classmethod
    def _text_or_none(cls, value: Any) -> Any:
        return _optional_text(value)

    @field_validator("ai_provider_api_key", mode="before")
    @classmethod
    def _secret_or_none(cls, value: Any) -> Any:
        return _optional_text(value)

    @field_validator("ai_provider_base_url")
    @classmethod
    def _valid_base_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.rstrip("/")
        parsed = urlparse(value)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("AI_PROVIDER_BASE_URL must be an http(s) URL")
        return value

    @field_validator(
        "cors_allow_origins", "cors_allow_methods", "cors_allow_headers", mode="before"
    )
    @classmethod
    def _parse_csv(cls, value: Any) -> Any:
        return _csv(value)

    @model_validator(mode="after")
    def _safe_cors_defaults(self) -> Settings:
        # Browsers reject wildcard origins with credentials; keep the config usable.
        if "*" in self.cors_allow_origins and self.cors_allow_credentials:
            object.__setattr__(self, "cors_allow_credentials", False)
        return self

    @property
    def provider_configured(self) -> bool:
        """True only when all three canonical values are present and non-blank."""
        key = self.ai_provider_api_key
        return bool(
            self.ai_provider_base_url
            and self.ai_provider_model
            and key is not None
            and key.get_secret_value().strip()
        )

    @property
    def provider_missing_config(self) -> list[str]:
        """Canonical names still required to enable the optional provider."""
        missing: list[str] = []
        if not self.ai_provider_base_url:
            missing.append("AI_PROVIDER_BASE_URL")
        key = self.ai_provider_api_key
        if key is None or not key.get_secret_value().strip():
            missing.append("AI_PROVIDER_API_KEY")
        if not self.ai_provider_model:
            missing.append("AI_PROVIDER_MODEL")
        return missing

    @property
    def provider_chat_url(self) -> str:
        """Chat Completions URL for the configured OpenAI-compatible provider."""
        base = (self.ai_provider_base_url or "").rstrip("/")
        if base.lower().endswith("/chat/completions"):
            return base
        return f"{base}/chat/completions"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Process-wide settings cache; tests can build isolated Settings instances."""
    return Settings()
