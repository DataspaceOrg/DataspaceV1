import json

# Converts a Python dictionary into a JSON string for SQL storage.


def serialize_json(value: dict | None) -> str | None:
    return json.dumps(value, allow_nan=False) if value is not None else None

# Converts a JSON string retrieved from SQL into a Python dictionary.


def deserialize_json(value: str | None) -> dict | None:
    return json.loads(value) if value is not None else None
