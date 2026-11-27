import csv
import sys
from collections.abc import Iterator
from contextlib import closing, contextmanager
from pathlib import Path

import duckdb
from fastapi import HTTPException

from db_helpers.db_constants import Dataset
from models.csv_models import CsvColumn, CsvPage, CsvRow
from services.dataset_service import local_dataset_file

csv.field_size_limit(sys.maxsize)


def csv_type(source_type: str) -> str:
    source_type = source_type.upper()
    if "INT" in source_type:
        return "integer"
    if source_type.startswith(("DECIMAL", "NUMERIC")) or source_type in ("DOUBLE", "FLOAT", "REAL"):
        return "decimal"
    if source_type == "BOOLEAN":
        return "boolean"
    if source_type == "DATE":
        return "date"
    if source_type.startswith("TIMESTAMP"):
        return "datetime"
    return "text"


def csv_columns(dataset: Dataset) -> list[CsvColumn]:
    if dataset.upload_type != "csv":
        raise HTTPException(400, "Only CSV datasets can be edited.")
    if len(dataset.tables) != 1:
        raise HTTPException(422, "Editing requires a CSV with one header row.")
    schema = dataset.schema[dataset.tables[0]]
    return [
        CsvColumn(id=f"c{index}", name=name, type=csv_type(source_type), source_type=source_type)
        for index, (name, source_type) in enumerate(schema.items())
    ]


@contextmanager
def open_csv(path: Path, columns: list[CsvColumn]):
    """Use DuckDB's dialect detection and Python's reader to preserve field text."""
    try:
        # Validate UTF-8 before asking DuckDB to detect the dialect.
        with path.open(encoding="utf-8-sig", newline="") as source:
            while source.read(1024 * 1024):
                pass
        with closing(duckdb.connect()) as conn:
            cursor = conn.execute("SELECT * FROM sniff_csv(?, sample_size=-1)", [str(path)])
            dialect = dict(zip([column[0] for column in cursor.description], cursor.fetchone()))
        if dialect["SkipRows"]:
            raise HTTPException(422, "Editing CSV files with a preamble is unsupported.")
        quote = dialect["Quote"]
        if len(quote) != 1 or quote == "\x00":
            quote = '"'
        escape = dialect["Escape"]
        if len(escape) != 1 or escape == "\x00":
            escape = None
        options = {
            "delimiter": dialect["Delimiter"],
            "quotechar": quote,
            "doublequote": escape == quote or not escape,
            "escapechar": escape if escape and escape != quote else None,
            "strict": True,
        }
        with path.open(encoding="utf-8-sig", newline="") as source:
            reader = csv.reader(source, **options)
            header = next(reader, [])
            if (
                not header or any(not name.strip() for name in header)
                or len(set(header)) != len(header)
                or header != [column.name for column in columns]
            ):
                raise HTTPException(422, "Editing requires unique, nonempty headers matching the dataset schema.")
            yield reader, options
    except (UnicodeError, csv.Error, duckdb.Error) as exc:
        raise HTTPException(422, "Cannot edit this CSV. Use UTF-8 and consistent CSV records.") from exc


def csv_records(reader, width: int) -> Iterator[tuple[int, list[str]]]:
    index = 0
    for values in reader:
        if not values:  # Match the preview's handling of empty physical lines.
            continue
        if len(values) != width:
            raise HTTPException(422, f"CSV row {index + 1} has an unexpected number of fields.")
        yield index, values
        index += 1


def read_csv_page(dataset: Dataset, num_rows: int, offset: int, revision: str | None) -> CsvPage:
    columns = csv_columns(dataset)
    if revision is not None and revision != dataset.path:
        raise HTTPException(409, "The dataset changed. Discard this draft and reload before editing.")

    rows = []
    total_rows = 0
    with local_dataset_file(dataset) as path, open_csv(path, columns) as (reader, _):
        for index, values in csv_records(reader, len(columns)):
            total_rows = index + 1
            if offset <= index < offset + num_rows:
                rows.append(CsvRow(index=index, values=dict(zip([column.id for column in columns], values))))

    return CsvPage(
        revision=dataset.path, columns=columns, rows=rows,
        total_rows=total_rows, num_rows=num_rows, offset=offset,
    )
