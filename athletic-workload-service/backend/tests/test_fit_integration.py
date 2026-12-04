from pathlib import Path

import pytest

from fit_parser import parse_fit_file


FIXTURE_PATH = (
    Path(__file__).parent
    / "fixtures"
    / "sample_activity.fit"
)


@pytest.mark.skipif(
    not FIXTURE_PATH.exists(),
    reason="No Garmin FIT fixture available",
)
def test_real_garmin_fit_file():
    file_bytes = FIXTURE_PATH.read_bytes()

    result = parse_fit_file(file_bytes)

    assert len(result["sessions"]) > 0

    assert result["total_records"] == len(
        result["records"]
    )

    assert result["total_laps"] == len(
        result["laps"]
    )

    assert result["summary"]["sport"] is not None

    assert result["summary"]["duration_seconds"] is not None

    assert result["summary"]["duration_seconds"] > 0

    assert result["total_records"] > 0

    print("\nWorkout Summary:")
    print(result["summary"])

    print("\nTotal Records:", result["total_records"])
    print("Total Laps:", result["total_laps"])