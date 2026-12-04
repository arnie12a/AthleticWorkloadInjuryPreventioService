
from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from typing import Literal


InjuryStatus = Literal[
    "recovering",
    "modified_training",
    "returned_to_sport",
]

Severity = Literal[
    "not_assessed",
    "grade_1",
    "grade_2",
    "grade_3",
]


class InjuryCreate(BaseModel):
    injury_date: date

    injury_type: str = Field(
        min_length=1,
        max_length=120,
    )

    body_location: str = Field(
        min_length=1,
        max_length=120,
    )

    activity: str | None = Field(
        default=None,
        max_length=100,
    )

    description: str = Field(
        min_length=1,
        max_length=5000,
    )

    severity: Severity = "not_assessed"

    estimated_recovery_days: int | None = Field(
        default=None,
        ge=0,
        le=3650,
    )


class InjuryPatch(BaseModel):
    injury_type: str | None = Field(
        default=None,
        min_length=1,
        max_length=120,
    )

    body_location: str | None = Field(
        default=None,
        min_length=1,
        max_length=120,
    )

    activity: str | None = Field(
        default=None,
        max_length=100,
    )

    description: str | None = Field(
        default=None,
        min_length=1,
        max_length=5000,
    )

    severity: Severity | None = None

    estimated_recovery_days: int | None = Field(
        default=None,
        ge=0,
        le=3650,
    )

    status: InjuryStatus | None = None

    actual_return_date: date | None = None


class InjuryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    injury_date: date
    injury_type: str
    body_location: str
    activity: str | None
    description: str
    severity: str | None
    estimated_recovery_days: int | None
    status: str
    actual_return_date: date | None
    created_at: datetime


class InjuryUpdateCreate(BaseModel):
    update_date: date

    pain_level: int | None = Field(
        default=None,
        ge=0,
        le=10,
    )

    notes: str | None = Field(
        default=None,
        max_length=5000,
    )

    activity_tolerance: str | None = Field(
        default=None,
        max_length=100,
    )


class InjuryUpdateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    injury_id: UUID
    update_date: date
    pain_level: int | None
    notes: str | None
    activity_tolerance: str | None
    created_at: datetime
