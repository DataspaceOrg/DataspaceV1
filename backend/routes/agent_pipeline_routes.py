import logging
from fastapi import FastAPI, APIRouter, HTTPException, Depends
from uuid import UUID
from services import agent_pipeline_service
from models.agent_pipeline_models import AgentPipeline
from services.security_context_service import (
    get_current_user_id,
)


router = APIRouter(prefix="/pipeline", tags=["pipeline"])
logger = logging.getLogger(__name__)


@router.post('/create')
def create_agent_pipeline(dataset_id: UUID, user_id: UUID = Depends(get_current_user_id)):
    try:
        agent_pipeline = agent_pipeline_service.create_pipeline(
            dataset_id, user_id)
        return agent_pipeline

    except LookupError as exc:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found."
        ) from exc

    except Exception as exc:
        logger.exception("Agent pipeline creation failed.")
        raise HTTPException(
            status_code=500,
            detail="Could not create the agent pipeline."
        ) from exc


@router.post('/update')
def update_agent_pipeline(agent_pipeline: AgentPipeline, user_id: UUID = Depends(get_current_user_id)):
    try:
        updated_pipeline = agent_pipeline_service.update_pipeline(
            agent_pipeline, user_id
        )
        return updated_pipeline

    except LookupError as exc:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found."
        ) from exc

    except Exception as exc:
        logger.exception("Agent pipeline creation failed.")
        raise HTTPException(
            status_code=500,
            detail="Could not create the agent pipeline."
        ) from exc
