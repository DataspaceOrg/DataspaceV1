from pydantic import BaseModel, field_validator, Field
from fastapi import File
from uuid import UUID


class ProfileResponse(BaseModel):
    dataset_id: UUID
    response: str


class ProfilingContext(BaseModel):
    domain: str
    goal: str
    description: str


class DatasetContext(BaseModel):
    dataset_id: UUID
    dataset_name: str
    profiling_context: ProfilingContext
