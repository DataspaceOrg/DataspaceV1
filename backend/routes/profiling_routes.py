import logging
from fastapi import APIRouter, HTTPException
from fastapi import UploadFile, File, Header, Body, Depends, Form
from pydantic import ValidationError
from models.profiling_models import ProfilingResponse, ProfilingInput
from uuid import UUID
from services.profiling_service import profile_dataset
from services.dataset_service import DatasetService
from services.security_context_service import (
    get_current_user_id,
)

router = APIRouter(prefix="/profiling", tags=["profiling"])
logger = logging.getLogger(__name__)


@router.post("/run", response_model=ProfilingResponse)
def run_profiling(input: str = Form(...), file: UploadFile = File(...), user_id: UUID = Depends(get_current_user_id)):
    try:
        profiling_input = ProfilingInput.model_validate_json(input)

    except ValidationError as e:
        raise HTTPException(
            status_code=422,
            detail="Invalid profiling input.",
        ) from e

    if (profiling_input.profiling is None) == (profiling_input.profiling_context is None):
        raise HTTPException(
            status_code=422,
            detail="Provide either profiling or profiling context.",
        )

    dataset_metadata = DatasetService.get_dataset_metadata(
        profiling_input.dataset_id,
        user_id
    )

    if dataset_metadata is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found.",
        )

    try:
        return profile_dataset(profiling_input, file)

    except Exception as e:
        logger.exception("Dataset profiling failed")

        raise HTTPException(
            status_code=502,
            detail="Could not complete dataset profiling.",
        ) from e


# Endpoint for Updating the Profiling Agent to blob storage.
@router.post("/run/update/profiling")
def update_profiling_file():
    pass

# Retrieve the Profiling file from Blob storage.


@router.post("/retrieve/profiling")
def retrieve_profiling_file():
    pass
