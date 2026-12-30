import { getApiError, getAuthHeaders } from "./webService";

const API_BASE = "http://localhost:8000";

/* Defined Constants for the API */
export type UploadType =
  | "csv"
  | "json"
  | "jsonl"
  | "sqlite"
  | "sql_dump"
  | "sql"
  | "db"
  | "unknown";

export type Dataset = {
  dataset_id: string;
  upload_type: UploadType;
  raw_byte_size: number;
  dataset_path: string;
  tables: string[];
  schema: Record<string, Record<string, string>>;
};

type UploadResponse = {
  dataset_id: string;
  container: string;
  blob_name: string;
  upload_type: UploadType;
};

export function getUserId(): string {
  const userId = localStorage.getItem("dataspace_user_id");

  if (!userId) {
    throw new Error("User is not logged in.");
  }
  return userId;
}

export async function uploadDataset(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE}/db/upload`, {
    method: "POST",
    headers: getAuthHeaders(),
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await getApiError(response));
  }

  const data = (await response.json()) as UploadResponse;
  console.log("UPLOADED, ", data);
  return data;
}

export async function fetchDatasets(): Promise<Dataset[]> {
  // Currently ste to local backend.
  const response = await fetch(`${API_BASE}/db/datasets`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch datasets: ${response.statusText}`);
  }

  const data = await response.json();
  //loop through the datasets in json and log the dataset_id and upload_type
  return data;
}

export async function fetchDatasetById(dataset_id: string): Promise<Dataset> {
  const response = await fetch(`${API_BASE}/db/dataset/${dataset_id}`, {
    headers: getAuthHeaders(),
  });
  // const response = await fetch(`${API_BASE}/db/dataset/${encodeURIComponent(dataset_id)}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch dataset: ${response.statusText}`);
  }

  const data = await response.json();
  return data;
}

export async function downloadDataset(dataset_id: string): Promise<Blob> {
  const response = await fetch(
    `${API_BASE}/db/dataset/${dataset_id}/download`,
    {
      headers: getAuthHeaders(),
    },
  );
  // const response = await fetch(`${API_BASE}/db/dataset/${encodeURIComponent(dataset_id)}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch dataset: ${response.statusText}`);
  }

  return response.blob();
}

export async function deleteDataset(dataset_id: string): Promise<Dataset> {
  const response = await fetch(`${API_BASE}/db/dataset/${dataset_id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });
  // const response = await fetch(`${API_BASE}/db/dataset/${encodeURIComponent(dataset_id)}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch dataset: ${response.statusText}`);
  }

  const data = await response.json();
  return data;
}

// Fix update dataset
export async function updateDataset(dataset_id: string): Promise<Dataset> {
  const response = await fetch(`${API_BASE}/db/dataset/${dataset_id}`, {
    method: "PATCH",
    headers: getAuthHeaders(),
    body: JSON.stringify({ metadata: "something" }),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch dataset: ${response.statusText}`);
  }

  const data = await response.json();
  return data;
}
