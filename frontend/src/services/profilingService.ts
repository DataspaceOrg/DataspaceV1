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
};

export type ProfilingInput = {
  pipeline_id: string;
  dataset_id: string;
  foundry_file_id: string | null;
  profiling_context: ProfilingContext;
  profiling: Profiling | null;
}

export type ProfilingResponse = {
  pipeline_id: string;
  dataset_id: string;
  foundry_file_id: string;
  profiling: Profiling;
  dataset_profile: string; // Dataset profile is the actual .MD file for the agent. 
}

export async function runProfiling(profiling_input: ProfilingInput, file: File | null): Promise<ProfilingResponse> {

  const formData = new FormData();
  formData.append("input", JSON.stringify(profiling_input));

  // If foundry_file_id exists then the file has already been sent before, no need to send again.
  if (!profiling_input.foundry_file_id) {
    if (!file) {
      throw new Error("A dataset file is required.");
    }

    formData.append("file", file);
  }

  const response = await fetch(`${getAddress()}/profiling/run`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: formData,
  })

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }
  
  return response.json();
}