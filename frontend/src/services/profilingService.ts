import {
  getAddress,
  getApiError,
  getAuthHeaders,
} from "./webService";

export type DatasetContext = {
  datasetId: string;
  datasetName: string;
}

export type ProfilingContext = {
  domain: string;
  goal: string;
  description: string;
};

export type ProfilingQuestion = {
  id: number;
  question: string;
  answer: string | null;
};

export type Profiling = {
  context: ProfilingContext;
  agent_summary: string | null;
  questions: ProfilingQuestion[];
  user_feedback: string | null;
  revised_summary: string | null;
  blob_path: string | null;
};

export async function runProfiling(datasetContext: DatasetContext, profilingContext: ProfilingContext, file: File): Promise<ProfileResponse> {

  const formData = new FormData();

  formData.append( "dataset_context",
    JSON.stringify({
      dataset_id: datasetContext.datasetId,
      dataset_name: datasetContext.datasetName,
      profiling_context: profilingContext,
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