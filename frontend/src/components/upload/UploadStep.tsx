import { useRef, useState, type DragEvent } from "react";
import { FiFileText, FiUploadCloud } from "react-icons/fi"
import { uploadDataset } from "../../services/datasetService";
import UploadLoading from "./UploadLoading";
import type { DatasetContext, ProfilingContext } from "../Upload";

type UploadStatus = "idle" | "uploading" | "success" | "error";

type UploadStepProps = {
  file: File | null,
  profilingContext: ProfilingContext;
  dataset: DatasetContext | null;
  setFile: (file: File | null) => void;
  setError: (message: string) => void;
  handleUploadSuccess: ( dataset: DatasetContext, skipPipeline: boolean) => void;
  updateProfilingContext: (field: keyof ProfilingContext, value: string) => void;
};

function UploadStep({ file, profilingContext, dataset, setFile, setError, handleUploadSuccess, updateProfilingContext }: UploadStepProps) {

  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [skipPipeline, setSkipPipeline] = useState(false);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const datasetAlreadyUploaded = !!dataset?.datasetId;


  // User clicks Input to Select a File from computer.
  function selectFile(selected: File | undefined) {
    if (!selected) return;

    if (!selected.name.toLowerCase().endsWith(".csv")) {
      setError("Please Select A CSV File");
      return;
    }

    if (selected.size === 0) {
      setError("Please select a file that contains data.");
      return;
    }

    setFile(selected);
    setError("");
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files.length !== 1) {
      setError("Please drop one CSV file at a time.");
      return;
    }

    selectFile(e.dataTransfer.files[0]);
  }

  async function handleUpload() {
    if (status === "uploading") return;

    if (!file) {
      setError("Please select a CSV file.");
      return;
    }
    setError("");
    setStatus("uploading");

    // Currently if the dataset has already been uploaded, and user returns to the UploadStep page then you'll move onto the profiling page again
    if (datasetAlreadyUploaded) {
      handleUploadSuccess({ ...dataset, profilingContext }, skipPipeline);
      return;
    }

    try {
      const dataset = await uploadDataset(file);
      console.log("Uploaded dataset:", dataset);
      
      // handleUploadSuccess sets the dataset information.
      setStatus("success");
      handleUploadSuccess({ datasetId: dataset.dataset_id, datasetName: file.name, profilingContext }, skipPipeline);

    } catch (error) {
      setError(error instanceof Error
      ? error.message : "Could not upload the dataset.",);
      setStatus("error");  
    }
  }
  if (status === "uploading") {
    return (
      <UploadLoading
        title="Uploading dataset"
        detail="Saving your dataset to Azure."
      />
    );
  }

  return (
      <div className="upload-window-body">
        <div className="upload-file-section">
          {/* On the Click of Btn for upload-file-selector the inputRef is run. */}
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            disabled={datasetAlreadyUploaded}
            onChange={(event) => {
              selectFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />

          <div
            className={`dropzone upload-dropzone ${
              isDragging ? "is-dragging" : ""
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
              setIsDragging(true);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null,)
              ) { setIsDragging(false); }
            }}
            onDrop={handleDrop}
          >
            <button
            type="button"
            className="upload-file-selector"
            aria-describedby="upload-file-help"
            disabled={datasetAlreadyUploaded}
            onClick={() => inputRef.current?.click()}
            >
              {file ? (
                // If the File is Uploaded, Show File Information.
                <>
                  <FiFileText
                    className="upload-file-icon"
                    aria-hidden="true"
                  />
                  <span className="upload-selected-name">
                    <strong>{file.name}</strong>
                    <span className="upload-badge">CSV</span>
                  </span>
                  <span className="upload-muted">
                    {(file.size / 1024).toLocaleString(undefined, {
                      maximumFractionDigits: 1,
                    })}{" "}
                    KB
                  </span>
                  <span className="upload-browse">Choose another file</span>
                </>
              ) : (
                // If File is not Uploaded Tell user to add Dataset.
                <>
                  <FiUploadCloud
                    className="upload-file-icon"
                    aria-hidden="true"
                  />
                  <strong>Drag and drop your dataset</strong>
                  <span>
                    or <span className="upload-browse">browse files</span>
                  </span>
                </>
              )}
            </button>
            {/* Remove File */}
            {file && (
              <button
                type="button"
                className="button upload-remove"
                disabled={datasetAlreadyUploaded}
                onClick={() => {
                  setFile(null);
                  setError("");
                }}
              > Remove File
              </button>
            )}         
          </div>
        </div>
        {/* Right section for For Adding Information. */}
        <div className="upload-details">
          <h2>Dataset information</h2>

          <label className="upload-field">
            <span>Domain (optional)</span>
            <input
              type="text"
              maxLength={100}
              value={profilingContext.domain}
              placeholder="For example, financial or construction"
              onChange={(event) =>
                updateProfilingContext("domain", event.target.value)
              }
            />
          </label>

          <label className="upload-field">
            <span>Goal (optional)</span>
            <input
              type="text"
              maxLength={250}
              value={profilingContext.goal}
              placeholder="What would you like to understand?"
              onChange={(event) =>
                updateProfilingContext("goal", event.target.value)
              }
            />
          </label>

          <label className="upload-field">
            <span>Description (optional)</span>
            <textarea
              rows={5}
              maxLength={4000}
              value={profilingContext.description}
              placeholder="Describe the source, time period, and what the data represents."
              onChange={(event) =>
                updateProfilingContext("description", event.target.value)
              }
            />
          </label>
          <div className="upload-actions">
            <button
              type="button"
              className="button secondary"
              onClick={handleUpload}
              disabled={!file || status === "uploading" || status === "success"}
            >
              {status === "uploading" ? "Uploading…" : status === "success" ? "Dataset uploaded" : "Upload dataset"}
            </button>
            <label className="upload-pipeline-option">
              <input
                type="checkbox"
                checked={skipPipeline}
                onChange={(event) => setSkipPipeline(event.target.checked)}
              />
              <span>Skip pipeline steps</span>
            </label>
          </div>
        </div>
      </div>
  )
}

export default UploadStep;