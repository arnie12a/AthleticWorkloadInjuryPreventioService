
from datetime import date, datetime, timedelta, timezone
from calendar import monthrange
from typing import Literal


WorkloadPeriod = Literal["week", "month", "year"]


def shift_month(value: date, offset: int) -> date:
    month_index = value.year * 12 + value.month - 1 + offset

    year, month = divmod(month_index, 12)

    return date(year, month + 1, 1)


def get_workload_buckets(
    period: WorkloadPeriod,
    today: date,
):
    buckets = []

    if period == "week":
        start = today - timedelta(days=6)

        for i in range(7):
            day = start + timedelta(days=i)

            buckets.append({
                "start_date": day,
                "end_date": day,
                "label": day.strftime("%a"),
            })

    elif period == "month":
        start = today - timedelta(days=27)

        for i in range(4):
            week_start = start + timedelta(days=i * 7)
            week_end = week_start + timedelta(days=6)

            buckets.append({
                "start_date": week_start,
                "end_date": week_end,
                "label": week_start.strftime("%b %d"),
            })

    elif period == "year":
        current_month = today.replace(day=1)

        for i in range(-11, 1):
            month_start = shift_month(current_month, i)

            last_day = monthrange(
                month_start.year,
                month_start.month,
            )[1]

            month_end = month_start.replace(day=last_day)

            buckets.append({
                "start_date": month_start,
                "end_date": min(month_end, today),
                "label": month_start.strftime("%b"),
            })

    else:
        raise ValueError("Invalid workload period")

    return buckets


def calculate_workload_aggregation(
    workouts,
    period: WorkloadPeriod,
    today: date | None = None,
):
    if today is None:
        today = datetime.now(timezone.utc).date()

    buckets = get_workload_buckets(period, today)

    for bucket in buckets:
        bucket["load"] = 0.0
        bucket["activity_count"] = 0
        bucket["distance_meters"] = 0.0
        bucket["missing_load_count"] = 0

    for workout in workouts:
        if workout.start_time is None:
            continue

        timestamp = workout.start_time

        if timestamp.tzinfo is not None:
            timestamp = timestamp.astimezone(timezone.utc)

        workout_date = timestamp.date()

        for bucket in buckets:
            if (
                bucket["start_date"]
                <= workout_date
                <= bucket["end_date"]
            ):
                bucket["activity_count"] += 1

                bucket["distance_meters"] += (
                    workout.distance_meters or 0
                )

                if workout.training_load is None:
                    bucket["missing_load_count"] += 1
                else:
                    bucket["load"] += workout.training_load

                break

    total_load = sum(
        bucket["load"] for bucket in buckets
    )

    total_distance = sum(
        bucket["distance_meters"] for bucket in buckets
    )

    activity_count = sum(
        bucket["activity_count"] for bucket in buckets
    )

    missing_load_count = sum(
        bucket["missing_load_count"] for bucket in buckets
    )

    peak_load = max(
        (bucket["load"] for bucket in buckets),
        default=0,
    )

    average_load = (
        total_load / len(buckets)
        if buckets
        else 0
    )

    chart_data = []

    for bucket in buckets:
        chart_data.append({
            "start_date": bucket["start_date"].isoformat(),
            "end_date": bucket["end_date"].isoformat(),
            "label": bucket["label"],
            "load": round(bucket["load"], 2),
            "activity_count": bucket["activity_count"],
            "distance_meters": round(
                bucket["distance_meters"], 2
            ),
            "missing_load_count": bucket["missing_load_count"],
        })

    return {
        "period": period,
        "aggregation": {
            "week": "daily",
            "month": "weekly",
            "year": "monthly",
        }[period],
        "start_date": buckets[0]["start_date"].isoformat(),
        "end_date": today.isoformat(),
        "total_load": round(total_load, 2),
        "average_load": round(average_load, 2),
        "peak_load": round(peak_load, 2),
        "total_distance_meters": round(total_distance, 2),
        "activity_count": activity_count,
        "missing_load_count": missing_load_count,
        "data": chart_data,
    }
