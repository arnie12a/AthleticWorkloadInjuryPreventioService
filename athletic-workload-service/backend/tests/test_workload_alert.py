
from datetime import date, datetime, timedelta, time
from types import SimpleNamespace

import pytest

from services.workload_alert import (
    calculate_workload_alert,
)


TODAY = date(2026, 12, 3)


# -----------------------------------------
# TEST HELPERS
# -----------------------------------------

def make_workout(days_ago, training_load):
    workout_date = TODAY - timedelta(
        days=days_ago
    )

    return SimpleNamespace(
        start_time=datetime.combine(
            workout_date,
            time(12, 0),
        ),
        training_load=training_load,
    )


def make_baseline():
    """
    Four historical workouts totaling 400 AU.

    Weekly baseline = 400 / 4 = 100 AU.
    """

    return [
        make_workout(10, 100),
        make_workout(17, 100),
        make_workout(24, 100),
        make_workout(31, 100),
    ]


# -----------------------------------------
# WORKLOAD CLASSIFICATION TESTS
# -----------------------------------------

@pytest.mark.parametrize(
    "acute_load, expected_status",
    [
        (0, "normal"),
        (50, "normal"),
        (100, "normal"),
        (119, "normal"),
        (120, "elevated"),
        (135, "elevated"),
        (149, "elevated"),
        (150, "high"),
        (200, "high"),
    ],
)
def test_workload_status_thresholds(
    acute_load,
    expected_status,
):
    workouts = make_baseline()

    workouts.append(
        make_workout(1, acute_load)
    )

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    assert result["status"] == expected_status

    assert result["acute_load"] == pytest.approx(
        acute_load
    )

    assert result["baseline_weekly_load"] == pytest.approx(
        100
    )

    assert result["workload_ratio"] == pytest.approx(
        acute_load / 100
    )


def test_known_workload_ratio():
    workouts = [
        make_workout(1, 300),
        make_workout(3, 280),

        make_workout(10, 420),
        make_workout(17, 420),
        make_workout(24, 420),
        make_workout(31, 420),
    ]

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    # Acute load = 580 AU
    # Weekly baseline = 1680 / 4 = 420 AU
    # Ratio = 580 / 420 = 1.38

    assert result["acute_load"] == pytest.approx(580)

    assert result["baseline_weekly_load"] == pytest.approx(
        420
    )

    assert result["workload_ratio"] == pytest.approx(1.38)
    assert result["status"] == "elevated"


# -----------------------------------------
# DATA QUALITY TESTS
# -----------------------------------------

def test_insufficient_history():
    workouts = make_baseline()

    workouts.append(
        make_workout(1, 200)
    )

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=False,
    )

    assert result["status"] == "insufficient_data"

    assert (
        result["data_quality"]["has_enough_history"]
        is False
    )


def test_missing_recent_training_load():
    workouts = make_baseline()

    workouts.extend([
        make_workout(1, 200),
        make_workout(2, None),
    ])

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    assert result["status"] == "insufficient_data"

    assert (
        result["data_quality"]["missing_load_workouts"]
        == 1
    )


def test_missing_baseline_training_load():
    workouts = make_baseline()

    workouts.extend([
        make_workout(1, 200),
        make_workout(15, None),
    ])

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    assert result["status"] == "insufficient_data"

    assert (
        result["data_quality"]["missing_load_workouts"]
        == 1
    )


def test_zero_baseline():
    workouts = [
        make_workout(1, 100),
        make_workout(10, 0),
    ]

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    assert result["baseline_weekly_load"] == 0
    assert result["workload_ratio"] is None
    assert result["status"] == "insufficient_data"


def test_empty_workouts():
    result = calculate_workload_alert(
        workouts=[],
        today=TODAY,
        has_enough_history=False,
    )

    assert result["acute_load"] == 0
    assert result["baseline_weekly_load"] == 0
    assert result["workload_ratio"] is None
    assert result["status"] == "insufficient_data"


def test_no_recent_workouts():
    result = calculate_workload_alert(
        workouts=make_baseline(),
        today=TODAY,
        has_enough_history=True,
    )

    assert result["acute_load"] == 0
    assert result["workload_ratio"] == 0
    assert result["status"] == "normal"


def test_missing_timestamp_is_skipped():
    workouts = make_baseline()

    workouts.append(
        SimpleNamespace(
            start_time=None,
            training_load=999,
        )
    )

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    assert result["acute_load"] == 0

    assert result["baseline_weekly_load"] == pytest.approx(
        100
    )


# -----------------------------------------
# DATE WINDOW TESTS
# -----------------------------------------

def test_workload_date_boundaries():
    workouts = [
        # Acute window
        make_workout(0, 100),
        make_workout(6, 100),

        # Baseline window
        make_workout(7, 200),
        make_workout(34, 200),

        # Outside the 35-day window
        make_workout(35, 999),

        # Future workout
        make_workout(-1, 999),
    ]

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    assert result["acute_load"] == pytest.approx(200)

    assert result["baseline_weekly_load"] == pytest.approx(
        100
    )

    assert result["workload_ratio"] == pytest.approx(2)

    assert result["data_quality"]["acute_workout_count"] == 2

    assert result["data_quality"]["baseline_workout_count"] == 2


def test_missing_load_outside_window_is_ignored():
    workouts = make_baseline()

    workouts.extend([
        make_workout(1, 100),
        make_workout(40, None),
        make_workout(-1, None),
    ])

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    assert result["status"] == "normal"

    assert (
        result["data_quality"]["missing_load_workouts"]
        == 0
    )


def test_workout_counts():
    workouts = make_baseline()

    workouts.extend([
        make_workout(1, 100),
        make_workout(2, 50),
    ])

    result = calculate_workload_alert(
        workouts=workouts,
        today=TODAY,
        has_enough_history=True,
    )

    quality = result["data_quality"]

    assert quality["acute_workout_count"] == 2
    assert quality["baseline_workout_count"] == 4
    assert quality["missing_load_workouts"] == 0


def test_response_metadata():
    result = calculate_workload_alert(
        workouts=make_baseline(),
        today=TODAY,
        has_enough_history=True,
    )

    assert result["as_of_date"] == TODAY.isoformat()
    assert isinstance(result["message"], str)
    assert len(result["message"]) > 0
