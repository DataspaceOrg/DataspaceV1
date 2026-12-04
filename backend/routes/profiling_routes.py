import logging
from fastapi import APIRouter, HTTPException
from fastapi import UploadFile, File, Header, Body
from models.profiling_models import ProfileResponse

router = APIRouter(prefix="/profiling", tags=["profiling"])
logger = logging.getLogger(__name__)


@router.post("/run", response_model=ProfileResponse)
def run_profiling(dataset_id: str, file: UploadFile = File(...)):
    try:
        return profile_dataset(dataset_id=dataset_id, file=file)

    except Exception as e:
        logger.exception("Dataset profiling failed")
        raise HTTPException(
            status_code=502,
            detail="Could not complete dataset profiling.",
        ) from e

    finally:
        file.file.close()

# Fetch an existing Profile, and a new File, run the update.


@router.post("/run/update")
def update_profiling():
    pass

# Save the Profile to Azure Agent table.


@router.post("/save")
def save_profiling():
    pass

# Get the existing profiling from the Agents table.


@router.post("/retrieve")
def retrieve_profiling():
    pass
