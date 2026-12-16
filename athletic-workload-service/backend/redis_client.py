
import os
import logging

import redis

from dotenv import load_dotenv
from redis.exceptions import RedisError


load_dotenv()

logger = logging.getLogger(__name__)


REDIS_URL = os.getenv(
    "REDIS_URL",
    "redis://localhost:6379/0"
)


redis_client = redis.Redis.from_url(
    REDIS_URL,
    decode_responses=True,
    socket_connect_timeout=5,
    socket_timeout=10,
    health_check_interval=30,
)


binary_redis_client = redis.Redis.from_url(
    REDIS_URL,
    decode_responses=False,
    socket_connect_timeout=5,
    socket_timeout=10,
    health_check_interval=30,
)


def invalidate_workload_cache(user_id):
    cache_keys = [
        f"workload:trends:{user_id}",
        f"workload:aggregation:{user_id}:week",
        f"workload:aggregation:{user_id}:month",
        f"workload:aggregation:{user_id}:year",
    ]

    try:
        redis_client.delete(*cache_keys)

    except RedisError:
        logger.warning(
            "Unable to invalidate workload cache for user %s",
            user_id,
            exc_info=True,
        )
