
from datetime import datetime, time, timedelta
from uuid import uuid4

import pytest

from models import (
    WorkoutDB,
    AthleteProfileDB,
    InjuryDB,
)


# =========================================
# TEST 1: AUTHENTICATION
# =========================================

def test_unauthenticated_requests_rejected(
    api_environment,
):
    env = api_environment

    # Missing authentication token
    response = env.client.get("/workouts")

    assert response.status_code in (401, 403)

    # Invalid authentication token
    response = env.client.get(
        "/workouts",
        headers={
            "Authorization": "Bearer invalid-token"
        },
    )

    assert response.status_code == 401


# =========================================
# TEST 2: AUTHENTICATED WORKOUT RETRIEVAL
# =========================================

def test_user_retrieves_only_own_workouts(
    api_environment,
):
    env = api_environment

    response = env.client.get(
        "/workouts",
        headers=env.headers_a,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1

    assert len(data["workouts"]) == 1

    assert data["workouts"][0]["id"] == (
        str(env.workout_a_id)
    )

    assert data["workouts"][0]["filename"] == (
        "athlete_a_run.fit"
    )

    # Verify the second athlete independently.
    response = env.client.get(
        "/workouts",
        headers=env.headers_b,
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] == 1

    assert data["workouts"][0]["id"] == (
        str(env.workout_b_id)
    )


# =========================================
# TEST 3: WORKOUT USER ISOLATION
# =========================================

def test_users_cannot_access_other_workouts(
    api_environment,
):
    env = api_environment

    # Athlete A can retrieve their own workout.
    response = env.client.get(
        f"/workouts/{env.workout_a_id}",
        headers=env.headers_a,
    )

    assert response.status_code == 200

    # Athlete B cannot retrieve Athlete A's workout.
    response = env.client.get(
        f"/workouts/{env.workout_a_id}",
        headers=env.headers_b,
    )

    assert response.status_code == 404

    # Athlete B cannot retrieve its sensor records.
    response = env.client.get(
        f"/workouts/{env.workout_a_id}/records",
        headers=env.headers_b,
    )

    assert response.status_code == 404

    # Athlete B cannot recalculate Athlete A's load.
    response = env.client.post(
        f"/analytics/calculate/{env.workout_a_id}",
        headers=env.headers_b,
    )

    assert response.status_code == 404


# =========================================
# TEST 4: INJURY USER ISOLATION
# =========================================

def test_users_cannot_access_other_injuries(
    api_environment,
):
    env = api_environment

    injury_url = f"/injuries/{env.injury_id}"

    # Athlete A can access their own injury.
    response = env.client.get(
        injury_url,
        headers=env.headers_a,
    )

    assert response.status_code == 200

    # Athlete B cannot view the injury.
    response = env.client.get(
        injury_url,
        headers=env.headers_b,
    )

    assert response.status_code == 404

    # Athlete B cannot modify the injury.
    response = env.client.patch(
        injury_url,
        headers=env.headers_b,
        json={
            "status": "modified_training"
        },
    )

    assert response.status_code == 404

    # Athlete B cannot access workload analytics.
    response = env.client.get(
        f"{injury_url}/workload",
        headers=env.headers_b,
    )

    assert response.status_code == 404

    # Athlete B cannot access recovery updates.
    response = env.client.get(
        f"{injury_url}/updates",
        headers=env.headers_b,
    )

    assert response.status_code == 404

    # Athlete B cannot add recovery updates.
    response = env.client.post(
        f"{injury_url}/updates",
        headers=env.headers_b,
        json={
            "update_date": env.injury_date.isoformat(),
            "pain_level": 2,
            "notes": "Synthetic test update",
            "activity_tolerance": "Walking",
        },
    )

    assert response.status_code == 404

    # Confirm the original injury remains unchanged.
    with env.session_factory() as db:
        injury = db.get(
            InjuryDB,
            env.injury_id,
        )

        assert injury.status == "recovering"


# =========================================
# TEST 5: HEART RATE RECALCULATION
# =========================================

def test_maximum_hr_recalculates_workloads(
    api_environment,
):
    env = api_environment

    # Original load:
    # 150 / 200 = 75% = Zone 3
    # One minute = 3 AU

    response = env.client.patch(
        "/users/me/profile",
        headers=env.headers_a,
        json={
            "max_heart_rate": 180,
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["max_heart_rate"] == 180

    assert data["workloads_recalculated"] is True

    assert data["recalculation"][
        "updated_workouts"
    ] == 1

    # New load:
    # 150 / 180 = 83.3% = Zone 4
    # One minute = 4 AU

    with env.session_factory() as db:
        workout_a = db.get(
            WorkoutDB,
            env.workout_a_id,
        )

        workout_b = db.get(
            WorkoutDB,
            env.workout_b_id,
        )

        profile = db.get(
            AthleteProfileDB,
            env.athlete_a,
        )

        assert profile.max_heart_rate == 180

        assert workout_a.training_load == (
            pytest.approx(4)
        )

        # The other athlete's workload is unchanged.
        assert workout_b.training_load == (
            pytest.approx(4)
        )

    env.cache_mock.assert_called()


# =========================================
# TEST 6: DISTANCE PREFERENCE
# =========================================

def test_distance_preference_preserves_workout_data(
    api_environment,
):
    env = api_environment

    response = env.client.patch(
        "/users/me/profile",
        headers=env.headers_a,
        json={
            "distance_unit": "km",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["distance_unit"] == "km"

    assert data["workloads_recalculated"] is False

    # Verify that the preference persists.
    response = env.client.get(
        "/users/me/profile",
        headers=env.headers_a,
    )

    assert response.status_code == 200

    assert response.json()["distance_unit"] == "km"

    # Stored measurements must remain unchanged.
    with env.session_factory() as db:
        workout = db.get(
            WorkoutDB,
            env.workout_a_id,
        )

        assert workout.distance_meters == 200

        assert workout.duration_seconds == 60

        assert workout.training_load == (
            pytest.approx(3)
        )


# =========================================
# INJURY WORKLOAD TEST HELPER
# =========================================

def add_workout(
    env,
    days_before_injury,
    training_load,
    user_id=None,
):
    workout_date = (
        env.injury_date
        - timedelta(days=days_before_injury)
    )

    with env.session_factory() as db:
        workout = WorkoutDB(
            id=uuid4(),
            user_id=user_id or env.athlete_a,
            filename="synthetic_workout.fit",
            file_hash=uuid4().hex,
            sport="running",
            start_time=datetime.combine(
                workout_date,
                time(12, 0),
            ),
            duration_seconds=1800,
            distance_meters=5000,
            training_load=training_load,
        )

        db.add(workout)
        db.commit()


# =========================================
# TEST 7: PRE-INJURY WORKLOAD CALCULATION
# =========================================

def test_pre_injury_workload_windows(
    api_environment,
):
    env = api_environment

    # Existing workout:
    # 2 days before injury = 3 AU

    add_workout(env, 3, 100)
    add_workout(env, 10, 200)
    add_workout(env, 20, 300)

    response = env.client.get(
        f"/injuries/{env.injury_id}/workload",
        headers=env.headers_a,
    )

    assert response.status_code == 200

    data = response.json()

    summary = data["summary"]

    # 7 days: 3 + 100
    assert summary["load_7d"] == (
        pytest.approx(103)
    )

    # 14 days: 3 + 100 + 200
    assert summary["load_14d"] == (
        pytest.approx(303)
    )

    # 28 days: 3 + 100 + 200 + 300
    assert summary["load_28d"] == (
        pytest.approx(603)
    )

    assert summary["workout_count_28d"] == 4

    assert len(data["daily_workload"]) == 28


# =========================================
# TEST 8: INJURY DATE BOUNDARIES
# =========================================

def test_pre_injury_workload_excludes_invalid_dates(
    api_environment,
):
    env = api_environment

    # Included: exactly 28 days before injury.
    add_workout(env, 28, 100)

    # Included: one day before injury.
    add_workout(env, 1, 200)

    # Excluded: injury day.
    add_workout(env, 0, 999)

    # Excluded: after injury.
    add_workout(env, -1, 999)

    # Excluded: outside the 28-day window.
    add_workout(env, 29, 999)

    # Excluded: another athlete's workout.
    add_workout(
        env,
        5,
        999,
        user_id=env.athlete_b,
    )

    response = env.client.get(
        f"/injuries/{env.injury_id}/workload",
        headers=env.headers_a,
    )

    assert response.status_code == 200

    data = response.json()

    summary = data["summary"]

    # Existing 3 AU workout + 100 + 200
    assert summary["load_28d"] == (
        pytest.approx(303)
    )

    assert summary["load_7d"] == (
        pytest.approx(203)
    )

    assert summary["workout_count_28d"] == 3

    dates = [
        day["date"]
        for day in data["daily_workload"]
    ]

    assert len(dates) == 28

    assert dates[0] == (
        env.injury_date
        - timedelta(days=28)
    ).isoformat()

    assert dates[-1] == (
        env.injury_date
        - timedelta(days=1)
    ).isoformat()

    assert env.injury_date.isoformat() not in dates
