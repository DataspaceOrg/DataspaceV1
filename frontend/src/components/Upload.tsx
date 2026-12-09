import { useRef, useState, type DragEvent } from "react";
import {
  FiArrowLeft,
  FiDatabase,
  FiFileText,
  FiFolder,
  FiUploadCloud,
} from "react-icons/fi";
import "../styles/Upload.css";
import { uploadDataset } from "../services/datasetService";

type UploadStatus = "idle" | "uploading" | "success" | "error";

function Upload() {
  // Either going to be a file, or it will be null, no file.
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [visibleScreen, setVisibleScreen] = useState<"uploadSelection" | "uploadScreen">("uploadSelection");
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [skipPipeline, setSkipPipeline] = useState(false);

  const [context, setContext] = useState({
    domain: "",
    goal: "",
    description: "",
  })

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

  // User Performs drag and drop of file into the site.
  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);

    if (e.dataTransfer.files.length !== 1) {
      setError("Please drop one CSV file at a time.");
      return;
    }
    selectFile(e.dataTransfer.files[0]);
  }

  // Revamp function.
  function updateContext(
    field: keyof typeof context,
    value: string,
  ) {
    setContext((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function runProfilingAgent() {
    // The profiling agent will take in the File which is currently inside of the cache'd use state.
    // It will upload it to the endpoint for Profiling Service, It will return what the model believes the dataset is about
    // And return a couple questions regarding the goal.

    
  }

  async function handleUpload() {
    if (status === "uploading") return;

    if (!file) {
      setError("Please select a CSV file.");
      return;
    }
    setError("");
    setStatus("uploading");

    try {

      // 
      // const response = await axios.post(
      //   "http://localhost:8000/db/upload_db",
      //   formData,
      //   {
      //     headers: {
      //       "x-user-id": localStorage.getItem("dataspace_user_id") ?? "",
      //       "Authorization": `Bearer ${localStorage.getItem("dataspace_token")}`
      //     },
      //     onUploadProgress: (event) => {
      //       if (event.total) {
      //         setUploadProgress(Math.round((event.loaded / event.total) * 100));
      //       }
      //     },
      //   },
      // );

      // TODO: For Dataset Upload use the current header in the system. 
      const dataset = await uploadDataset(file);
      console.log("Uploaded dataset:", dataset);

      // If We continue with the pipeline steps then use the function for running each step of the pipeline.
      setStatus("success");

    } catch (error) {
      setError(error instanceof Error
      ? error.message : "Could not upload the dataset.",);
      setStatus("error");  
    }
  }

  return <div className="upload-page"> {
    visibleScreen === "uploadSelection" ? (
      <>
        <header className="upload-heading">
          <h1>Add to Dataspace</h1>
          <p>Choose how you want to organize your data.</p>
        </header>

        {/* Upload Selection Screen for Individual Dataset Or adding a Workspace */}
        <div className="upload-choices">
          <button
            type="button"
            className="panel upload-choice"
            onClick={() => setVisibleScreen("uploadScreen")}
          >
            <FiDatabase aria-hidden="true" />
            <strong>Upload a dataset</strong>
            <span>
              Upload a CSV file and add context for your analysis.
            </span>
          </button>

          <button
            type="button"
            className="panel upload-choice"
            disabled
          >
            <FiFolder aria-hidden="true" />
            <strong>Create a workspace</strong>
            <span>Organize related datasets in one place.</span>
            <span className="upload-badge">Coming soon</span>
          </button>
        </div>
      </>
    ) : 
    <section className="panel upload-window" aria-labelledby="upload-title">
      {/* Upload Page for Uploading a Dataset to Blob storage and creating Dataset metadata. */}
      <header className="upload-window-header">
        <div>
          <h1 id="upload-title">Upload a dataset</h1>
          <p>Select your file and tell us about the data.</p>       
        </div>

        <button
          type="button"
          className="button secondary"
          onClick={() => setVisibleScreen("uploadSelection")}     
        >
          <FiArrowLeft aria-hidden="true" />
          Return 
        </button>
      </header>

      {/* Errors shown at the top. */}
      {error && (
        <div className="upload-error">
          <p className="feedback error" role="alert">
            {error}
          </p>
        </div>
      )}

      <div className="upload-progress">
        <div className="upload-progress-heading">
          <label htmlFor="dataset-upload-progress">
            Upload a dataset
          </label>
          <span>Step 1 of 5</span>
        </div>

        <progress
          id="dataset-upload-progress"
          value={1}
          max={5}
        >
          Step 1 of 5
        </progress>
      </div>

      <div className="upload-window-body">
        <div className="upload-file-section">
          {/* On the Click of Btn for upload-file-selector the inputRef is run. */}
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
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
              value={context.domain}
              placeholder="For example, financial or construction"
              onChange={(event) =>
                updateContext("domain", event.target.value)
              }
            />
          </label>

          <label className="upload-field">
            <span>Goal (optional)</span>
            <input
              type="text"
              maxLength={250}
              value={context.goal}
              placeholder="What would you like to understand?"
              onChange={(event) =>
                updateContext("goal", event.target.value)
              }
            />
          </label>

          <label className="upload-field">
            <span>Description (optional)</span>
            <textarea
              rows={5}
              maxLength={4000}
              value={context.description}
              placeholder="Describe the source, time period, and what the data represents."
              onChange={(event) =>
                updateContext("description", event.target.value)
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

    </section>
  }
  </div>;
}

export default Upload;
