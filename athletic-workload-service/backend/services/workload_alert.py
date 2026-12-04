
from datetime import date, datetime, time, timedelta


def calculate_workload_alert(
    workouts,
    today: date,
    has_enough_history: bool,
):
    """
    Compare the latest 7 days with the preceding
    28 days of training.

    Uses stored heart-rate-based training loads.
    """

    acute_start = today - timedelta(days=6)
    baseline_start = today - timedelta(days=34)

    acute_load = 0.0
    baseline_load = 0.0

    acute_count = 0
    baseline_count = 0
    missing_load_count = 0

    for workout in workouts:
        if workout.start_time is None:
            continue

        day = workout.start_time.date()

        if day < baseline_start or day > today:
            continue

        if workout.training_load is None:
            missing_load_count += 1
            continue

        if day >= acute_start:
            acute_load += workout.training_load
            acute_count += 1
        else:
            baseline_load += workout.training_load
            baseline_count += 1

    baseline_weekly = baseline_load / 4

    ratio = (
        acute_load / baseline_weekly
        if baseline_weekly > 0
        else None
    )

    if (
        not has_enough_history
        or missing_load_count > 0
        or baseline_weekly == 0
    ):
        status = "insufficient_data"
        message = (
            "There is not enough complete training "
            "history to assess workload changes reliably."
        )

    elif ratio >= 1.5:
        status = "high"
        message = (
            "Your recent training load is substantially "
            "above your historical baseline. Consider "
            "a lighter session or additional recovery, "
            "especially if you feel fatigued or sore."
        )

    elif ratio >= 1.2:
        status = "elevated"
        message = (
            "Your recent training load is above your "
            "historical baseline. Review your recovery "
            "before increasing training intensity."
        )

    else:
        status = "normal"
        message = (
            "Your recent training load is not elevated "
            "relative to your historical baseline. "
            "Continue monitoring fatigue and recovery."
        )

    return {
        "as_of_date": today.isoformat(),
        "acute_load": round(acute_load, 2),
        "baseline_weekly_load": round(
            baseline_weekly, 2
        ),
        "workload_ratio": (
            round(ratio, 2)
            if ratio is not None
            else None
        ),
        "status": status,
        "message": message,
        "data_quality": {
            "has_enough_history": has_enough_history,
            "missing_load_workouts": missing_load_count,
            "acute_workout_count": acute_count,
            "baseline_workout_count": baseline_count,
        },
    }
