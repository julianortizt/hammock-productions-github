"""Deterministic, explainable decision-support heuristics.

The service never fabricates external metrics. Every numeric score is derived from
fields supplied in the request, and every response includes provenance, limits and
an explicit human-review warning.
"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ModeName = Literal["talent_evaluation", "campaign_copy", "contract_review"]
ProviderMode = Literal["heuristic", "provider"]
RiskLevel = Literal["low", "medium", "high", "unknown"]


class StrictModel(BaseModel):
    """Base model with strict unknown-field rejection."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class TalentEvaluationInput(StrictModel):
    artist_name: str | None = Field(default=None, max_length=120)
    genre: str | None = Field(default=None, max_length=80)
    audience_size: int | None = Field(default=None, ge=0, le=1_000_000_000)
    monthly_listeners: int | None = Field(default=None, ge=0, le=1_000_000_000)
    engagement_rate: float | None = Field(default=None, ge=0.0, le=100.0)
    growth_rate_30d: float | None = Field(default=None, ge=-100.0, le=10_000.0)
    content_consistency: int | None = Field(default=None, ge=0, le=10)
    live_readiness: int | None = Field(default=None, ge=0, le=10)
    brand_fit: int | None = Field(default=None, ge=0, le=10)
    goals: str | None = Field(default=None, max_length=2000)
    notes: str | None = Field(default=None, max_length=4000)


class CampaignCopyInput(StrictModel):
    campaign_name: str | None = Field(default=None, max_length=120)
    objective: str | None = Field(default=None, max_length=120)
    platform: str | None = Field(default=None, max_length=80)
    audience: str | None = Field(default=None, max_length=300)
    tone: str | None = Field(default=None, max_length=80)
    key_message: str | None = Field(default=None, max_length=500)
    call_to_action: str | None = Field(default=None, max_length=200)
    language: str = Field(default="es", min_length=2, max_length=10)
    must_include: list[str] = Field(default_factory=list, max_length=12)
    must_avoid: list[str] = Field(default_factory=list, max_length=12)

    @field_validator("must_include", "must_avoid")
    @classmethod
    def _clean_terms(cls, value: list[str]) -> list[str]:
        cleaned: list[str] = []
        for item in value:
            text = str(item).strip()
            if text and text not in cleaned:
                cleaned.append(text[:120])
        return cleaned


class ContractReviewInput(StrictModel):
    contract_name: str | None = Field(default=None, max_length=160)
    contract_text: str = Field(min_length=20, max_length=60_000)
    jurisdiction: str | None = Field(default=None, max_length=120)
    party_role: str | None = Field(default=None, max_length=120)


class AssistRequest(StrictModel):
    mode: ModeName
    input: TalentEvaluationInput | CampaignCopyInput | ContractReviewInput
    locale: str = Field(default="es", min_length=2, max_length=10)
    request_id: str | None = Field(default=None, max_length=120)

    @model_validator(mode="after")
    def _input_matches_mode(self) -> "AssistRequest":
        expected: dict[ModeName, type[StrictModel]] = {
            "talent_evaluation": TalentEvaluationInput,
            "campaign_copy": CampaignCopyInput,
            "contract_review": ContractReviewInput,
        }
        model = expected[self.mode]
        if not isinstance(self.input, model):
            raise ValueError(f"input must match mode '{self.mode}'")
        return self


class ScoreItem(StrictModel):
    name: str
    score: int = Field(ge=0, le=100)
    weight: float = Field(ge=0.0, le=1.0)
    reason: str


class RiskFlag(StrictModel):
    code: str
    severity: RiskLevel
    message: str
    evidence: str | None = None
    recommendation: str


class Provenance(StrictModel):
    mode: ProviderMode
    provider: str | None = None
    model: str | None = None
    detail: str


class AssistResponse(StrictModel):
    mode: ModeName
    summary: str
    confidence: float = Field(ge=0.0, le=1.0)
    human_review_required: bool = True
    scores: list[ScoreItem] = Field(default_factory=list)
    flags: list[RiskFlag] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    provenance: Provenance
    limitations: list[str] = Field(default_factory=list)


class CapabilityMode(StrictModel):
    mode: ModeName
    description: str
    required_fields: list[str]
    optional_fields: list[str]


class CapabilitiesResponse(StrictModel):
    service: str
    version: str
    provider_configured: bool
    provider_name: str | None = None
    provider_model: str | None = None
    available_modes: list[CapabilityMode]
    decision_support: bool = True
    human_review_required: bool = True
    limitations: list[str] = Field(default_factory=list)


HUMAN_REVIEW_LIMITATION = (
    "Decision support only. A qualified human must review outputs before any "
    "business, legal, financial, or public-facing action."
)
NO_EXTERNAL_METRICS_LIMITATION = (
    "No external metrics were fetched or fabricated; scores and flags are derived "
    "only from the data provided in the request."
)


def _clamp(value: float, low: float = 0.0, high: float = 100.0) -> int:
    return int(max(low, min(high, round(value))))


def _confidence(available: int, total: int) -> float:
    if total <= 0:
        return 0.0
    return round(max(0.15, min(0.95, available / total)), 2)


def _risk_level(score: int) -> RiskLevel:
    if score >= 75:
        return "low"
    if score >= 50:
        return "medium"
    if score > 0:
        return "high"
    return "unknown"


def evaluate_talent(payload: TalentEvaluationInput) -> AssistResponse:
    checks: list[tuple[str, float, int | None, str]] = []
    checks.append((
        "audience_reach",
        0.2,
        _clamp(min((payload.audience_size or 0) / 100_000, 1.0) * 100)
        if payload.audience_size is not None
        else None,
        "Audience size indicates current reach; larger reach can reduce launch risk but does not guarantee fit.",
    ))
    checks.append((
        "listener_traction",
        0.2,
        _clamp(min((payload.monthly_listeners or 0) / 50_000, 1.0) * 100)
        if payload.monthly_listeners is not None
        else None,
        "Monthly listeners provide a demand signal when supplied by the requester.",
    ))
    checks.append((
        "engagement_quality",
        0.2,
        _clamp((payload.engagement_rate or 0.0) * 20)
        if payload.engagement_rate is not None
        else None,
        "Engagement rate reflects audience response quality; it should be verified in platform analytics.",
    ))
    checks.append((
        "growth_momentum",
        0.15,
        _clamp(50 + (payload.growth_rate_30d or 0.0) * 2.5)
        if payload.growth_rate_30d is not None
        else None,
        "30-day growth indicates momentum; negative growth is a risk signal, not a final decision.",
    ))
    checks.append((
        "content_consistency",
        0.1,
        _clamp((payload.content_consistency or 0) * 10)
        if payload.content_consistency is not None
        else None,
        "Consistent content output supports campaign planning and audience retention.",
    ))
    checks.append((
        "live_readiness",
        0.075,
        _clamp((payload.live_readiness or 0) * 10)
        if payload.live_readiness is not None
        else None,
        "Live readiness matters for showcases, tours, and promotional events.",
    ))
    checks.append((
        "brand_fit",
        0.075,
        _clamp((payload.brand_fit or 0) * 10)
        if payload.brand_fit is not None
        else None,
        "Brand fit should be confirmed by humans against Hammock Productions' strategy and values.",
    ))

    scores: list[ScoreItem] = []
    weighted = 0.0
    available_weight = 0.0
    available_count = 0
    for name, weight, score, reason in checks:
        if score is None:
            continue
        scores.append(ScoreItem(name=name, score=score, weight=weight, reason=reason))
        weighted += score * weight
        available_weight += weight
        available_count += 1

    overall = _clamp(weighted / available_weight) if available_weight else 0
    flags: list[RiskFlag] = []
    if payload.engagement_rate is not None and payload.engagement_rate < 1.0:
        flags.append(RiskFlag(
            code="low_engagement",
            severity="medium",
            message="Engagement rate is below 1%.",
            evidence=f"engagement_rate={payload.engagement_rate}",
            recommendation="Verify audience authenticity and content-audience fit before committing budget.",
        ))
    if payload.growth_rate_30d is not None and payload.growth_rate_30d < 0:
        flags.append(RiskFlag(
            code="negative_growth",
            severity="medium",
            message="30-day growth is negative.",
            evidence=f"growth_rate_30d={payload.growth_rate_30d}",
            recommendation="Review recent releases, channel performance, and retention before making an offer.",
        ))
    if available_count < 3:
        flags.append(RiskFlag(
            code="insufficient_data",
            severity="high",
            message="Too few evaluation fields were provided for a strong signal.",
            recommendation="Provide audience, engagement, growth, and readiness data before a commercial decision.",
        ))

    suggestions: list[str] = []
    if overall >= 75:
        suggestions.append("Prioritize a human A&R/commercial review; the supplied signals are positive.")
    elif overall >= 50:
        suggestions.append("Run a focused human review and request missing metrics before advancing.")
    else:
        suggestions.append("Collect more evidence or address weak signals before making an investment decision.")
    if payload.goals:
        suggestions.append("Map the artist's stated goals to concrete next steps and ownership.")
    if not scores:
        suggestions.append("Provide numeric or rated fields so the heuristic can produce explainable scores.")

    artist = payload.artist_name or "The talent"
    summary = (
        f"{artist} received a heuristic readiness score of {overall}/100 based on "
        f"{available_count} supplied signal(s). Risk level: {_risk_level(overall)}."
    )
    return AssistResponse(
        mode="talent_evaluation",
        summary=summary,
        confidence=_confidence(available_count, len(checks)),
        scores=scores,
        flags=flags,
        suggestions=suggestions,
        provenance=Provenance(
            mode="heuristic",
            detail="Deterministic weighted scoring over request fields; no external data used.",
        ),
        limitations=[HUMAN_REVIEW_LIMITATION, NO_EXTERNAL_METRICS_LIMITATION],
    )
