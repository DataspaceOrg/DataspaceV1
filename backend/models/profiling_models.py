from pydantic import BaseModel, field_validator, Field
from fastapi import File


class ProfileResponse(BaseModel):
    dataset_id: str
    response: str


class ProfilingContext(BaseModel):
    domain: str
    goal: str
    description: str


class DatasetContext(BaseModel):
    dataset_id: str
    dataset_name: str
    profiling_context: ProfilingContext
