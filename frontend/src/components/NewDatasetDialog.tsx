import { useEffect, useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { FiCheck, FiFileText, FiUploadCloud, FiX } from "react-icons/fi";
import {
  fetchDatasetById,
  uploadDataset,
  type Dataset,
} from "../services/dbServices";
import "../styles/NewDatasetDialog.css";

type NewDatasetDialogProps = {
  onClose: () => void;
};

const steps = ["Choose CSV", "Upload", "Review"];

function NewDatasetDialog({ onClose }: NewDatasetDialogProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [savedDataset, setSavedDataset] = useState<Dataset | null>(null);
  const [uploadedDatasetId, setUploadedDatasetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isUploading) onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isUploading, onClose]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0] ?? null;
    if (selectedFile && !selectedFile.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setError("Choose a CSV file to continue.");
      return;
    }
    setError(null);
    setFile(selectedFile);
  }

  async function handleUpload() {
    if (!file || isUploading) return;

    setStep(1);
    setIsUploading(true);
    setProgress(0);
    setError(null);

    try {
      let datasetId = uploadedDatasetId;
      if (!datasetId) {
        const upload = await uploadDataset(file, setProgress);
        datasetId = upload.dataset_id;
        setUploadedDatasetId(datasetId);
        setProgress(100);
      }

      if (!datasetId) {
        throw new Error("Upload completed without returning a dataset ID.");
      }

      const dataset = await fetchDatasetById(datasetId);
      setSavedDataset(dataset);
      setStep(2);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "The dataset could not be uploaded. Please try again.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  function openWorkspace() {
    if (!savedDataset) return;
    onClose();
    navigate(`/dataset/${savedDataset.dataset_id}`);
  }

  const schemaEntries = Object.entries(savedDataset?.schema ?? {});
  const columnCount = schemaEntries.reduce(
    (total, [, columns]) => total + Object.keys(columns).length,
    0,
  );

  return (
    <div
      className="new-dataset-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isUploading) onClose();
      }}
    >
      <section
        className="new-dataset-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-dataset-title"
      >
        <header className="new-dataset-header">
          <div>
            <p className="new-dataset-eyebrow">Dataset setup</p>
            <h2 id="new-dataset-title">Add a new dataset</h2>
          </div>
          <button
            type="button"
            className="new-dataset-close"
            onClick={onClose}
            disabled={isUploading}
            aria-label="Close dialog"
            title="Close"
          >
            <FiX aria-hidden="true" />
          </button>
        </header>

        <ol className="new-dataset-steps" aria-label="Upload progress">
          {steps.map((label, index) => (
            <li
              className={
                index < step
                  ? "new-dataset-step is-complete"
                  : index === step
                    ? "new-dataset-step is-current"
                    : "new-dataset-step"
              }
              key={label}
              aria-current={index === step ? "step" : undefined}
            >
              <span className="new-dataset-step-marker">
                {index < step ? <FiCheck aria-hidden="true" /> : index + 1}
              </span>
              <span className="new-dataset-step-label">{label}</span>
            </li>
          ))}
        </ol>

        <div className="new-dataset-content">
          {step === 0 && (
            <div className="new-dataset-stage">
              <div className="new-dataset-stage-heading">
                <span className="new-dataset-stage-icon">
                  <FiUploadCloud aria-hidden="true" />
                </span>
                <div>
                  <h3>Choose a CSV file</h3>
                  <p>Your file will be saved to your private dataset workspace.</p>
                </div>
              </div>

              <label className="new-dataset-dropzone">
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                />
                <FiFileText aria-hidden="true" />
                <span>{file ? "Choose a different file" : "Browse files"}</span>
                <small>CSV files only</small>
              </label>

              {file && (
                <div className="new-dataset-file" aria-live="polite">
                  <span className="new-dataset-file-icon">
                    <FiFileText aria-hidden="true" />
                  </span>
                  <span className="new-dataset-file-details">
                    <strong>{file.name}</strong>
                    <small>{(file.size / (1024 * 1024)).toFixed(2)} MB</small>
                  </span>
                  <FiCheck className="new-dataset-file-check" aria-label="Selected" />
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="new-dataset-stage new-dataset-upload-stage" aria-live="polite">
              <span className="new-dataset-upload-icon">
                {error ? <FiFileText aria-hidden="true" /> : <FiUploadCloud aria-hidden="true" />}
              </span>
              <h3>{error ? "Upload needs attention" : "Saving your dataset"}</h3>
              <p>
                {error
                  ? uploadedDatasetId
                    ? "The upload finished, but its saved record could not be loaded. Check the connection and retry."
                    : "The upload did not finish. Check the connection and try again."
                  : `Uploading ${file?.name ?? "your CSV"} and saving its dataset record.`}
              </p>
              <div
                className="new-dataset-progress-track"
                role="progressbar"
                aria-label="Upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >
                <span style={{ width: `${progress}%` }} />
              </div>
              <div className="new-dataset-progress-meta">
                <span>{error ? "Upload incomplete" : isUploading ? "Uploading" : "Ready to retry"}</span>
                <strong>{progress}%</strong>
              </div>
            </div>
          )}

          {step === 2 && savedDataset && (
            <div className="new-dataset-stage">
              <div className="new-dataset-success-heading">
                <span className="new-dataset-success-icon">
                  <FiCheck aria-hidden="true" />
                </span>
                <div>
                  <h3>Dataset saved</h3>
                  <p>Review the saved record before opening its workspace.</p>
                </div>
              </div>

              <dl className="new-dataset-review-grid">
                <div>
                  <dt>File</dt>
                  <dd>{savedDataset.name || file?.name}</dd>
                </div>
                <div>
                  <dt>Format</dt>
                  <dd>{savedDataset.upload_type.toUpperCase()}</dd>
                </div>
                <div>
                  <dt>Tables</dt>
                  <dd>{savedDataset.tables.length}</dd>
                </div>
                <div>
                  <dt>Columns saved</dt>
                  <dd>{columnCount}</dd>
                </div>
              </dl>

              <div className="new-dataset-review-schema">
                <p>Saved structure</p>
                {schemaEntries.length > 0 ? (
                  <ul>
                    {schemaEntries.map(([tableName, columns]) => (
                      <li key={tableName}>
                        <strong>{tableName}</strong>
                        <span>{Object.keys(columns).join(", ") || "No columns returned"}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="new-dataset-empty-schema">
                    No schema details were returned yet. Continue to the workspace to start exploring.
                  </span>
                )}
              </div>
            </div>
          )}

          {error && <p className="new-dataset-error" role="alert">{error}</p>}
        </div>

        <footer className="new-dataset-footer">
          {step === 0 && (
            <>
              <button type="button" className="new-dataset-secondary" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="new-dataset-primary"
                onClick={handleUpload}
                disabled={!file}
              >
                Upload CSV <span aria-hidden="true">&#8594;</span>
              </button>
            </>
          )}
          {step === 1 && (
            <>
              {!isUploading && (
                <button type="button" className="new-dataset-secondary" onClick={() => setStep(0)}>
                  Back
                </button>
              )}
              {error && (
                  <button type="button" className="new-dataset-primary" onClick={handleUpload}>
                  Retry
                </button>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <button type="button" className="new-dataset-secondary" onClick={onClose}>
                Close
              </button>
              <button type="button" className="new-dataset-primary" onClick={openWorkspace}>
                Open workspace <span aria-hidden="true">&#8594;</span>
              </button>
            </>
          )}
        </footer>
      </section>
    </div>
  );
}

export default NewDatasetDialog;
