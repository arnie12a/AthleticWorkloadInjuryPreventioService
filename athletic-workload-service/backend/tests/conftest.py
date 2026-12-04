
from datetime import date, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch
from uuid import uuid4

import pytest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db

from models import (
    WorkoutDB,
    WorkoutRecordDB,
    AthleteProfileDB,
    InjuryDB,
)


@pytest.fixture
def api_environment(monkeypatch):
    # Import main without executing its automatic
    # table creation against the normal database.
    with patch.object(Base.metadata, "create_all"):
        import main

    # Create an isolated in-memory test database.
    test_engine = create_engine(
        "sqlite://",
        connect_args={
            "check_same_thread": False,
        },
        poolclass=StaticPool,
    )

    TestingSessionLocal = sessionmaker(
        bind=test_engine,
        autocommit=False,
        autoflush=False,
    )

    Base.metadata.create_all(bind=test_engine)

    athlete_a = uuid4()
    athlete_b = uuid4()

    workout_a_id = uuid4()
    workout_b_id = uuid4()

    injury_id = uuid4()

    injury_date = date(2026, 12, 1)

    # -----------------------------------------
    # CREATE TEST DATA
    # -----------------------------------------

    with TestingSessionLocal() as db:
        db.add_all([
            AthleteProfileDB(
                user_id=athlete_a,
                max_heart_rate=200,
                resting_heart_rate=60,
                distance_unit="mi",
            ),
            AthleteProfileDB(
                user_id=athlete_b,
                max_heart_rate=190,
                resting_heart_rate=55,
                distance_unit="km",
            ),
        ])

        workout_start = datetime(
            2026, 11, 29, 12, 0
        )

        workout_a = WorkoutDB(
            id=workout_a_id,
            user_id=athlete_a,
            filename="athlete_a_run.fit",
            file_hash=uuid4().hex,
            sport="running",
            start_time=workout_start,
            duration_seconds=60,
            distance_meters=200,
            avg_heart_rate=150,
            max_heart_rate=150,
            training_load=3,
        )

        workout_b = WorkoutDB(
            id=workout_b_id,
            user_id=athlete_b,
            filename="athlete_b_run.fit",
            file_hash=uuid4().hex,
            sport="running",
            start_time=workout_start,
            duration_seconds=60,
            distance_meters=300,
            avg_heart_rate=160,
            max_heart_rate=160,
            training_load=4,
        )

        db.add_all([
            workout_a,
            workout_b,
        ])

        db.flush()

        # One minute at 150 BPM.
        for seconds in [0, 30, 60]:
            db.add(
                WorkoutRecordDB(
                    workout_id=workout_a_id,
                    timestamp=(
                        workout_start
                        + timedelta(seconds=seconds)
                    ),
                    heart_rate=150,
                )
            )

        db.add(
            InjuryDB(
                id=injury_id,
                user_id=athlete_a,
                injury_date=injury_date,
                injury_type="Muscle strain",
                body_location="Hamstring",
                activity="Running",
                description="Synthetic test injury",
                severity="moderate",
                estimated_recovery_days=28,
                status="recovering",
            )
        )

        db.commit()

    # -----------------------------------------
    # OVERRIDE DATABASE DEPENDENCY
    # -----------------------------------------

    def override_get_db():
        db = TestingSessionLocal()

        try:
            yield db
        finally:
            db.close()

    original_overrides = dict(
        main.app.dependency_overrides
    )

    main.app.dependency_overrides[
        get_db
    ] = override_get_db

    # -----------------------------------------
    # MOCK SUPABASE AUTHENTICATION
    # -----------------------------------------

    import auth

    users = {
        "test-token-a": {
            "id": str(athlete_a),
            "email": "athlete-a@example.com",
        },
        "test-token-b": {
            "id": str(athlete_b),
            "email": "athlete-b@example.com",
        },
    }

    async def mock_supabase_get(
        url,
        headers=None,
        **kwargs,
    ):
        token = (
            (headers or {})
            .get("Authorization", "")
            .removeprefix("Bearer ")
        )

        user = users.get(token)

        response = Mock()

        if user is None:
            response.status_code = 401
            response.json.return_value = {}
        else:
            response.status_code = 200
            response.json.return_value = user

        return response

    mock_http_client = Mock()

    mock_http_client.get = AsyncMock(
        side_effect=mock_supabase_get
    )

    mock_context_manager = Mock()

    mock_context_manager.__aenter__ = AsyncMock(
        return_value=mock_http_client
    )

    mock_context_manager.__aexit__ = AsyncMock(
        return_value=False
    )

    monkeypatch.setattr(
        auth.httpx,
        "AsyncClient",
        Mock(return_value=mock_context_manager),
    )

    # -----------------------------------------
    # MOCK REDIS CACHE INVALIDATION
    # -----------------------------------------

    cache_mock = Mock()

    monkeypatch.setattr(
        main,
        "invalidate_workload_cache",
        cache_mock,
    )

    # -----------------------------------------
    # PROVIDE TEST ENVIRONMENT
    # -----------------------------------------

    try:
        with TestClient(main.app) as client:
            yield SimpleNamespace(
                client=client,
                session_factory=TestingSessionLocal,
                athlete_a=athlete_a,
                athlete_b=athlete_b,
                workout_a_id=workout_a_id,
                workout_b_id=workout_b_id,
                injury_id=injury_id,
                injury_date=injury_date,
                cache_mock=cache_mock,
                headers_a={
                    "Authorization": "Bearer test-token-a"
                },
                headers_b={
                    "Authorization": "Bearer test-token-b"
                },
            )

    finally:
        main.app.dependency_overrides.clear()

        main.app.dependency_overrides.update(
            original_overrides
        )

        test_engine.dispose()
