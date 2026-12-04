from pydantic import BaseModel, field_validator, Field
from fastapi import File


class ProfileResponse(BaseModel):
    dataset_id: str
    response: str
