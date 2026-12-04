
import hashlib

from types import SimpleNamespace
from unittest.mock import Mock
from uuid import uuid4

import pytest

import worker

from models import (
    ProcessingJobDB,
    WorkoutDB,
    AthleteProfileDB,
)


@pytest.fixture
def processing_environment(monkeypatch, tmp_path):
    user_id = uuid4()
    job_id = uuid4()

    job = SimpleNamespace(
        id=job_id,
        user_id=user_id,
        filename="test_run.fit",
        status="pending",
        attempt_count=0,
        error_message=None,
        completed_at=None,
        workout_id=None,
    )

    profile = SimpleNamespace(
        user_id=user_id,
        max_heart_rate=200,
        resting_heart_rate=60,
    )

    file_path = tmp_path / "test_run.fit"
    file_bytes = b"simulated FIT data"
    file_path.write_bytes(file_bytes)

    parsed = {
        "summary": {
            "sport": "running",
            "start_time": "2026-12-01T12:00:00",
            "duration_seconds": 60,
            "distance_meters": 200,
            "avg_heart_rate": 150,
            "max_heart_rate": 150,
            "total_ascent": 10,
            "total_descent": 5,
            "calories": 20,
        },
        "records": [
            {
                "timestamp": "2026-12-01T12:00:00",
                "heart_rate": 150,
            },
            {
                "timestamp": "2026-12-01T12:00:30",
                "heart_rate": 150,
            },
            {
                "timestamp": "2026-12-01T12:01:00",
                "heart_rate": 150,
            },
        ],
    }

    db = Mock()

    env = SimpleNamespace(
        db=db,
        job=job,
        profile=profile,
        job_id=job_id,
        user_id=user_id,
        file_path=file_path,
        file_bytes=file_bytes,
        existing_workout=None,
        saved_workouts=[],
        saved_records=[],
    )

    def mock_get(model, identifier):
        if model is ProcessingJobDB:
            return env.job

        if model is AthleteProfileDB:
            return env.profile

        return None

    db.get.side_effect = mock_get

    db.query.return_value.filter.return_value.first.side_effect = (
        lambda: env.existing_workout
    )

    def mock_add(obj):
        if isinstance(obj, WorkoutDB):
            if obj.id is None:
                obj.id = uuid4()

            env.saved_workouts.append(obj)

    db.add.side_effect = mock_add

    db.add_all.side_effect = (
        lambda records: env.saved_records.extend(records)
    )

    monkeypatch.setattr(
        worker,
        "SessionLocal",
        Mock(return_value=db),
    )

    monkeypatch.setattr(
        worker,
        "get_job_file",
        Mock(return_value=file_path),
    )

    env.parser = Mock(return_value=parsed)

    monkeypatch.setattr(
        worker,
        "parse_fit_file",
        env.parser,
    )

    env.cache = Mock()

    monkeypatch.setattr(
        worker,
        "invalidate_workload_cache",
        env.cache,
    )

    return env


# =========================================
# TEST 1: SUCCESSFUL WORKOUT PROCESSING
# =========================================

def test_successful_workout_processing(
    processing_environment,
):
    env = processing_environment

    result = worker.process_job(env.job_id)

    assert result is True
    assert env.job.status == "completed"
    assert env.job.attempt_count == 1
    assert env.job.error_message is None
    assert env.job.completed_at is not None

    assert len(env.saved_workouts) == 1
    assert len(env.saved_records) == 3

    workout = env.saved_workouts[0]

    assert workout.user_id == env.user_id
    assert workout.sport == "running"
    assert workout.distance_meters == 200
    assert workout.duration_seconds == 60

    assert workout.file_hash == hashlib.sha256(
        env.file_bytes
    ).hexdigest()

    # 150 BPM / 200 BPM = 75% maximum HR.
    # Zone 3 for one minute = 3 AU.
    assert workout.training_load == pytest.approx(3)

    assert env.job.workout_id == workout.id

    for record in env.saved_records:
        assert record.workout_id == workout.id

    assert env.db.commit.call_count == 2

    env.cache.assert_called_once_with(env.user_id)

    assert not env.file_path.exists()

    env.db.close.assert_called_once()


# =========================================
# TEST 2: DUPLICATE WORKOUT PREVENTION
# =========================================

def test_duplicate_workout_prevention(
    processing_environment,
):
    env = processing_environment

    existing_id = uuid4()

    env.existing_workout = SimpleNamespace(
        id=existing_id,
        user_id=env.user_id,
    )

    result = worker.process_job(env.job_id)

    assert result is True
    assert env.job.status == "completed"
    assert env.job.workout_id == existing_id

    # No duplicate workout or records created.
    assert len(env.saved_workouts) == 0
    assert len(env.saved_records) == 0

    env.parser.assert_not_called()

    assert not env.file_path.exists()


# =========================================
# TEST 3: RETRIES AND PERMANENT FAILURE
# =========================================

def test_retry_and_permanent_failure(
    processing_environment,
):
    env = processing_environment

    env.parser.side_effect = ValueError(
        "Invalid FIT file"
    )

    # First attempt
    result = worker.process_job(env.job_id)

    assert result is False
    assert env.job.status == "pending"
    assert env.job.attempt_count == 1
    assert env.file_path.exists()

    # Second attempt
    result = worker.process_job(env.job_id)

    assert result is False
    assert env.job.status == "pending"
    assert env.job.attempt_count == 2
    assert env.file_path.exists()

    # Third attempt
    result = worker.process_job(env.job_id)

    assert result is True
    assert env.job.status == "failed"
    assert env.job.attempt_count == worker.MAX_RETRIES
    assert env.job.completed_at is not None
    assert env.job.error_message == "Invalid FIT file"

    assert len(env.saved_workouts) == 0
    assert len(env.saved_records) == 0

    assert env.parser.call_count == 3
    assert env.db.rollback.call_count == 3

    env.cache.assert_not_called()


# =========================================
# TEST 4: CACHE FAILURE RESILIENCE
# =========================================

def test_cache_failure_preserves_completed_workout(
    processing_environment,
):
    env = processing_environment

    env.cache.side_effect = RuntimeError(
        "Redis unavailable"
    )

    result = worker.process_job(env.job_id)

    assert result is True
    assert env.job.status == "completed"
    assert env.job.error_message is None

    assert len(env.saved_workouts) == 1
    assert len(env.saved_records) == 3

    assert env.saved_workouts[0].training_load == (
        pytest.approx(3)
    )

    assert not env.file_path.exists()

    env.db.rollback.assert_not_called()
    env.db.close.assert_called_once()
