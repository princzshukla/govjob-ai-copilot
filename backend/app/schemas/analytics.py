from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AnalyticsEventIn(BaseModel):
    """A single acquisition event. Extras are rejected so a client cannot
    inject a user id or other fields we did not intend to store."""

    model_config = ConfigDict(extra="forbid")

    event_type: Literal["visit", "signup"]
    visit_id: str = Field(min_length=1, max_length=64)
    utm_source: str | None = Field(default=None, max_length=128)
    utm_medium: str | None = Field(default=None, max_length=128)
    utm_campaign: str | None = Field(default=None, max_length=128)
    path: str | None = Field(default=None, max_length=512)

    @field_validator("visit_id", "utm_source", "utm_medium", "utm_campaign", "path")
    @classmethod
    def _clean(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None
