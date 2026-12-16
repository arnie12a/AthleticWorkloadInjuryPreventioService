import uuid
from uuid import uuid4
from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    String,
    Integer,
    Float,
    Date,
    DateTime,
    Text,
    ForeignKey,
    Boolean, 

)

from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from database import Base
from sqlalchemy import Boolean


class WorkoutDB(Base):
    __tablename__ = "workouts"
        
    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    user_id = Column(
        UUID(as_uuid=True),
        nullable=True,
        index=True
    )

    filename = Column(String, nullable=False)

    description = Column(
    Text,
    nullable=True
)

    is_favorite = Column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false"
    )

    file_hash = Column(
        String(64),
        nullable=False,
        unique=True
    )

    sport = Column(String, nullable=True)
    start_time = Column(DateTime, nullable=True)

    duration_seconds = Column(Float, nullable=True)
    distance_meters = Column(Float, nullable=True)

    avg_heart_rate = Column(Integer, nullable=True)
    max_heart_rate = Column(Integer, nullable=True)

    total_ascent = Column(Float, nullable=True)
    total_descent = Column(Float, nullable=True)

    calories = Column(Integer, nullable=True)

    # Calculated from heart-rate records
    training_load = Column(Float, nullable=True)

    records = relationship(
        "WorkoutRecordDB",
        back_populates="workout",
        cascade="all, delete-orphan"
    )


class WorkoutRecordDB(Base):
    __tablename__ = "workout_records"

    id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    workout_id = Column(
        UUID(as_uuid=True),
        ForeignKey(
            "workouts.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    timestamp = Column(DateTime, nullable=True)

    heart_rate = Column(Integer, nullable=True)

    altitude = Column(Float, nullable=True)
    speed = Column(Float, nullable=True)

    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    workout = relationship(
        "WorkoutDB",
        back_populates="records"
    )



class AthleteProfileDB(Base):
    __tablename__ = "athlete_profiles"

    user_id = Column(
        UUID(as_uuid=True),
        primary_key=True
    )

    max_heart_rate = Column(
        Integer,
        nullable=True
    )

    resting_heart_rate = Column(
        Integer,
        nullable=True
    )

    distance_unit = Column(
        String(2),
        nullable=False,
        default="mi"
    )

    email_alerts_enabled = Column(
        Boolean,
        nullable=False,
        default=False
    )


class ProcessingJobDB(Base):
    __tablename__ = "processing_jobs"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    user_id = Column(
        UUID(as_uuid=True),
        nullable=False,
        index=True
    )

    filename = Column(
        String,
        nullable=False
    )

    status = Column(
        String,
        nullable=False,
        default="pending"
    )

    error_message = Column(
        String,
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )

    completed_at = Column(
        DateTime(timezone=True),
        nullable=True
    )
    
    workout_id = Column(
        UUID(as_uuid=True),
        ForeignKey("workouts.id", ondelete="SET NULL"),
        nullable=True
    )

    attempt_count = Column(
        Integer,
        nullable=False,
        default=0
    )



class InjuryDB(Base):
    __tablename__ = "injuries"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )

    user_id = Column(
        UUID(as_uuid=True),
        nullable=False,
        index=True,
    )

    injury_date = Column(
        Date,
        nullable=False,
        index=True,
    )

    injury_type = Column(
        String(120),
        nullable=False,
    )

    body_location = Column(
        String(120),
        nullable=False,
    )

    activity = Column(
        String(100),
        nullable=True,
    )

    description = Column(
        Text,
        nullable=False,
    )

    severity = Column(
        String(30),
        nullable=True,
    )

    estimated_recovery_days = Column(
        Integer,
        nullable=True,
    )

    status = Column(
        String(30),
        nullable=False,
        default="recovering",
    )

    actual_return_date = Column(
        Date,
        nullable=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    updates = relationship(
        "InjuryUpdateDB",
        back_populates="injury",
        cascade="all, delete-orphan",
    )


class InjuryUpdateDB(Base):
    __tablename__ = "injury_updates"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )

    injury_id = Column(
        UUID(as_uuid=True),
        ForeignKey("injuries.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    update_date = Column(
        Date,
        nullable=False,
    )

    pain_level = Column(
        Integer,
        nullable=True,
    )

    notes = Column(
        Text,
        nullable=True,
    )

    activity_tolerance = Column(
        String(100),
        nullable=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    injury = relationship(
        "InjuryDB",
        back_populates="updates",
    )


