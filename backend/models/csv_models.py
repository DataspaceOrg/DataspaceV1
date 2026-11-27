from typing import Literal

from pydantic import BaseModel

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
