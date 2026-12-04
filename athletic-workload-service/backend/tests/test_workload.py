
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest

from workload import (
    calculate_hr_load,
    calculate_workload_trends,
)


START_TIME = datetime(2026, 12, 1, 12, 0, 0)


# -----------------------------------------
# TEST HELPERS
# -----------------------------------------

def make_record(seconds, heart_rate):
    return SimpleNamespace(
        timestamp=START_TIME + timedelta(seconds=seconds),
        heart_rate=heart_rate,
    )


def make_records(
    heart_rate,
    duration_minutes,
    interval_seconds=10,
):
    """
    Generate simulated heart-rate records at
    regular intervals.
    """

    duration_seconds = duration_minutes * 60

    return [
        make_record(seconds, heart_rate)
        for seconds in range(
            0,
            duration_seconds + 1,
            interval_seconds,
        )
    ]


def make_workout(start_time, training_load):
    return SimpleNamespace(
        start_time=start_time,
        training_load=training_load,
    )


# -----------------------------------------
# HEART RATE LOAD TESTS
# -----------------------------------------

@pytest.mark.parametrize(
    "heart_rate, expected_zone",
    [
        (99, 0),
        (100, 1),
        (119, 1),
        (120, 2),
        (139, 2),
        (140, 3),
        (159, 3),
        (160, 4),
        (179, 4),
        (180, 5),
        (200, 5),
    ],
)
def test_heart_rate_zone_boundaries(
    heart_rate,
    expected_zone,
):
    records = make_records(
        heart_rate=heart_rate,
        duration_minutes=10,
    )

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    assert result["training_load"] == pytest.approx(
        expected_zone * 10
    )

    assert result["covered_minutes"] == pytest.approx(10)

    assert result["zone_minutes"][
        f"zone_{expected_zone}"
    ] == pytest.approx(10)


def test_known_training_load():
    records = make_records(
        heart_rate=150,
        duration_minutes=30,
    )

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    # 150 / 200 = 75% maximum HR
    # Zone 3 * 30 minutes = 90 AU

    assert result["training_load"] == pytest.approx(90)
    assert result["covered_minutes"] == pytest.approx(30)
    assert result["zone_minutes"]["zone_3"] == pytest.approx(30)


def test_higher_intensity_increases_load():
    low_intensity = make_records(
        heart_rate=110,
        duration_minutes=30,
    )

    high_intensity = make_records(
        heart_rate=170,
        duration_minutes=30,
    )

    low_result = calculate_hr_load(
        low_intensity,
        max_hr=200,
    )

    high_result = calculate_hr_load(
        high_intensity,
        max_hr=200,
    )

    assert low_result["training_load"] == pytest.approx(30)
    assert high_result["training_load"] == pytest.approx(120)

    assert (
        high_result["training_load"]
        > low_result["training_load"]
    )


def test_longer_duration_increases_load():
    short_records = make_records(
        heart_rate=150,
        duration_minutes=15,
    )

    long_records = make_records(
        heart_rate=150,
        duration_minutes=30,
    )

    short_result = calculate_hr_load(
        short_records,
        max_hr=200,
    )

    long_result = calculate_hr_load(
        long_records,
        max_hr=200,
    )

    assert long_result["training_load"] == pytest.approx(
        short_result["training_load"] * 2
    )


def test_multiple_heart_rate_zones():
    records = [
        make_record(0, 110),
        make_record(30, 130),
        make_record(60, 150),
        make_record(90, 170),
        make_record(120, 190),
        make_record(150, 190),
    ]

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    # 30 seconds in each of zones 1-5
    # Load = 0.5 * (1 + 2 + 3 + 4 + 5)

    assert result["training_load"] == pytest.approx(7.5)
    assert result["covered_minutes"] == pytest.approx(2.5)

    for zone in range(1, 6):
        assert result["zone_minutes"][
            f"zone_{zone}"
        ] == pytest.approx(0.5)


def test_empty_records():
    result = calculate_hr_load(
        [],
        max_hr=200,
    )

    assert result["training_load"] == 0
    assert result["covered_minutes"] == 0

    assert all(
        minutes == 0
        for minutes in result["zone_minutes"].values()
    )


def test_single_record():
    records = [
        make_record(0, 150),
    ]

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    # One record does not establish a duration.

    assert result["training_load"] == 0
    assert result["covered_minutes"] == 0


def test_missing_heart_rate_records():
    records = [
        make_record(0, None),
        make_record(10, None),
        make_record(20, None),
    ]

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    assert result["training_load"] == 0
    assert result["covered_minutes"] == 0


def test_missing_timestamp():
    records = [
        SimpleNamespace(
            timestamp=None,
            heart_rate=150,
        ),
        make_record(0, 150),
        make_record(30, 150),
    ]

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    assert result["covered_minutes"] == pytest.approx(0.5)
    assert result["training_load"] == pytest.approx(1.5)


@pytest.mark.parametrize("max_hr", [0, -1, -190])
def test_invalid_maximum_heart_rate(max_hr):
    records = make_records(
        heart_rate=150,
        duration_minutes=10,
    )

    with pytest.raises(
        ValueError,
        match="max_hr must be positive",
    ):
        calculate_hr_load(
            records,
            max_hr=max_hr,
        )


def test_duplicate_timestamps():
    records = [
        make_record(0, 150),
        make_record(0, 150),
        make_record(30, 150),
        make_record(60, 150),
    ]

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    assert result["covered_minutes"] == pytest.approx(1)
    assert result["training_load"] == pytest.approx(3)


def test_large_recording_gap_is_skipped():
    records = [
        make_record(0, 150),
        make_record(30, 150),
        make_record(120, 150),
        make_record(150, 150),
    ]

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    # 0 -> 30 seconds: included
    # 30 -> 120 seconds: skipped
    # 120 -> 150 seconds: included

    assert result["covered_minutes"] == pytest.approx(1)
    assert result["training_load"] == pytest.approx(3)


@pytest.mark.parametrize(
    "gap_seconds, expected_coverage",
    [
        (30, 0.5),
        (31, 0),
    ],
)
def test_recording_gap_boundary(
    gap_seconds,
    expected_coverage,
):
    records = [
        make_record(0, 150),
        make_record(gap_seconds, 150),
    ]

    result = calculate_hr_load(
        records,
        max_hr=200,
    )

    assert result["covered_minutes"] == pytest.approx(
        expected_coverage
    )


def test_unsorted_records():
    records = make_records(
        heart_rate=150,
        duration_minutes=10,
    )

    sorted_result = calculate_hr_load(
        records,
        max_hr=200,
    )

    reversed_result = calculate_hr_load(
        list(reversed(records)),
        max_hr=200,
    )

    assert sorted_result == reversed_result


def test_max_heart_rate_changes_training_load():
    records = make_records(
        heart_rate=150,
        duration_minutes=30,
    )

    result_200 = calculate_hr_load(
        records,
        max_hr=200,
    )

    result_180 = calculate_hr_load(
        records,
        max_hr=180,
    )

    # 150 / 200 = 75% -> Zone 3
    # 150 / 180 = 83.3% -> Zone 4

    assert result_200["training_load"] == pytest.approx(90)
    assert result_180["training_load"] == pytest.approx(120)


# -----------------------------------------
# WORKLOAD TREND TESTS
# -----------------------------------------

def test_workload_trends_known_values():
    as_of = START_TIME

    workouts = [
        # Recent seven days
        make_workout(
            as_of - timedelta(days=1),
            100,
        ),
        make_workout(
            as_of - timedelta(days=3),
            200,
        ),

        # Previous 28-day baseline
        make_workout(
            as_of - timedelta(days=10),
            200,
        ),
        make_workout(
            as_of - timedelta(days=17),
            200,
        ),
        make_workout(
            as_of - timedelta(days=24),
            200,
        ),
        make_workout(
            as_of - timedelta(days=31),
            200,
        ),
    ]

    result = calculate_workload_trends(
        workouts,
        as_of=as_of,
    )

    assert result["acute_7_day_load"] == pytest.approx(300)

    assert result["chronic_weekly_average"] == pytest.approx(
        200
    )

    assert result["acwr"] == pytest.approx(1.5)


def test_workload_trends_empty_workouts():
    result = calculate_workload_trends(
        [],
        as_of=START_TIME,
    )

    assert result["acute_7_day_load"] == 0
    assert result["chronic_weekly_average"] == 0
    assert result["acwr"] is None


def test_workload_trends_zero_baseline():
    workouts = [
        make_workout(
            START_TIME - timedelta(days=1),
            100,
        ),
    ]

    result = calculate_workload_trends(
        workouts,
        as_of=START_TIME,
    )

    assert result["acute_7_day_load"] == 100
    assert result["chronic_weekly_average"] == 0
    assert result["acwr"] is None


def test_workload_trends_missing_data():
    workouts = [
        make_workout(None, 500),

        make_workout(
            START_TIME - timedelta(days=1),
            None,
        ),
    ]

    result = calculate_workload_trends(
        workouts,
        as_of=START_TIME,
    )

    assert result["acute_7_day_load"] == 0
    assert result["chronic_weekly_average"] == 0
    assert result["acwr"] is None


def test_workload_trends_date_boundaries():
    workouts = [
        # Included in acute window
        make_workout(START_TIME, 100),

        make_workout(
            START_TIME - timedelta(days=7),
            100,
        ),

        # Included in chronic window
        make_workout(
            START_TIME - timedelta(days=7, seconds=1),
            200,
        ),

        make_workout(
            START_TIME - timedelta(days=35),
            200,
        ),

        # Outside the calculation window
        make_workout(
            START_TIME - timedelta(days=35, seconds=1),
            999,
        ),

        make_workout(
            START_TIME + timedelta(seconds=1),
            999,
        ),
    ]

    result = calculate_workload_trends(
        workouts,
        as_of=START_TIME,
    )

    assert result["acute_7_day_load"] == pytest.approx(200)

    assert result["chronic_weekly_average"] == pytest.approx(
        100
    )

    assert result["acwr"] == pytest.approx(2)
