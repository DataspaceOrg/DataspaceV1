import json
from uuid import UUID
from connection import connect_azure_sql

from models.agent_pipeline_models import AgentPipeline


def create_pipeline(dataset_id: UUID, user_id: UUID) -> AgentPipeline:

    conn = connect_azure_sql()
    query = """
    INSERT INTO dbo.AgentPipeline (user_id, dataset_id, name, step)
    OUTPUT
        INSERTED.id,
        INSERTED.user_id,
        INSERTED.dataset_id,
        INSERTED.name AS dataset_name,
        INSERTED.step,
        INSERTED.created_at,
        INSERTED.updated_at
    SELECT
        d.user_id,
        d.id,
        d.name,
        2
    FROM dbo.Dataset AS d
    WHERE d.id = %(dataset_id)s
        AND d.user_id = %(user_id)s
    """

    parameters = {
        "user_id": user_id,
        "dataset_id": dataset_id,
    }

    try:
        cursor = conn.cursor()
        cursor.execute(query, parameters)
        row = cursor.fetchone()

        if row is None:
            raise LookupError("Dataset not found.")

        created_pipeline = AgentPipeline(
            id=row.id,
            user_id=row.user_id,
            dataset_id=row.dataset_id,
            dataset_name=row.dataset_name,
            step=row.step,
            created_at=row.created_at.replace(
                tzinfo=timezone.utc
            ),
            updated_at=row.updated_at.replace(
                tzinfo=timezone.utc
            ),
        )

        conn.commit()
        return created_pipeline

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()
