import logging
from fastapi import APIRouter, HTTPException
from fastapi import UploadFile, File, Header, Body, Depends, Form
from models.profiling_models import ProfileResponse, DatasetContext
from services.profiling_service import profile_dataset
from services.dataset_service import DatasetService
from services.security_context_service import (
    get_current_user_id,
)

router = APIRouter(prefix="/profiling", tags=["profiling"])
logger = logging.getLogger(__name__)


@router.post("/run", response_model=ProfileResponse)
def run_profiling(dataset_context: str = Form(...), file: UploadFile = File(...), user_id: str = Depends(get_current_user_id)):
    try:
        dataset_context = DatasetContext.model_validate_json(dataset_context)

    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail="Invalid dataset context.",
        ) from e

    dataset_metadata = DatasetService.get_dataset_metadata(
        dataset_context.dataset_id,
        user_id
    )
    if dataset_metadata is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found.",
        )

    try:
        return profile_dataset(dataset_context, file)

    except Exception as e:
        logger.exception("Dataset profiling failed")

        raise HTTPException(
            status_code=502,
            detail="Could not complete dataset profiling.",
        ) from e


# Endpoint for Updating the Profiling Agent to the SQL Server.
@router.post("/run/update")
def update_profiling():
    pass


@router.post("/run/update/profiling")
def update_profiling_file():
    pass


@router.post("/save")
def save_profiling():
    pass

# Get the existing profiling from the Agents table.


@router.post("/retrieve/pipeline")
def retrieve_profiling():
    pass

# Retrieve the Profiling file from Blob storage.


@router.post("/retrieve/profiling")
def retrieve_profiling_file():
    pass
