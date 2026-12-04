
from collections import defaultdict
from datetime import timedelta


def calculate_injury_workload(injury_date, workouts):
    """
    Analyze training workload during the 28 days
    preceding an injury.

    The injury date itself is excluded.
    """

    start_date = injury_date - timedelta(days=28)

    daily_loads = defaultdict(float)
    daily_counts = defaultdict(int)
    missing_load_count = 0

    for workout in workouts:
        if workout.start_time is None:
            continue

        workout_date = workout.start_time.date()

        if not start_date <= workout_date < injury_date:
            continue

        if workout.training_load is None:
            missing_load_count += 1
            continue

        daily_loads[workout_date] += workout.training_load
        daily_counts[workout_date] += 1

    daily_workload = []

    for offset in range(28, 0, -1):
        day = injury_date - timedelta(days=offset)

        daily_workload.append({
            "date": day.isoformat(),
            "load": round(daily_loads[day], 2),
            "workout_count": daily_counts[day]
        })

    def get_window_load(days):
        return sum(
            row["load"]
            for row in daily_workload[-days:]
        )

    load_7d = get_window_load(7)
    load_14d = get_window_load(14)
    load_28d = get_window_load(28)

    chronic_daily_avg = load_28d / 28
    acute_daily_avg = load_7d / 7

    acwr = (
        acute_daily_avg / chronic_daily_avg
        if chronic_daily_avg > 0
        else None
    )

    return {
        "injury_date": injury_date.isoformat(),
        "summary": {
            "load_7d": round(load_7d, 2),
            "load_14d": round(load_14d, 2),
            "load_28d": round(load_28d, 2),
            "daily_average_28d": round(
                chronic_daily_avg, 2
            ),
            "workout_count_28d": sum(
                row["workout_count"]
                for row in daily_workload
            ),
            "missing_load_workouts": missing_load_count,
            "acwr": (
                round(acwr, 2)
                if acwr is not None
                else None
            )
        },
        "daily_workload": daily_workload
    }
