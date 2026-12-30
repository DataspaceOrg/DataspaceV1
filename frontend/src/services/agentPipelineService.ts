import {
  getAddress,
  getApiError,
  getAuthHeaders,
} from "./webService";
import type { Profiling } from "./profilingService";

export type AgentPipeline = {
  id: string;
  user_id: string;
  dataset_id: string;
  session_id: string | null;
  foundry_file_id: string | null;
  dataset_name: string | null;
  step: number;
  statistics: Record<string, unknown> | null;
  profiling: Profiling | null;
  analysis: Record<string, unknown> | null;
  execution: Record<string, unknown> | null;
  summary: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export async function createAgentPipeline(dataset_id: string): Promise<AgentPipeline> {

  const response = await fetch(
    `${getAddress()}/pipeline/create?dataset_id=${dataset_id}`,
    {
      method: "POST",
      headers: getAuthHeaders(),
    });

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  return response.json();
}

export async function updateAgentPipeline(agent_pipeline: AgentPipeline): Promise<AgentPipeline> {

  const response = await fetch(
    `${getAddress()}/pipeline/update`,
    {
      method: "POST",
      headers: {
        ...getAuthHeaders(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(agent_pipeline),
    },
  );

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  return response.json();
}