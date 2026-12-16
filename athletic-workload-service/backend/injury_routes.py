
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import InjuryDB, InjuryUpdateDB
from auth import get_current_user

from injury_schemas import (
    InjuryCreate,
    InjuryPatch,
    InjuryResponse,
    InjuryUpdateCreate,
    InjuryUpdateResponse,
)


from datetime import datetime, time, timedelta
from uuid import UUID

from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import InjuryDB, WorkoutDB
from auth import get_current_user
from services.injury_workload import calculate_injury_workload



router = APIRouter(
    prefix="/injuries",
    tags=["Injuries"],
)


def get_owned_injury(
    injury_id: UUID,
    user_id: UUID,
    db: Session,
):
    injury = (
        db.query(InjuryDB)
        .filter(
            InjuryDB.id == injury_id,
            InjuryDB.user_id == user_id,
        )
        .first()
    )

    if injury is None:
        raise HTTPException(
            status_code=404,
            detail="Injury not found",
        )

    return injury


@router.post(
    "",
    response_model=InjuryResponse,
    status_code=201,
)
def create_injury(
    payload: InjuryCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    injury = InjuryDB(
        user_id=UUID(str(current_user["id"])),
        **payload.model_dump(),
    )

    db.add(injury)
    db.commit()
    db.refresh(injury)

    return injury


@router.get(
    "",
    response_model=list[InjuryResponse],
)
def list_injuries(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return (
        db.query(InjuryDB)
        .filter(
            InjuryDB.user_id == UUID(
                str(current_user["id"])
            )
        )
        .order_by(InjuryDB.injury_date.desc())
        .all()
    )


@router.get(
    "/{injury_id}",
    response_model=InjuryResponse,
)
def get_injury(
    injury_id: UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return get_owned_injury(
        injury_id,
        UUID(str(current_user["id"])),
        db,
    )


@router.patch(
    "/{injury_id}",
    response_model=InjuryResponse,
)
def update_injury(
    injury_id: UUID,
    payload: InjuryPatch,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    injury = get_owned_injury(
        injury_id,
        UUID(str(current_user["id"])),
        db,
    )

    changes = payload.model_dump(
        exclude_unset=True
    )

    for field, value in changes.items():
        setattr(injury, field, value)

    db.commit()
    db.refresh(injury)

    return injury

@router.delete("/{injury_id}")
def delete_injury(
    injury_id: UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    injury = get_owned_injury(
        injury_id,
        UUID(str(current_user["id"])),
        db,
    )

    try:
        db.delete(injury)
        db.commit()

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Failed to delete injury",
        )

    return {
        "message": "Injury deleted successfully",
        "injury_id": str(injury_id),
    }

@router.post(
    "/{injury_id}/updates",
    response_model=InjuryUpdateResponse,
    status_code=201,
)
def create_injury_update(
    injury_id: UUID,
    payload: InjuryUpdateCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    get_owned_injury(
        injury_id,
        UUID(str(current_user["id"])),
        db,
    )

    update = InjuryUpdateDB(
        injury_id=injury_id,
        **payload.model_dump(),
    )

    db.add(update)
    db.commit()
    db.refresh(update)

    return update


@router.get(
    "/{injury_id}/updates",
    response_model=list[InjuryUpdateResponse],
)
def list_injury_updates(
    injury_id: UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    get_owned_injury(
        injury_id,
        UUID(str(current_user["id"])),
        db,
    )

    return (
        db.query(InjuryUpdateDB)
        .filter(
            InjuryUpdateDB.injury_id == injury_id
        )
        .order_by(
            InjuryUpdateDB.update_date.asc()
        )
        .all()
    )



@router.get("/{injury_id}/workload")
def get_injury_workload(
    injury_id: UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    user_id = UUID(str(current_user["id"]))

    # Find the injury belonging to this athlete
    injury = db.query(InjuryDB).filter(
        InjuryDB.id == injury_id,
        InjuryDB.user_id == user_id
    ).first()

    if injury is None:
        raise HTTPException(
            status_code=404,
            detail="Injury not found"
        )

    # Retrieve the preceding 28 calendar days
    start_date = injury.injury_date - timedelta(days=28)

    workouts = db.query(WorkoutDB).filter(
        WorkoutDB.user_id == user_id,
        WorkoutDB.start_time >= datetime.combine(
            start_date, time.min
        ),
        WorkoutDB.start_time < datetime.combine(
            injury.injury_date, time.min
        )
    ).order_by(
        WorkoutDB.start_time
    ).all()

    result = calculate_injury_workload(
        injury_date=injury.injury_date,
        workouts=workouts
    )

    return {
        "injury_id": str(injury.id),
        "injury_type": injury.injury_type,
        "body_location": injury.body_location,
        **result
    }
