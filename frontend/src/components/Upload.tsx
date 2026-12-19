import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft } from "react-icons/fi";
import UploadSelection from "./upload/UploadSelection";

import "../styles/Upload.css";
import UploadStep from "./upload/UploadStep";
import Profiling from "./upload/Profiling";

export type DatasetContext = {
  domain: string;
  goal: string;
  description: string;
};

export type UploadedDataset = {
  datasetId: string;
  context: DatasetContext;
}

const screens = {
  selection: {
    title: "Add to Dataspace",
    description: "Choose how you want to organize your data.",
    step: 0,
  },
  upload: {
    title: "Upload a dataset",
    description: "Select your file and tell us about the data.",
    step: 1,
  },
  profiling: {
    title: "Dataset profiling",
    description: "Review our understanding of your dataset.",
    step: 2,
  },
}
type Screen = keyof typeof screens;

function Upload() {
  const navigate = useNavigate();
  const [screen, setScreen] = useState<Screen>("selection");
  const [error, setError] = useState("");
  const [dataset, setDataset] = useState<UploadedDataset | null>(null);

  const currentScreen = screens[screen];

  function handleUploadSuccess(dataset: UploadedDataset, skipPipeline: boolean) {
    if (skipPipeline) {
      navigate(`/dataset/${dataset.datasetId}/`);
      return;
    }
    setDataset(dataset);
    setScreen("profiling");
  }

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
              <h1 id="upload-title">{ currentScreen.title }</h1>
              <p>{ currentScreen.description }</p>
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
                { currentScreen.title }
              </label>
              <span>Step { currentScreen.step }/5</span>
            </div>

            <progress
              id="dataset-upload-progress"
              value={currentScreen.step}
              max={5}
            />
          </div>

          {/* Step 1 */}
          {screen === "upload" && (
            <UploadStep
              setError={setError}
              onUploadSuccess={handleUploadSuccess}
            />
          )}

          {screen === "profiling" && dataset && (
            <Profiling dataset={dataset} />
          )}

        </section>
      )}
    </div>
  );
}

export default Upload;