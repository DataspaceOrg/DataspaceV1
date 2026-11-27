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


def save_request(dataset, value="7", **overrides):
    return {
        "base_revision": dataset.path,
        "changes": [{"row_index": 1, "column_id": "c1", "value": value}],
        **overrides,
    }


def test_save_preserves_fields_and_round_trips(editor):
    from services.csv_service import read_csv_page

    client, dataset, source = editor
    published = []

    def publish(revision, path, base):
        assert base == dataset.path
        assert revision.path.startswith(f"{DATASET_ID}/revisions/")
        assert revision.raw_byte_size == path.stat().st_size
        published.append((revision, path.read_bytes()))

    with patch("services.csv_service.publish_csv_revision", side_effect=publish):
        response = client.put(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER},
                              json=save_request(dataset))
    assert response.status_code == 200, response.text
    revision, content = published[0]
    source.write_bytes(content)
    page = read_csv_page(revision, 100, 0, None)
    assert page.rows[0].values == {"c0": "00123", "c1": "9007199254740993", "c2": 'comma, quote "yes"'}
    assert page.rows[1].values == {"c0": "00456", "c1": "7", "c2": "two\nlines"}


@pytest.mark.parametrize("value", ["hello", "4.5", "9223372036854775808"])
def test_invalid_integer_blocks_publish(editor, value):
    client, dataset, _ = editor
    with patch("services.csv_service.publish_csv_revision") as publish:
        response = client.put(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER},
                              json=save_request(dataset, value))
    assert response.status_code == 422
    assert response.json()["detail"]["errors"][0]["row_index"] == 1
    publish.assert_not_called()


def test_save_rejects_stale_foreign_and_invalid_references(editor):
    client, dataset, _ = editor
    url = f"/dataset/{DATASET_ID}/csv"
    with patch("services.csv_service.publish_csv_revision") as publish:
        assert client.put(url, headers={"x-user-id": USER},
                          json=save_request(dataset, base_revision="stale")).status_code == 409
        assert client.put(url, headers={"x-user-id": str(uuid4())},
                          json=save_request(dataset)).status_code == 404
        for change in (
            {"row_index": 20, "column_id": "c1", "value": "3"},
            {"row_index": 0, "column_id": "fake", "value": "3"},
        ):
            assert client.put(url, headers={"x-user-id": USER},
                              json=save_request(dataset, changes=[change])).status_code == 422
        dataset.upload_type = "db"
        assert client.put(url, headers={"x-user-id": USER}, json=save_request(dataset)).status_code == 400
    publish.assert_not_called()


@pytest.mark.parametrize(("kind", "source_type", "valid", "invalid"), [
    ("decimal", "DECIMAL(5,2)", "123.40", "123.456"),
    ("decimal", "DOUBLE", "1e3", "NaN"),
    ("boolean", "BOOLEAN", "true", "yes"),
    ("date", "DATE", "2026-02-28", "2026-02-30"),
    ("datetime", "TIMESTAMP", "2026-11-28T10:30:00", "yesterday"),
    ("text", "VARCHAR", "00123", None),
])
def test_type_validation(kind, source_type, valid, invalid):
    from models.csv_models import CsvColumn
    from services.csv_service import value_error
    column = CsvColumn(id="c0", name="value", type=kind, source_type=source_type)
    assert value_error(valid, column) is None
    assert value_error("", column) is None
    if invalid is not None:
        assert value_error(invalid, column)


@pytest.mark.parametrize(("updated", "referenced", "raises", "deleted", "status"), [
    (True, None, False, False, None),
    (False, None, False, True, 409),
    (False, False, True, True, 503),
    (False, True, True, False, None),
    (False, RuntimeError("cannot confirm"), True, False, 503),
])
def test_publish_reconciles_commits(editor, updated, referenced, raises, deleted, status):
    from unittest.mock import MagicMock
    from fastapi import HTTPException
    from services.dataset_service import publish_csv_revision

    _, dataset, source = editor
    blob = MagicMock()
    storage = MagicMock()
    storage.__enter__.return_value.get_blob_client.return_value = blob
    with (
        patch("services.dataset_service.connect_azure_blob_storage", return_value=storage),
        patch("services.dataset_service.dataset_container", return_value="datasets"),
        patch("services.dataset_service.update_csv_metadata",
              side_effect=RuntimeError("commit lost") if raises else None, return_value=updated),
        patch("services.dataset_service.metadata_references_blob",
              side_effect=referenced if isinstance(referenced, Exception) else None, return_value=referenced),
    ):
        if status:
            with pytest.raises(HTTPException) as error:
                publish_csv_revision(dataset, source, "base")
            assert error.value.status_code == status
        else:
            publish_csv_revision(dataset, source, "base")
    assert blob.delete_blob.called == deleted


def test_sql_publication_uses_owner_and_revision(editor):
    from unittest.mock import MagicMock
    from db_helpers.db_metadata import update_csv_metadata

    _, dataset, _ = editor
    connection = MagicMock()
    connection.cursor.return_value.fetchone.return_value = (DATASET_ID,)
    with patch("db_helpers.db_metadata.connect_azure_sql", return_value=connection):
        assert update_csv_metadata(dataset, "base")
    query, params = connection.cursor.return_value.execute.call_args.args
    assert "AND user_id = %(user_id)s AND path = %(base_revision)s" in query
    assert params["base_revision"] == "base" and params["user_id"] == USER
    connection.commit.assert_called_once()
    connection.close.assert_called_once()


@pytest.mark.parametrize("include_unchanged_date", [False, True])
def test_save_preserves_untouched_non_iso_dates(editor, include_unchanged_date):
    client, dataset, source = editor
    source.write_text("Date,count\n13/08/2022,0\n14/08/2022,4\n")
    dataset.schema = {"source": {"Date": "DATE", "count": "BIGINT"}}
    changes = [{"row_index": 1, "column_id": "c1", "value": "5"}]
    if include_unchanged_date:
        changes.append({"row_index": 0, "column_id": "c0", "value": "13/08/2022"})
    published = []

    with patch("services.csv_service.publish_csv_revision",
               side_effect=lambda revision, path, base: published.append(path.read_text())):
        response = client.put(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER},
                              json=save_request(dataset, changes=changes))
    assert response.status_code == 200, response.text
    assert published == ["Date,count\n13/08/2022,0\n14/08/2022,5\n"]


def test_edit_date_validates_only_changed_cell(editor):
    client, dataset, source = editor
    source.write_text("Date,count\n13/08/2022,0\n14/08/2022,4\n")
    dataset.schema = {"source": {"Date": "DATE", "count": "BIGINT"}}
    changes = [{"row_index": 1, "column_id": "c0", "value": "invalid"}]
    with patch("services.csv_service.publish_csv_revision") as publish:
        response = client.put(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER},
                              json=save_request(dataset, changes=changes))
        assert response.status_code == 422
        assert response.json()["detail"]["errors"] == [{
            "row_index": 1, "column_id": "c0",
            "message": "Use a valid date in YYYY-MM-DD format.",
        }]
        publish.assert_not_called()

        changes[0]["value"] = "2022-08-15"
        response = client.put(f"/dataset/{DATASET_ID}/csv", headers={"x-user-id": USER},
                              json=save_request(dataset, changes=changes))
        assert response.status_code == 200, response.text
        publish.assert_called_once()
