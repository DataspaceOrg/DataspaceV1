import {
  getAddress,
  getApiError,
  getAuthHeaders,
} from "./webService";
import type { DatasetContext } from "../components/Upload";


type ProfileResponse = {
  dataset_id: string;
  response: string;
};

export async function runProfiling(datasetContext: DatasetContext, file: File): Promise<ProfileResponse> {

  const formData = new FormData();

  formData.append( "dataset_context",
    JSON.stringify({
      dataset_id: datasetContext.datasetId,
      dataset_name: datasetContext.datasetName,
      profiling_context: datasetContext.profilingContext,
    }));
  formData.append("file", file);

  const response = await fetch(`${getAddress()}/profiling/run`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: formData
  })

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }
  
  return response.json();
}