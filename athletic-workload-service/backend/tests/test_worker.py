
from datetime import datetime, timezone, timedelta
from unittest.mock import Mock

import pytest

import worker

from generated.workout_job_pb2 import (
    WorkoutProcessingJob,
)


# =========================================
# TIMESTAMP TESTS
# =========================================

def test_parse_timestamp_none():
    assert worker.parse_timestamp(None) is None


def test_parse_timestamp_string():
    result = worker.parse_timestamp(
        "2026-12-01T12:00:00"
    )

    assert result == datetime(
        2026, 12, 1, 12, 0, 0
    )


def test_parse_timestamp_utc():
    result = worker.parse_timestamp(
        "2026-12-01T12:00:00Z"
    )

    assert result == datetime(
        2026, 12, 1, 12, 0, 0
    )

    assert result.tzinfo is None


def test_parse_timestamp_timezone_conversion():
    result = worker.parse_timestamp(
        "2026-12-01T05:00:00-07:00"
    )

    assert result == datetime(
        2026, 12, 1, 12, 0, 0
    )


def test_parse_datetime_object():
    value = datetime(
        2026, 12, 1, 12, 0, 0
    )

    assert worker.parse_timestamp(value) == value


def test_parse_timezone_aware_datetime():
    value = datetime(
        2026, 12, 1, 5, 0, 0,
        tzinfo=timezone(timedelta(hours=-7)),
    )

    result = worker.parse_timestamp(value)

    assert result == datetime(
        2026, 12, 1, 12, 0, 0
    )


def test_now_utc():
    result = worker.now_utc()

    assert result.tzinfo is not None
    assert result.utcoffset() == timedelta(0)


# =========================================
# GPS CONVERSION TESTS
# =========================================

@pytest.mark.parametrize(
    "semicircles, expected_degrees",
    [
        (0, 0),
        (2**30, 90),
        (-(2**30), -90),
        (2**29, 45),
        (-(2**29), -45),
        (-(2**31), -180),
    ],
)
def test_gps_conversion(
    semicircles,
    expected_degrees,
):
    result = worker.gps_degrees(
        semicircles
    )

    assert result == pytest.approx(
        expected_degrees
    )


def test_missing_gps():
    assert worker.gps_degrees(None) is None


# =========================================
# FILE CLEANUP TESTS
# =========================================

def test_cleanup_existing_file(tmp_path):
    file_path = tmp_path / "activity.fit"

    file_path.write_bytes(b"test data")

    assert file_path.exists()

    worker.cleanup_file(file_path)

    assert not file_path.exists()


def test_cleanup_missing_file(tmp_path):
    file_path = tmp_path / "missing.fit"

    worker.cleanup_file(file_path)

    assert not file_path.exists()


def test_cleanup_file_error():
    file_path = Mock()

    file_path.unlink.side_effect = OSError(
        "Permission denied"
    )

    # Cleanup failure should not raise an error.
    worker.cleanup_file(file_path)

    file_path.unlink.assert_called_once_with(
        missing_ok=True
    )


# =========================================
# PROTOBUF TESTS
# =========================================

def test_decode_valid_protobuf():
    message = WorkoutProcessingJob()

    message.job_id = (
        "12345678-1234-1234-1234-123456789012"
    )

    data = {
        b"payload": message.SerializeToString()
    }

    result = worker.decode_job_message(data)

    assert result == message.job_id


def test_decode_missing_payload():
    result = worker.decode_job_message({})

    assert result is None


def test_decode_invalid_protobuf():
    data = {
        b"payload": b"\xff\xff\xff"
    }

    result = worker.decode_job_message(data)

    assert result is None


def test_decode_missing_job_id():
    message = WorkoutProcessingJob()

    data = {
        b"payload": message.SerializeToString()
    }

    result = worker.decode_job_message(data)

    assert result is None


# =========================================
# REDIS ACKNOWLEDGEMENT TESTS
# =========================================

def make_job_message(job_id):
    message = WorkoutProcessingJob()

    message.job_id = job_id

    return {
        b"payload": message.SerializeToString()
    }


def test_completed_job_is_acknowledged(
    monkeypatch,
):
    job_id = (
        "12345678-1234-1234-1234-123456789012"
    )

    message_id = b"1234-0"

    mock_process = Mock(return_value=True)
    mock_redis = Mock()

    monkeypatch.setattr(
        worker,
        "process_job",
        mock_process,
    )

    monkeypatch.setattr(
        worker,
        "binary_redis_client",
        mock_redis,
    )

    worker.handle_message(
        message_id,
        make_job_message(job_id),
    )

    mock_process.assert_called_once_with(job_id)

    mock_redis.xack.assert_called_once_with(
        worker.STREAM_NAME,
        worker.GROUP_NAME,
        message_id,
    )


def test_pending_job_is_not_acknowledged(
    monkeypatch,
):
    job_id = (
        "12345678-1234-1234-1234-123456789012"
    )

    mock_process = Mock(return_value=False)
    mock_redis = Mock()

    monkeypatch.setattr(
        worker,
        "process_job",
        mock_process,
    )

    monkeypatch.setattr(
        worker,
        "binary_redis_client",
        mock_redis,
    )

    worker.handle_message(
        b"1234-0",
        make_job_message(job_id),
    )

    mock_process.assert_called_once_with(job_id)

    mock_redis.xack.assert_not_called()


def test_processing_exception_is_not_acknowledged(
    monkeypatch,
):
    mock_process = Mock(
        side_effect=RuntimeError(
            "Processing failed"
        )
    )

    mock_redis = Mock()

    monkeypatch.setattr(
        worker,
        "process_job",
        mock_process,
    )

    monkeypatch.setattr(
        worker,
        "binary_redis_client",
        mock_redis,
    )

    worker.handle_message(
        b"1234-0",
        make_job_message(
            "12345678-1234-1234-1234-123456789012"
        ),
    )

    mock_redis.xack.assert_not_called()


def test_invalid_message_is_not_processed(
    monkeypatch,
):
    mock_process = Mock()
    mock_redis = Mock()

    monkeypatch.setattr(
        worker,
        "process_job",
        mock_process,
    )

    monkeypatch.setattr(
        worker,
        "binary_redis_client",
        mock_redis,
    )

    worker.handle_message(
        b"1234-0",
        {},
    )

    mock_process.assert_not_called()
    mock_redis.xack.assert_not_called()


# =========================================
# CACHE INVALIDATION TESTS
# =========================================

def test_successful_cache_invalidation(
    monkeypatch,
):
    mock_invalidate = Mock()

    monkeypatch.setattr(
        worker,
        "invalidate_workload_cache",
        mock_invalidate,
    )

    worker.clear_workload_cache("test-user")

    mock_invalidate.assert_called_once_with(
        "test-user"
    )


def test_cache_failure_does_not_raise(
    monkeypatch,
):
    mock_invalidate = Mock(
        side_effect=RuntimeError(
            "Redis unavailable"
        )
    )

    monkeypatch.setattr(
        worker,
        "invalidate_workload_cache",
        mock_invalidate,
    )

    worker.clear_workload_cache("test-user")

    mock_invalidate.assert_called_once_with(
        "test-user"
    )


# =========================================
# PENDING JOB RECOVERY TESTS
# =========================================

def test_recover_pending_jobs(monkeypatch):
    mock_redis = Mock()
    mock_handler = Mock()

    message_id = b"1234-0"

    data = make_job_message(
        "12345678-1234-1234-1234-123456789012"
    )

    mock_redis.xautoclaim.return_value = [
        b"0-0",
        [(message_id, data)],
        [],
    ]

    monkeypatch.setattr(
        worker,
        "binary_redis_client",
        mock_redis,
    )

    monkeypatch.setattr(
        worker,
        "handle_message",
        mock_handler,
    )

    worker.recover_pending_jobs()

    mock_handler.assert_called_once_with(
        message_id,
        data,
    )

    mock_redis.xautoclaim.assert_called_once_with(
        name=worker.STREAM_NAME,
        groupname=worker.GROUP_NAME,
        consumername=worker.CONSUMER_NAME,
        min_idle_time=worker.RECOVERY_IDLE_MS,
        start_id="0-0",
        count=10,
    )


def test_recover_no_pending_jobs(
    monkeypatch,
):
    mock_redis = Mock()
    mock_handler = Mock()

    mock_redis.xautoclaim.return_value = [
        b"0-0",
        [],
        [],
    ]

    monkeypatch.setattr(
        worker,
        "binary_redis_client",
        mock_redis,
    )

    monkeypatch.setattr(
        worker,
        "handle_message",
        mock_handler,
    )

    worker.recover_pending_jobs()

    mock_handler.assert_not_called()


def test_recover_multiple_batches(
    monkeypatch,
):
    mock_redis = Mock()
    mock_handler = Mock()

    first_data = make_job_message("job-1")
    second_data = make_job_message("job-2")

    mock_redis.xautoclaim.side_effect = [
        [
            b"100-0",
            [(b"1-0", first_data)],
            [],
        ],
        [
            b"0-0",
            [(b"2-0", second_data)],
            [],
        ],
    ]

    monkeypatch.setattr(
        worker,
        "binary_redis_client",
        mock_redis,
    )

    monkeypatch.setattr(
        worker,
        "handle_message",
        mock_handler,
    )

    worker.recover_pending_jobs()

    assert mock_redis.xautoclaim.call_count == 2
    assert mock_handler.call_count == 2
