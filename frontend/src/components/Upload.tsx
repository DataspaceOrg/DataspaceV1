import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft } from "react-icons/fi";
import UploadSelection from "./upload/UploadSelection";

import "../styles/Upload.css";
import UploadStep from "./upload/UploadStep";
import Profiling from "./upload/Profiling";

export type ProfilingContext = {
  domain: string;
  goal: string;
  description: string;
};

export type DatasetContext = {
  datasetId: string;
  datasetName: string;
  profilingContext: ProfilingContext;
}

const screens = {
  selection: {
    title: "Add to Dataspace",
    description: "Choose how you want to organize your data.",
    step: 0,
    previous: null,
  },
  upload: {
    title: "Upload a dataset",
    description: "Select your file and tell us about the data.",
    step: 1,
    previous: "selection"
  },
  profiling: {
    title: "Dataset profiling",
    description: "Review our understanding of your dataset.",
    step: 2,
    previous: "upload"
  },
} as const;

type Screen = keyof typeof screens;

function Upload() {
  const navigate = useNavigate();
  const [screen, setScreen] = useState<Screen>("selection");
  const [error, setError] = useState("");
  const [dataset, setDataset] = useState<DatasetContext | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [profilingContext, setProfilingContext] = useState<ProfilingContext>({
    domain: "",
    goal: "",
    description: "",
  });

  const currentScreen = screens[screen];

  function handleUploadSuccess(dataset: DatasetContext, skipPipeline: boolean) {
    if (skipPipeline) {
      navigate(`/dataset/${dataset.datasetId}/`);
      return;
    }
    setDataset(dataset);
    setScreen("profiling");
  }

  function handleReturn() {
    setError("");

    if (currentScreen.previous) {
      setScreen(currentScreen.previous);
    }
  }

  function updateProfilingContext(
    field: keyof ProfilingContext,
    value: string,
  ) {
    setProfilingContext((previous) => ({
      ...previous,
      [field]: value,
    }));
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
              onClick={handleReturn}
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
              file={file}
              profilingContext={profilingContext}
              dataset={dataset}
              setFile={setFile}
              updateProfilingContext={updateProfilingContext}
              setError={setError}
              handleUploadSuccess={handleUploadSuccess}
            />
          )}

          {screen === "profiling" && dataset && (
            <Profiling 
            datasetContext={dataset} 
            file={file} 
            setError={setError}/>
          )}

        </section>
      )}
    </div>
  );
}

export default Upload;