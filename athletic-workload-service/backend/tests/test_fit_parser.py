
from datetime import date, datetime
from io import BytesIO
from types import SimpleNamespace

import pytest

import fit_parser

from fit_parser import (
    serialize_value,
    message_to_dict,
    parse_fit_file,
)


# =========================================
# TEST HELPERS
# =========================================

class FakeMessage:
    """
    Simulates a message returned by fitparse.
    """

    def __init__(self, name, fields):
        self.name = name

        self.fields = [
            SimpleNamespace(
                name=key,
                value=value,
            )
            for key, value in fields.items()
        ]

    def __iter__(self):
        return iter(self.fields)


def mock_fit_file(monkeypatch, messages):
    """
    Replace FitFile with a simulated FIT decoder.
    """

    class FakeFitFile:
        def __init__(self, file):
            assert isinstance(file, BytesIO)

        def get_messages(self):
            return iter(messages)

    monkeypatch.setattr(
        fit_parser,
        "FitFile",
        FakeFitFile,
    )


def make_session(**overrides):
    fields = {
        "sport": "running",
        "start_time": datetime(2026, 12, 1, 12, 0),
        "total_timer_time": 1800,
        "total_distance": 5000,
        "avg_heart_rate": 150,
        "max_heart_rate": 180,
        "avg_speed": 2.78,
        "total_calories": 350,
        "total_ascent": 100,
        "total_descent": 95,
    }

    fields.update(overrides)

    return FakeMessage(
        "session",
        fields,
    )


# =========================================
# SERIALIZATION TESTS
# =========================================

def test_serialize_datetime():
    value = datetime(
        2026, 12, 1, 12, 30, 0
    )

    assert serialize_value(value) == (
        "2026-12-01T12:30:00"
    )


def test_serialize_date():
    value = date(2026, 12, 1)

    assert serialize_value(value) == "2026-12-01"


def test_serialize_bytes():
    value = b"\x01\x02\xff"

    assert serialize_value(value) == "0102ff"


@pytest.mark.parametrize(
    "value",
    [
        150,
        2.78,
        "running",
        None,
        True,
        False,
    ],
)
def test_serialize_standard_values(value):
    assert serialize_value(value) == value


# =========================================
# MESSAGE CONVERSION TESTS
# =========================================

def test_message_to_dict():
    message = FakeMessage(
        "record",
        {
            "heart_rate": 150,
            "speed": 3.2,
            "altitude": 1650.5,
        },
    )

    result = message_to_dict(message)

    assert result == {
        "heart_rate": 150,
        "speed": 3.2,
        "altitude": 1650.5,
    }


def test_message_to_dict_serializes_values():
    message = FakeMessage(
        "record",
        {
            "timestamp": datetime(
                2026, 12, 1, 12, 0
            ),
            "heart_rate": 155,
            "binary_data": b"\x01\x02",
        },
    )

    result = message_to_dict(message)

    assert result == {
        "timestamp": "2026-12-01T12:00:00",
        "heart_rate": 155,
        "binary_data": "0102",
    }


def test_empty_message():
    message = FakeMessage(
        "record",
        {},
    )

    assert message_to_dict(message) == {}


# =========================================
# WORKOUT SUMMARY TESTS
# =========================================

def test_parse_workout_summary(monkeypatch):
    messages = [
        make_session(),
    ]

    mock_fit_file(
        monkeypatch,
        messages,
    )

    result = parse_fit_file(b"fake-fit-data")

    summary = result["summary"]

    assert summary["sport"] == "running"

    assert summary["start_time"] == (
        "2026-12-01T12:00:00"
    )

    assert summary["duration_seconds"] == 1800
    assert summary["duration_minutes"] == 30

    assert summary["distance_meters"] == 5000
    assert summary["distance_km"] == 5

    assert summary["avg_heart_rate"] == 150
    assert summary["max_heart_rate"] == 180

    assert summary["avg_speed"] == pytest.approx(2.78)

    assert summary["calories"] == 350

    assert summary["total_ascent"] == 100
    assert summary["total_descent"] == 95


def test_duration_conversion(monkeypatch):
    messages = [
        make_session(
            total_timer_time=100,
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert result["summary"][
        "duration_seconds"
    ] == 100

    assert result["summary"][
        "duration_minutes"
    ] == pytest.approx(1.67)


def test_distance_conversion(monkeypatch):
    messages = [
        make_session(
            total_distance=12345,
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert result["summary"][
        "distance_meters"
    ] == 12345

    assert result["summary"][
        "distance_km"
    ] == pytest.approx(12.35)


def test_missing_duration_and_distance(monkeypatch):
    messages = [
        make_session(
            total_timer_time=None,
            total_distance=None,
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    summary = result["summary"]

    assert summary["duration_seconds"] is None
    assert summary["duration_minutes"] is None

    assert summary["distance_meters"] is None
    assert summary["distance_km"] is None


def test_zero_duration_and_distance(monkeypatch):
    messages = [
        make_session(
            total_timer_time=0,
            total_distance=0,
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    summary = result["summary"]

    assert summary["duration_seconds"] == 0
    assert summary["duration_minutes"] == 0

    assert summary["distance_meters"] == 0
    assert summary["distance_km"] == 0


# =========================================
# SENSOR RECORD TESTS
# =========================================

def test_parse_heart_rate_records(monkeypatch):
    messages = [
        make_session(),

        FakeMessage(
            "record",
            {
                "timestamp": datetime(
                    2026, 12, 1, 12, 0, 0
                ),
                "heart_rate": 140,
            },
        ),

        FakeMessage(
            "record",
            {
                "timestamp": datetime(
                    2026, 12, 1, 12, 0, 10
                ),
                "heart_rate": 150,
            },
        ),

        FakeMessage(
            "record",
            {
                "timestamp": datetime(
                    2026, 12, 1, 12, 0, 20
                ),
                "heart_rate": 160,
            },
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert result["total_records"] == 3

    heart_rates = [
        record["heart_rate"]
        for record in result["records"]
    ]

    assert heart_rates == [
        140,
        150,
        160,
    ]

    assert result["records"][0]["timestamp"] == (
        "2026-12-01T12:00:00"
    )


def test_parse_gps_records(monkeypatch):
    messages = [
        make_session(),

        FakeMessage(
            "record",
            {
                "position_lat": 477218588,
                "position_long": -1252698795,
            },
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    record = result["records"][0]

    assert record["position_lat"] == 477218588
    assert record["position_long"] == -1252698795


def test_parse_speed_and_elevation(monkeypatch):
    messages = [
        make_session(),

        FakeMessage(
            "record",
            {
                "speed": 3.5,
                "enhanced_speed": 3.6,
                "altitude": 1650,
                "enhanced_altitude": 1650.5,
            },
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    record = result["records"][0]

    assert record["speed"] == pytest.approx(3.5)

    assert record["enhanced_speed"] == pytest.approx(
        3.6
    )

    assert record["altitude"] == 1650

    assert record["enhanced_altitude"] == pytest.approx(
        1650.5
    )


def test_missing_heart_rate(monkeypatch):
    messages = [
        make_session(
            avg_heart_rate=None,
            max_heart_rate=None,
        ),

        FakeMessage(
            "record",
            {
                "heart_rate": None,
                "speed": 3.2,
            },
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert result["summary"][
        "avg_heart_rate"
    ] is None

    assert result["summary"][
        "max_heart_rate"
    ] is None

    assert result["records"][0][
        "heart_rate"
    ] is None


def test_indoor_activity_without_gps(monkeypatch):
    messages = [
        make_session(
            sport="training",
            total_distance=None,
        ),

        FakeMessage(
            "record",
            {
                "heart_rate": 160,
                "timestamp": datetime(
                    2026, 12, 1, 12, 0
                ),
            },
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert result["summary"]["sport"] == "training"

    assert result["summary"][
        "distance_meters"
    ] is None

    assert result["total_records"] == 1

    record = result["records"][0]

    assert record["heart_rate"] == 160

    assert record.get("position_lat") is None
    assert record.get("position_long") is None


def test_session_without_records(monkeypatch):
    messages = [
        make_session(),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert result["records"] == []
    assert result["total_records"] == 0


# =========================================
# LAP AND SESSION TESTS
# =========================================

def test_parse_laps(monkeypatch):
    messages = [
        make_session(),

        FakeMessage(
            "lap",
            {
                "total_timer_time": 600,
                "total_distance": 1600,
            },
        ),

        FakeMessage(
            "lap",
            {
                "total_timer_time": 650,
                "total_distance": 1600,
            },
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert result["total_laps"] == 2

    assert result["laps"][0][
        "total_timer_time"
    ] == 600

    assert result["laps"][1][
        "total_timer_time"
    ] == 650


def test_multiple_sessions(monkeypatch):
    messages = [
        make_session(
            sport="running",
            total_distance=5000,
        ),

        make_session(
            sport="cycling",
            total_distance=20000,
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert len(result["sessions"]) == 2

    # Current parser uses the first session
    # to create the workout summary.

    assert result["summary"]["sport"] == "running"

    assert result["summary"][
        "distance_meters"
    ] == 5000


def test_unknown_message_types_are_ignored(monkeypatch):
    messages = [
        make_session(),

        FakeMessage(
            "device_info",
            {
                "manufacturer": "garmin",
            },
        ),

        FakeMessage(
            "event",
            {
                "event": "timer",
            },
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    result = parse_fit_file(b"fake-fit-data")

    assert len(result["sessions"]) == 1

    assert result["total_records"] == 0
    assert result["total_laps"] == 0


# =========================================
# ERROR HANDLING TESTS
# =========================================

def test_no_sessions_raises_error(monkeypatch):
    messages = [
        FakeMessage(
            "record",
            {
                "heart_rate": 150,
            },
        ),
    ]

    mock_fit_file(monkeypatch, messages)

    with pytest.raises(
        ValueError,
        match="No workout sessions found",
    ):
        parse_fit_file(b"fake-fit-data")


def test_empty_message_collection(monkeypatch):
    mock_fit_file(monkeypatch, [])

    with pytest.raises(
        ValueError,
        match="No workout sessions found",
    ):
        parse_fit_file(b"fake-fit-data")


def test_corrupted_fit_decoder_error(monkeypatch):
    class BrokenFitFile:
        def __init__(self, file):
            raise ValueError("Invalid FIT file")

    monkeypatch.setattr(
        fit_parser,
        "FitFile",
        BrokenFitFile,
    )

    with pytest.raises(
        ValueError,
        match="Invalid FIT file",
    ):
        parse_fit_file(b"corrupted-data")


def test_decoder_error_during_iteration(monkeypatch):
    class BrokenFitFile:
        def __init__(self, file):
            pass

        def get_messages(self):
            raise ValueError("Unable to decode FIT messages")

    monkeypatch.setattr(
        fit_parser,
        "FitFile",
        BrokenFitFile,
    )

    with pytest.raises(
        ValueError,
        match="Unable to decode FIT messages",
    ):
        parse_fit_file(b"corrupted-data")


# =========================================
# RESPONSE STRUCTURE TEST
# =========================================

def test_response_structure(monkeypatch):
    mock_fit_file(
        monkeypatch,
        [make_session()],
    )

    result = parse_fit_file(b"fake-fit-data")

    assert set(result.keys()) == {
        "summary",
        "sessions",
        "records",
        "laps",
        "total_records",
        "total_laps",
    }

    assert isinstance(result["summary"], dict)
    assert isinstance(result["sessions"], list)
    assert isinstance(result["records"], list)
    assert isinstance(result["laps"], list)

    assert isinstance(result["total_records"], int)
    assert isinstance(result["total_laps"], int)
