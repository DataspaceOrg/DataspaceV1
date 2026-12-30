import json
from uuid import UUID
from connection import connect_azure_sql
from datetime import timezone
from models.agent_pipeline_models import AgentPipeline
from services.helpers import serialize_json, deserialize_json


def create_pipeline(dataset_id: UUID, user_id: UUID) -> AgentPipeline:

    conn = connect_azure_sql()
    query = """
    INSERT INTO dbo.AgentPipeline (user_id, dataset_id, name, step)
    OUTPUT
        INSERTED.id,
        INSERTED.user_id,
        INSERTED.dataset_id,
        INSERTED.foundry_file_id,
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
            foundry_file_id=row.foundry_file_id,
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


def update_pipeline(agent_pipeline: AgentPipeline, user_id: UUID) -> AgentPipeline:
    conn = connect_azure_sql()

    query = """
    UPDATE dbo.AgentPipeline
    SET
        foundry_file_id = COALESCE(%(foundry_file_id)s, foundry_file_id),
        step = %(step)s,
        [Statistics] = COALESCE(%(statistics)s, [Statistics]),
        Profiling = COALESCE(%(profiling)s, Profiling),
        Analysis = COALESCE(%(analysis)s, Analysis),
        Execution = COALESCE(%(execution)s, Execution),
        Summary = COALESCE(%(summary)s, Summary),
        updated_at = SYSUTCDATETIME()
    OUTPUT
        INSERTED.id,
        INSERTED.user_id,
        INSERTED.dataset_id,
        INSERTED.session_id,
        INSERTED.name AS dataset_name,
        INSERTED.step,
        INSERTED.[Statistics] AS statistics,
        INSERTED.Profiling AS profiling,
        INSERTED.Analysis AS analysis,
        INSERTED.Execution AS execution,
        INSERTED.Summary AS summary,
        INSERTED.created_at,
        INSERTED.updated_at   
    WHERE id = %(pipeline_id)s
        AND user_id = %(user_id)s
        AND dataset_id = %(dataset_id)s
    """

    parameters = {
        "pipeline_id": agent_pipeline.id,
        "user_id": user_id,
        "dataset_id": agent_pipeline.dataset_id,
        "foundry_file_id": agent_pipeline.foundry_file_id,
        "step": agent_pipeline.step,
        "statistics": serialize_json(agent_pipeline.statistics),
        "profiling": serialize_json(agent_pipeline.profiling),
        "analysis": serialize_json(agent_pipeline.analysis),
        "execution": serialize_json(agent_pipeline.execution),
        "summary": serialize_json(agent_pipeline.summary),
    }
    try:
        cursor = conn.cursor()
        cursor.execute(query, parameters)
        row = cursor.fetchone()

        if row is None:
            raise LookupError("Pipeline not found.")

        updated_pipeline = AgentPipeline(
            id=row.id,
            user_id=row.user_id,
            dataset_id=row.dataset_id,
            session_id=row.session_id,
            dataset_name=row.dataset_name,
            foundry_file_id=row.foundry_file_id,
            step=row.step,
            statistics=deserialize_json(row.statistics),
            profiling=deserialize_json(row.profiling),
            analysis=deserialize_json(row.analysis),
            execution=deserialize_json(row.execution),
            summary=deserialize_json(row.summary),
            created_at=row.created_at.replace(
                tzinfo=timezone.utc
            ),
            updated_at=row.updated_at.replace(
                tzinfo=timezone.utc
            ),
        )
        return updated_pipeline

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()
