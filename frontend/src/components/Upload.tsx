import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft } from "react-icons/fi";
import UploadSelection from "./upload/UploadSelection";
import UploadStep from "./upload/UploadStep";

import "../styles/Upload.css";

function Upload() {
  const navigate = useNavigate();
  const [screen, setScreen] = useState<"selection" | "upload">("selection");
  const [error, setError] = useState("");

  // function handleUploadSuccess(dataset: UploadedDataset, skipPipeline: boolean) {
  //   if (skipPipeline) {
  //     navigate(`/dataset/${dataset.datasetId}/`);
  //     return;
  //   }
  //   setScreen({
  //     step: "profiling",
  //     dataset,
  //   });
  // }

  return (
    <div className="upload-page">
      {screen === "selection" ? (
        <UploadSelection onSelect={() => setScreen("upload")} />
      ) : (
        <section
          className="panel upload-window"
          aria-labelledby="upload-title"
        >
          {/* Upload window header */}
          <header className="upload-window-header">
            <div>
              <h1 id="upload-title">Upload a dataset</h1>
              <p>Select your file and tell us about the data.</p>
            </div>

            <button
              type="button"
              className="button secondary"
              onClick={() => {
                setError("");
                setScreen("selection");
              }}
            >
              <FiArrowLeft aria-hidden="true" />
              Return
            </button>
          </header>

          {/* Error message */}
          {error && (
            <div className="upload-error">
              <p className="feedback error" role="alert">
                {error}
              </p>
            </div>
          )}

          {/* Pipeline progress */}
          <div className="upload-progress">
            <div className="upload-progress-heading">
              <label htmlFor="dataset-upload-progress">
                Upload a dataset
              </label>
              <span>Step 1/5</span>
            </div>

            <progress
              id="dataset-upload-progress"
              value={1}
              max={5}
            />
          </div>

          {/* Step 1 */}
          <UploadStep setError={setError} />
        </section>
      )}
    </div>
  );
}

export default Upload;