from fastapi import UploadFile
from agents.profile_azure_test import InsightAgentAzure
from models.profiling_models import ProfileResponse


def profile_dataset(dataset_id: str, file: UploadFile) -> ProfileResponse:
    profiling_agent = InsightAgentAzure()

    # From the Insight agent upload the file, retrieve the file ID
    # Run the agent alongside the existing agetn version.

    # From the result return it back to the frontend.

    # Parse the response.
