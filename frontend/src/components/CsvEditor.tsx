import { useEffect, useMemo, useRef, useState } from "react";
import { AgGridReact } from "ag-grid-react";
import type { CellEditRequestEvent, ColDef, Theme } from "ag-grid-community";
import type { Dataset } from "../services/api";
import {
  CsvApiError, csvValueError, fetchCsvPage, saveCsvCells,
  type CellChange, type CellError, type CsvPage, type CsvRow,
} from "../services/csvApi";

type DraftCell = CellChange & { original: string };
type Props = {
  datasetId: string;
  theme: Theme;
  onPendingChange: (pending: boolean) => void;
  onSavingChange: (saving: boolean) => void;
  onSaved: (dataset: Dataset) => void;
  onDiscard: () => void;
};

const cellKey = (row: number, column: string) => `${row}:${column}`;

export default function CsvEditor({ datasetId, theme, onPendingChange, onSavingChange, onSaved, onDiscard }: Props) {
  const grid = useRef<AgGridReact<CsvRow>>(null);
  const draftRef = useRef<Record<string, DraftCell>>({});
  const revision = useRef<string | null>(null);
  const [draft, setDraft] = useState<Record<string, DraftCell>>({});
  const [data, setData] = useState<CsvPage | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingCell, setEditingCell] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<CellError[]>([]);
  const [reloadRequired, setReloadRequired] = useState(false);

  const dirty = Object.keys(draft).length > 0;
  useEffect(() => {
    onPendingChange(dirty || editingCell);
  }, [dirty, editingCell, onPendingChange]);

  useEffect(() => {
    const controller = new AbortController();
    fetchCsvPage(datasetId, page * 100, revision.current, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        revision.current = result.revision;
        setData(result);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setMessage(error instanceof Error ? error.message : "Could not load the CSV.");
        if (error instanceof CsvApiError && error.status === 409) setReloadRequired(true);
        setData(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [datasetId, page]);

  const errors = useMemo(() => {
    const result = new Map(serverErrors.map((error) => [cellKey(error.row_index, error.column_id), error]));
    for (const change of Object.values(draft)) {
      const column = data?.columns.find((item) => item.id === change.column_id);
      const error = column ? csvValueError(change.value, column) : null;
      if (error) result.set(cellKey(change.row_index, change.column_id), { ...change, message: error });
    }
    return result;
  }, [draft, data, serverErrors]);

  const rows = useMemo(() => data?.rows.map((row) => {
    const values = { ...row.values };
    for (const column of data.columns) {
      const cell = draft[cellKey(row.index, column.id)];
      if (cell) values[column.id] = cell.value;
    }
    return { ...row, values };
  }) ?? [], [data, draft]);

  const columns = useMemo<ColDef<CsvRow>[]>(() => (data?.columns ?? []).map((column) => ({
    colId: column.id,
    headerName: `${column.name} (${column.type})`,
    valueGetter: ({ data: row }) => row?.values[column.id] ?? "",
    cellDataType: false,
    editable: !saving && !loading && !reloadRequired,
    cellEditor: "agLargeTextCellEditor",
    cellEditorPopup: true,
    cellEditorParams: { maxLength: 2147483647 },
    sortable: false,
    filter: false,
    cellClassRules: {
      "csv-cell-changed": ({ data: row }) => !!row && !!draft[cellKey(row.index, column.id)],
      "csv-cell-invalid": ({ data: row }) => !!row && errors.has(cellKey(row.index, column.id)),
    },
    tooltipValueGetter: ({ data: row }) => row ? errors.get(cellKey(row.index, column.id))?.message ?? "" : "",
  })), [data?.columns, saving, loading, reloadRequired, draft, errors]);

  function editCell(event: CellEditRequestEvent<CsvRow>) {
    if (!event.data) return;
    const column = event.column.getColId();
    const index = event.data.index;
    const key = cellKey(index, column);
    const original = draftRef.current[key]?.original ?? event.data.values[column];
    const value = String(event.newValue ?? "");
    const updated = { ...draftRef.current };
    if (value === original) delete updated[key];
    else updated[key] = { row_index: index, column_id: column, value, original };
    draftRef.current = updated;
    setDraft(updated);
    setServerErrors((current) => current.filter((error) => cellKey(error.row_index, error.column_id) !== key));
    setMessage(null);
  }

  function goToPage(nextPage: number) {
    grid.current?.api.stopEditing();
    setLoading(true);
    setMessage(null);
    setPage(nextPage);
  }

  async function save() {
    grid.current?.api.stopEditing();
    const changes = Object.values(draftRef.current).map(({ row_index, column_id, value }) => ({
      row_index, column_id, value,
    }));
    if (!revision.current || !changes.length) return;
    const invalid = changes.some((change) => {
      const column = data?.columns.find((item) => item.id === change.column_id);
      return column && csvValueError(change.value, column);
    });
    if (invalid) return;

    setSaving(true);
    onSavingChange(true);
    setMessage(null);
    setServerErrors([]);
    try {
      const result = await saveCsvCells(datasetId, revision.current, changes);
      onPendingChange(false);
      onSaved(result.dataset);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the CSV.");
      if (error instanceof CsvApiError) {
        setServerErrors(error.errors);
        if (error.status === 409 || error.code === "save_unconfirmed") setReloadRequired(true);
      }
    } finally {
      setSaving(false);
      onSavingChange(false);
    }
  }

  function discard() {
    grid.current?.api.stopEditing(true);
    if ((dirty || editingCell) && !window.confirm("Discard your unsaved CSV changes?")) return;
    onPendingChange(false);
    onDiscard();
  }

  return (
    <div className="csv-editor">
      <div className="csv-editor-toolbar">
        <button type="button" className="dataset-button dataset-button-primary" onClick={save}
          disabled={saving || loading || reloadRequired || (!dirty && !editingCell) || (errors.size > 0 && !editingCell)}>
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button type="button" className="dataset-button" disabled={saving} onClick={discard}>Discard changes</button>
        <span role="status">{dirty ? `${Object.keys(draft).length} unsaved cell changes` : "Double-click a cell to edit"}</span>
      </div>
      <p className="csv-editor-help">Use Enter to finish a cell and Shift+Enter for a new line. Empty cells are allowed.</p>
      {message && <p role="alert">{message}</p>}
      {reloadRequired && <p role="alert">Discard changes to reload the latest saved dataset.</p>}
      {errors.size > 0 && (
        <ul className="csv-errors" aria-label="Cell errors">
          {[...errors.values()].map((error) => (
            <li key={cellKey(error.row_index, error.column_id)}>
              <button type="button" disabled={saving || loading} onClick={() => {
                const targetPage = Math.floor(error.row_index / 100);
                if (targetPage !== page) goToPage(targetPage);
                else grid.current?.api.ensureIndexVisible(error.row_index % 100);
              }}>
                Row {error.row_index + 1}, {data?.columns.find((item) => item.id === error.column_id)?.name ?? error.column_id}
              </button>
              {" · "}{error.message}
            </li>
          ))}
        </ul>
      )}
      <div className="dataset-ag-grid" aria-busy={loading || saving}>
        <AgGridReact<CsvRow> ref={grid} theme={theme} rowData={rows} columnDefs={columns}
          getRowId={({ data: row }) => String(row.index)}
          loading={loading} readOnlyEdit stopEditingWhenCellsLoseFocus
          onCellEditRequest={editCell}
          onCellEditingStarted={() => setEditingCell(true)}
          onCellEditingStopped={() => setEditingCell(false)}
        />
      </div>
      <div className="dataset-pagination">
        <button type="button" className="dataset-button" disabled={page === 0 || loading || saving || reloadRequired}
          onClick={() => goToPage(page - 1)}>Previous</button>
        <span aria-live="polite">
          {loading ? "Loading rows…" : data ? `Page ${page + 1} of ${Math.max(1, Math.ceil(data.total_rows / 100))} · ${data.total_rows} rows` : "Rows unavailable"}
        </span>
        <button type="button" className="dataset-button"
          disabled={loading || saving || reloadRequired || !data || (page + 1) * 100 >= data.total_rows}
          onClick={() => goToPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
