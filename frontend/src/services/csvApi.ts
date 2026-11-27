import { type Dataset } from "./api";
import { getAddress } from "./webService";

export type CsvColumn = {
  id: string;
  name: string;
  type: "text" | "integer" | "decimal" | "boolean" | "date" | "datetime";
  source_type: string;
};

export type CsvRow = { index: number; values: Record<string, string> };

export type CsvPage = {
  revision: string;
  columns: CsvColumn[];
  rows: CsvRow[];
  total_rows: number;
  num_rows: number;
  offset: number;
};

export type CellChange = { row_index: number; column_id: string; value: string };
export type CellError = { row_index: number; column_id: string; message: string };

export class CsvApiError extends Error {
  status: number;
  code?: string;
  errors: CellError[];

  constructor(message: string, status: number, code?: string, errors: CellError[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

async function csvRequest<T>(datasetId: string, options: RequestInit, query = ""): Promise<T> {
  const userId = localStorage.getItem("dataspace_user_id");
  if (!userId) throw new CsvApiError("Log in to edit this dataset.", 401);
  const response = await fetch(`${getAddress()}/dataset/${datasetId}/csv${query}`, {
    ...options,
    headers: { "x-user-id": userId, "Content-Type": "application/json" },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    throw new CsvApiError(
      typeof detail === "string" ? detail : detail?.message ?? "Could not complete the CSV request.",
      response.status, detail?.code, Array.isArray(detail?.errors) ? detail.errors : [],
    );
  }
  return response.json();
}

export function fetchCsvPage(datasetId: string, offset: number, revision: string | null, signal: AbortSignal) {
  const query = new URLSearchParams({ offset: String(offset), num_rows: "100" });
  if (revision) query.set("revision", revision);
  return csvRequest<CsvPage>(datasetId, { signal }, `?${query}`);
}

export async function saveCsvCells(datasetId: string, revision: string, changes: CellChange[]) {
  try {
    return await csvRequest<{ dataset: Dataset; revision: string }>(datasetId, {
      method: "PUT", body: JSON.stringify({ base_revision: revision, changes }),
    });
  } catch (error) {
    if (error instanceof CsvApiError) throw error;
    // The server may have committed before the response connection was lost.
    throw new CsvApiError("Could not confirm the save. Discard this draft and reload before retrying.", 0, "save_unconfirmed");
  }
}

const integerBits: Record<string, number> = {
  TINYINT: 8, SMALLINT: 16, INTEGER: 32, INT: 32, BIGINT: 64, HUGEINT: 128,
  UTINYINT: 8, USMALLINT: 16, UINTEGER: 32, UBIGINT: 64, UHUGEINT: 128,
};

export function csvValueError(value: string, column: CsvColumn): string | null {
  if (value === "" || column.type === "text") return null;
  switch (column.type) {
    case "integer": {
      if (!/^[+-]?[0-9]+$/.test(value)) return "Enter a whole number.";
      const bits = BigInt(integerBits[column.source_type.toUpperCase()] ?? 64);
      const unsigned = column.source_type.toUpperCase().startsWith("U");
      const minimum = unsigned ? 0n : -(2n ** (bits - 1n));
      const maximum = 2n ** (unsigned ? bits : bits - 1n) - 1n;
      const number = BigInt(value);
      return number < minimum || number > maximum ? `Value is outside the ${column.source_type} range.` : null;
    }
    case "decimal":
      return /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(value) && Number.isFinite(Number(value))
        ? null : "Enter a finite decimal number.";
    case "boolean":
      return value === "true" || value === "false" ? null : "Enter true or false.";
    case "date": {
      const parsed = new Date(`${value}T00:00:00Z`);
      return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) &&
        !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
        ? null : "Use a valid date in YYYY-MM-DD format.";
    }
    case "datetime":
      return /^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}/.test(value) && !Number.isNaN(Date.parse(value))
        ? null : "Use a valid ISO date and time.";
  }
}
