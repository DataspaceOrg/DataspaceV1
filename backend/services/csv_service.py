import csv
import re
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from tempfile import TemporaryDirectory
from uuid import uuid4
import sys
from collections.abc import Iterator
from contextlib import closing, contextmanager
from pathlib import Path

import duckdb
from fastapi import HTTPException

from db_helpers.db_constants import Dataset
from models.csv_models import CsvColumn, CsvPage, CsvRow, CsvSaveRequest, CsvSaveResponse
from services.dataset_service import local_dataset_file, publish_csv_revision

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


INTEGER_BITS = {
    "TINYINT": 8, "SMALLINT": 16, "INTEGER": 32, "INT": 32,
    "BIGINT": 64, "HUGEINT": 128, "UTINYINT": 8, "USMALLINT": 16,
    "UINTEGER": 32, "UBIGINT": 64, "UHUGEINT": 128,
}


def value_error(value: str, column: CsvColumn) -> str | None:
    """Validate text without rounding or changing its stored representation."""
    if value == "" or column.type == "text":
        return None
    kind = column.type
    if kind == "integer":
        if not re.fullmatch(r"[+-]?[0-9]+", value):
            return "Enter a whole number."
        bits = INTEGER_BITS.get(column.source_type.upper(), 64)
        unsigned = column.source_type.upper().startswith("U")
        try:
            number = int(value)
        except ValueError:
            return f"Value is outside the {column.source_type} range."
        minimum = 0 if unsigned else -(2 ** (bits - 1))
        maximum = 2 ** (bits if unsigned else bits - 1) - 1
        if not minimum <= number <= maximum:
            return f"Value is outside the {column.source_type} range."
    elif kind == "decimal":
        if not re.fullmatch(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?", value):
            return "Enter a finite decimal number."
        try:
            number = Decimal(value)
            if not number.is_finite():
                return "Enter a finite decimal number."
            spec = re.fullmatch(r"(?:DECIMAL|NUMERIC)\((\d+),\s*(\d+)\)", column.source_type.upper())
            if spec and not number.is_zero():
                precision, scale = map(int, spec.groups())
                digits = number.as_tuple().digits
                exponent = number.as_tuple().exponent
                trailing = len(digits) - len("".join(map(str, digits)).rstrip("0"))
                # Ignore trailing fractional zeroes when checking representability.
                fractional_digits = max(0, -exponent - trailing)
                if number.adjusted() >= precision - scale or fractional_digits > scale:
                    return f"Value exceeds {column.source_type} precision."
            if not spec:
                limit = Decimal("3.4028234663852886e38") if column.source_type.upper() in ("FLOAT", "REAL") else Decimal(str(sys.float_info.max))
                if number.copy_abs() > limit:
                    return f"Value is outside the {column.source_type} range."
        except (InvalidOperation, ValueError):
            return "Enter a finite decimal number."
    elif kind == "boolean":
        if value not in ("true", "false"):
            return "Enter true or false."
    elif kind == "date":
        try:
            if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
                raise ValueError()
            date.fromisoformat(value)
        except ValueError:
            return "Use a valid date in YYYY-MM-DD format."
    elif kind == "datetime":
        try:
            if not re.match(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}", value):
                raise ValueError()
            datetime.fromisoformat(value)
        except ValueError:
            return "Use a valid ISO date and time."
    return None


def save_csv_cells(dataset: Dataset, request: CsvSaveRequest) -> CsvSaveResponse:
    columns = csv_columns(dataset)
    if request.base_revision != dataset.path:
        raise HTTPException(409, "The dataset changed. Discard this draft and reload before editing.")
    by_id = {column.id: index for index, column in enumerate(columns)}
    changes = {}
    for change in request.changes:
        key = (change.row_index, change.column_id)
        if change.column_id not in by_id or key in changes:
            raise HTTPException(422, "Each change must reference a unique existing cell.")
        changes[key] = change.value

    with local_dataset_file(dataset) as source, TemporaryDirectory() as directory:
        target = Path(directory) / "edited.csv"
        errors = []
        total_rows = 0
        with open_csv(source, columns) as (reader, options), target.open("w", encoding="utf-8", newline="") as output:
            writer = csv.writer(output, **options, lineterminator="\r\n")
            writer.writerow([column.name for column in columns])
            for index, values in csv_records(reader, len(columns)):
                total_rows = index + 1
                for position, column in enumerate(columns):
                    key = (index, column.id)
                    if key not in changes or changes[key] == values[position]:
                        continue
                    # Existing CSV values may use formats accepted during import.
                    # Cell-only saves enforce types on the user's changes.
                    values[position] = changes[key]
                    error = value_error(values[position], column)
                    if error and len(errors) < 100:
                        errors.append({"row_index": index, "column_id": column.id, "message": error})
                writer.writerow(values)

        if any(row_index >= total_rows for row_index, _ in changes):
            raise HTTPException(422, "A changed row does not exist.")
        if errors:
            raise HTTPException(422, {"message": "Correct the invalid cells before saving.", "errors": errors})

        revision = dataset.model_copy(update={
            "path": f"{dataset.dataset_id}/revisions/{uuid4()}/{dataset.path.rsplit('/', 1)[-1]}",
            "raw_byte_size": target.stat().st_size,
        })
        publish_csv_revision(revision, target, request.base_revision)
    return CsvSaveResponse(dataset=revision, revision=revision.path)
