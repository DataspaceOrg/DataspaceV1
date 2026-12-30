from pydantic import BaseModel, Field, ConfigDict
from uuid import UUID


class ProfilingContext(BaseModel):
    domain: str
    goal: str
    description: str


class DatasetContext(BaseModel):
    dataset_id: UUID
    dataset_name: str


class ProfilingQuestion(BaseModel):
    id: int
    question: str
    answer: str | None = None


class Profiling(BaseModel):
    context: ProfilingContext
    agent_summary: str | None = None
    questions: list[ProfilingQuestion] = Field(default_factory=list)
    user_feedback: str | None = None

# ProfilingAgentOutput is the output of the Model which will then be reshaped into the Profiling response.


class ProfilingAgentOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    summary: str
    questions: list[str]
    profile_markdown: str


class ProfilingInput(BaseModel):
    pipeline_id: UUID
    dataset_id: UUID
    foundry_file_id: str | None = None
    profiling_context: ProfilingContext
    profiling: Profiling | None = None


class ProfilingResponse(BaseModel):
    dataset_id: UUID
    pipeline_id: UUID
    foundry_file_id: str
    profiling: Profiling
    dataset_profile: str
