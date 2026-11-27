from contextlib import contextmanager
from unittest.mock import patch
from uuid import uuid4

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from db_helpers.db_constants import Dataset
from routes.dataset_routes import router

USER = str(uuid4())
DATASET_ID = str(uuid4())


@pytest.fixture
def editor(tmp_path):
    source = tmp_path / "source.csv"
    source.write_bytes(
        b'code,count,note\r\n00123,9007199254740993,"comma, quote ""yes"""\r\n'
        b'00456,2,"two\nlines"\r\n'
    )
    dataset = Dataset(
        dataset_id=DATASET_ID, user_id=USER, upload_type="csv",
        raw_byte_size=source.stat().st_size, path=f"{DATASET_ID}/source.csv",
        tables=["source"], schema={"source": {"code": "VARCHAR", "count": "BIGINT", "note": "VARCHAR"}},
    )

    @contextmanager
    def local_file(_dataset):
        yield source

    def get_dataset(dataset_id, user_id):
        if dataset_id != DATASET_ID or user_id != USER:
            raise ValueError("Dataset not found.")
        return dataset

    app = FastAPI()
    app.include_router(router)
    with (
        patch("routes.dataset_routes.get_dataset_by_id", side_effect=get_dataset),
        patch("services.csv_service.local_dataset_file", local_file),
    ):
        yield TestClient(app), dataset, source


def test_read_preserves_text_and_record_indices(editor):
    client, dataset, _ = editor
    response = client.get(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER},
                          params={"num_rows": 1, "offset": 1})
    assert response.status_code == 200, response.text
    page = response.json()
    assert page["revision"] == dataset.path
    assert page["rows"] == [{"index": 1, "values": {"c0": "00456", "c1": "2", "c2": "two\nlines"}}]
    assert page["total_rows"] == 2
    page = client.get(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER}).json()
    assert page["rows"][0]["values"]["c0"] == "00123"
    assert page["rows"][0]["values"]["c1"] == "9007199254740993"
    assert page["columns"][1]["type"] == "integer"


def test_revision_and_ownership(editor):
    client, _, _ = editor
    url = f"/dataset/{DATASET_ID}/csv"
    assert client.get(url, headers={"x-user-id": str(uuid4())}).status_code == 404
    assert client.get(url, headers={"x-user-id": USER}, params={"revision": "stale"}).status_code == 409


def test_unsupported_file_and_encoding(editor):
    client, dataset, source = editor
    dataset.upload_type = "sqlite"
    assert client.get(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER}).status_code == 400
    dataset.upload_type = "csv"
    source.write_bytes(b"code,count,note\n\xff,1,x\n")
    assert client.get(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER}).status_code == 422


def test_bom_delimiter_and_header_only(editor):
    client, dataset, source = editor
    dataset.schema = {"source": {"code": "VARCHAR", "count": "BIGINT", "note": "VARCHAR"}}
    source.write_bytes(b"\xef\xbb\xbfcode;count;note\n001;3;hello\n")
    response = client.get(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER})
    assert response.status_code == 200, response.text
    assert response.json()["rows"][0]["values"]["c0"] == "001"
    source.write_text("code,count,note\n")
    response = client.get(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER})
    assert response.status_code == 200, response.text
    assert response.json()["total_rows"] == 0
