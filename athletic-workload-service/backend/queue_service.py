
from redis.exceptions import ResponseError

from redis_client import binary_redis_client
from generated.workout_job_pb2 import WorkoutProcessingJob

# Use a new stream to avoid mixing old text messages
# with new binary Protobuf messages.
STREAM_NAME = "workout:jobs:v2"
GROUP_NAME = "workout-workers-v2"


def setup_consumer_group():
    try:
        binary_redis_client.xgroup_create(
            STREAM_NAME,
            GROUP_NAME,
            id="0",
            mkstream=True
        )
    except ResponseError as exc:
        if "BUSYGROUP" not in str(exc):
            raise


def enqueue_workout(job_id):
    message = WorkoutProcessingJob(
        job_id=str(job_id)
    )

    payload = message.SerializeToString()

    return binary_redis_client.xadd(
        STREAM_NAME,
        {"payload": payload}
    )
