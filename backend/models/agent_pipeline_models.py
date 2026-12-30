from pydantic import BaseModel, field_validator, Field, JsonValue
from models.profiling_models import Profiling
from datetime import datetime
from uuid import UUID

# CONSTANTS
PIPELINE_STEPS = {
    1: "upload",
    2: "profiling",
    3: "aggregation",
    4: "analysis",
    5: "summary",
}

TOTAL_PIPELINE_STEPS = len(PIPELINE_STEPS)


class AgentPipeline(BaseModel):
    id: UUID
    user_id: UUID
    dataset_id: UUID
    session_id: UUID | None = None
    foundry_file_id: str | None = None
    dataset_name: str | None = None
    step: int
    statistics: dict[str, JsonValue] | None = None
    profiling: Profiling | None = None
    analysis: dict[str, JsonValue] | None = None
    execution: dict[str, JsonValue] | None = None
    summary: dict[str, JsonValue] | None = None

    created_at: datetime
    updated_at: datetime
