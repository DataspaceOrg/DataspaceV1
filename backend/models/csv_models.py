from typing import Literal

from pydantic import BaseModel, Field

from db_helpers.db_constants import Dataset

CsvType = Literal["text", "integer", "decimal", "boolean", "date", "datetime"]


class CsvColumn(BaseModel):
    id: str
    name: str
    type: CsvType
    source_type: str


class CsvRow(BaseModel):
    index: int
    values: dict[str, str]


class CsvPage(BaseModel):
    revision: str
    columns: list[CsvColumn]
    rows: list[CsvRow]
    total_rows: int
    num_rows: int
    offset: int


class CsvCellChange(BaseModel):
    model_config = {"extra": "forbid"}

    row_index: int = Field(ge=0, strict=True)
    column_id: str
    value: str


class CsvSaveRequest(BaseModel):
    model_config = {"extra": "forbid"}

    base_revision: str
    changes: list[CsvCellChange] = Field(min_length=1)


class CsvSaveResponse(BaseModel):
    dataset: Dataset
    revision: str
