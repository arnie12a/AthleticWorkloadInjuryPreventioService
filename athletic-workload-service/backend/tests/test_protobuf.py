from generated.workout_job_pb2 import WorkoutProcessingJob


def test_protobuf_roundtrip():
    original = WorkoutProcessingJob(
        job_id="123e4567-e89b-12d3-a456-426614174000"
    )

    encoded = original.SerializeToString()

    decoded = WorkoutProcessingJob()
    decoded.ParseFromString(encoded)

    assert decoded.job_id == original.job_id
    assert isinstance(encoded, bytes)


def test_protobuf_payload_is_not_plain_json():
    message = WorkoutProcessingJob(
        job_id="test-job-123"
    )

    encoded = message.SerializeToString()

    assert not encoded.startswith(b"{")