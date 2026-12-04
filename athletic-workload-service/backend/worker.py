
import hashlib
import logging
import socket
import time

from datetime import datetime, timezone
from uuid import UUID, uuid4

from google.protobuf.message import DecodeError
from redis.exceptions import RedisError

from database import SessionLocal

from models import (
    ProcessingJobDB,
    WorkoutDB,
    WorkoutRecordDB,
    AthleteProfileDB,
)

from fit_parser import parse_fit_file
from workload import calculate_hr_load

from redis_client import (
    binary_redis_client,
    invalidate_workload_cache,
)

from queue_service import (
    STREAM_NAME,
    GROUP_NAME,
    setup_consumer_group,
)

from generated.workout_job_pb2 import WorkoutProcessingJob
from job_service import get_job_file


# =========================================
# LOGGING AND CONFIGURATION
# =========================================

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)

logger = logging.getLogger("workout-worker")

CONSUMER_NAME = f"worker-{socket.gethostname()}-{uuid4().hex[:8]}"

MAX_RETRIES = 3
RECOVERY_IDLE_MS = 60000
RECOVERY_INTERVAL_SECONDS = 10
READ_BLOCK_MS = 5000
RECONNECT_DELAY_SECONDS = 5


# =========================================
# HELPER FUNCTIONS
# =========================================

def now_utc():
    return datetime.now(timezone.utc)


def parse_timestamp(value):
    if value is None:
        return None

    if isinstance(value, datetime):
        dt = value
    else:
        dt = datetime.fromisoformat(
            value.replace("Z", "+00:00")
        )

    if dt.tzinfo is not None:
        dt = dt.astimezone(timezone.utc)

    return dt.replace(tzinfo=None)


def gps_degrees(value):
    if value is None:
        return None

    return float(value) * (180 / 2**31)


def cleanup_file(file_path):
    try:
        file_path.unlink(missing_ok=True)

    except OSError as exc:
        logger.warning(
            "File cleanup failed: %s",
            exc,
        )


def clear_workload_cache(user_id):
    """
    Invalidate cached workload statistics without
    failing an already completed workout.
    """

    try:
        invalidate_workload_cache(user_id)

    except Exception:
        logger.exception(
            "Unable to invalidate workload cache for user %s",
            user_id,
        )


# =========================================
# WORKOUT PROCESSING
# =========================================

def process_job(job_id):
    db = SessionLocal()

    try:
        file_path = get_job_file(job_id)

        job = db.get(
            ProcessingJobDB,
            UUID(str(job_id)),
        )

        if job is None:
            raise ValueError(
                f"Job {job_id} not found"
            )

        # Do not process completed or failed jobs again
        if job.status in ("completed", "failed"):
            return True

        # Register processing attempt
        job.attempt_count = (
            job.attempt_count or 0
        ) + 1

        job.status = "processing"
        job.error_message = None

        db.commit()

        logger.info(
            "Processing job %s (attempt %s/%s)",
            job_id,
            job.attempt_count,
            MAX_RETRIES,
        )

        # Read uploaded FIT file
        file_bytes = file_path.read_bytes()

        file_hash = hashlib.sha256(
            file_bytes
        ).hexdigest()

        # Check for duplicate workouts
        existing = (
            db.query(WorkoutDB)
            .filter(
                WorkoutDB.user_id == job.user_id,
                WorkoutDB.file_hash == file_hash,
            )
            .first()
        )

        # Reuse an existing workout if already uploaded
        if existing:
            existing_id = existing.id
            user_id = job.user_id

            job.workout_id = existing_id
            job.status = "completed"
            job.error_message = None
            job.completed_at = now_utc()

            db.commit()

            clear_workload_cache(user_id)
            cleanup_file(file_path)

            logger.info(
                "Completed job %s -> existing workout %s",
                job_id,
                existing_id,
            )

            return True

        # Parse Garmin FIT file
        parsed = parse_fit_file(file_bytes)
        summary = parsed["summary"]

        # Create workout summary
        workout = WorkoutDB(
            user_id=job.user_id,
            filename=job.filename,
            file_hash=file_hash,
            sport=summary.get("sport"),

            start_time=parse_timestamp(
                summary.get("start_time")
            ),

            duration_seconds=summary.get(
                "duration_seconds"
            ),

            distance_meters=summary.get(
                "distance_meters"
            ),

            avg_heart_rate=summary.get(
                "avg_heart_rate"
            ),

            max_heart_rate=summary.get(
                "max_heart_rate"
            ),

            total_ascent=summary.get(
                "total_ascent"
            ),

            total_descent=summary.get(
                "total_descent"
            ),

            calories=summary.get("calories"),
        )

        db.add(workout)
        db.flush()

        # Create individual sensor records
        records = []

        for record in parsed["records"]:
            records.append(
                WorkoutRecordDB(
                    workout_id=workout.id,

                    timestamp=parse_timestamp(
                        record.get("timestamp")
                    ),

                    heart_rate=record.get(
                        "heart_rate"
                    ),

                    altitude=record.get(
                        "enhanced_altitude",
                        record.get("altitude"),
                    ),

                    speed=record.get(
                        "enhanced_speed",
                        record.get("speed"),
                    ),

                    latitude=gps_degrees(
                        record.get("position_lat")
                    ),

                    longitude=gps_degrees(
                        record.get("position_long")
                    ),
                )
            )

        db.add_all(records)

        # Retrieve athlete profile
        profile = db.get(
            AthleteProfileDB,
            job.user_id,
        )

        # Calculate personalized training load
        if (
            profile
            and profile.max_heart_rate is not None
        ):
            result = calculate_hr_load(
                records,
                max_hr=profile.max_heart_rate,
            )

            if result["covered_minutes"] > 0:
                workout.training_load = result[
                    "training_load"
                ]

        # Capture identifiers before committing
        workout_id = workout.id
        user_id = job.user_id

        # Mark job as completed
        job.workout_id = workout_id
        job.status = "completed"
        job.error_message = None
        job.completed_at = now_utc()

        # Save workout, records, and job status
        db.commit()

        # Invalidate cached workload statistics
        # Cache failures must not fail completed jobs
        clear_workload_cache(user_id)

        # Remove temporary FIT file
        cleanup_file(file_path)

        logger.info(
            "Completed job %s -> workout %s",
            job_id,
            workout_id,
        )

        return True

    except Exception as exc:
        db.rollback()

        logger.exception(
            "Error processing job %s",
            job_id,
        )

        try:
            job = db.get(
                ProcessingJobDB,
                UUID(str(job_id)),
            )

            if job is None:
                raise RuntimeError(
                    f"Job {job_id} not found"
                )

            # Never revert a completed or failed job
            if job.status in ("completed", "failed"):
                return True

            job.error_message = str(exc)[:500]

            # Permanently fail after maximum retries
            if (
                job.attempt_count or 0
            ) >= MAX_RETRIES:

                job.status = "failed"
                job.completed_at = now_utc()

                db.commit()

                logger.error(
                    "Job %s permanently failed",
                    job_id,
                )

                return True

            # Return job to pending for recovery
            job.status = "pending"

            db.commit()

            return False

        except Exception:
            db.rollback()
            raise

    finally:
        db.close()


# =========================================
# PROTOBUF MESSAGE DECODING
# =========================================

def decode_job_message(data):
    payload = data.get(b"payload")

    if payload is None:
        logger.error(
            "Missing Protobuf payload: %s",
            list(data.keys()),
        )

        return None

    message = WorkoutProcessingJob()

    try:
        message.ParseFromString(payload)

        if not message.job_id:
            raise ValueError("Missing job ID")

    except (DecodeError, ValueError) as exc:
        logger.error(
            "Invalid Protobuf message: %s",
            exc,
        )

        return None

    return message.job_id


# =========================================
# REDIS MESSAGE PROCESSING
# =========================================

def handle_message(message_id, data):
    job_id = decode_job_message(data)

    if job_id is None:
        return

    try:
        terminal = process_job(job_id)

        # Acknowledge only completed or failed jobs
        if terminal:
            binary_redis_client.xack(
                STREAM_NAME,
                GROUP_NAME,
                message_id,
            )

            logger.info(
                "Acknowledged job %s",
                job_id,
            )

    except Exception:
        logger.exception(
            "Unable to finalize job %s",
            job_id,
        )


# =========================================
# PENDING JOB RECOVERY
# =========================================

def recover_pending_jobs():
    cursor = "0-0"

    while True:
        result = binary_redis_client.xautoclaim(
            name=STREAM_NAME,
            groupname=GROUP_NAME,
            consumername=CONSUMER_NAME,
            min_idle_time=RECOVERY_IDLE_MS,
            start_id=cursor,
            count=10,
        )

        cursor = result[0]
        messages = result[1]

        for message_id, data in messages:
            logger.info(
                "Recovering message %s",
                message_id,
            )

            handle_message(
                message_id,
                data,
            )

        if cursor in ("0-0", b"0-0"):
            break


# =========================================
# MAIN WORKER LOOP
# =========================================

def run_worker():
    logger.info("Starting Garmin FIT worker")

    while True:
        try:
            # Verify Redis connectivity
            binary_redis_client.ping()

            # Ensure consumer group exists
            setup_consumer_group()

            logger.info(
                "Listening on %s",
                STREAM_NAME,
            )

            last_recovery = 0.0

            while True:
                # Periodically recover pending jobs
                if (
                    time.monotonic() - last_recovery
                    >= RECOVERY_INTERVAL_SECONDS
                ):
                    recover_pending_jobs()

                    last_recovery = time.monotonic()

                # Read new jobs from Redis Streams
                messages = binary_redis_client.xreadgroup(
                    groupname=GROUP_NAME,
                    consumername=CONSUMER_NAME,
                    streams={STREAM_NAME: ">"},
                    count=1,
                    block=READ_BLOCK_MS,
                )

                for _, entries in messages:
                    for message_id, data in entries:
                        handle_message(
                            message_id,
                            data,
                        )

        except KeyboardInterrupt:
            logger.info("Worker stopped")
            break

        except RedisError:
            logger.exception(
                "Redis connection error"
            )

            time.sleep(
                RECONNECT_DELAY_SECONDS
            )

        except Exception:
            logger.exception(
                "Unexpected worker error"
            )

            time.sleep(
                RECONNECT_DELAY_SECONDS
            )


if __name__ == "__main__":
    run_worker()
