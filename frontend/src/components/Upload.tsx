import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft } from "react-icons/fi";
import UploadSelection from "./upload/UploadSelection";

import "../styles/Upload.css";
import UploadStep from "./upload/UploadStep";
import { createAgentPipeline, type AgentPipeline } from "../services/agentPipelineService";
import type { DatasetContext, ProfilingContext, ProfilingResponse } from "../services/profilingService";
import Profiling from "./upload/Profiling";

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
  const [file, setFile] = useState<File | null>(null);

  const [dataset, setDataset] = useState<DatasetContext | null>(null);

  // Profiling context represents specific information needed before running the profile. 
  const [profilingContext, setProfilingContext] = useState<ProfilingContext>({
    domain: "",
    goal: "",
    description: "",
  });
  // Draft Profile represents the profile that will be iterately changed before uploading.
  const [draftProfiling, setDraftProfiling] = useState<ProfilingResponse | null>(null);

  const [pipeline, setPipeline] = useState<AgentPipeline | null>(null);
  const [error, setError] = useState("");
  const currentScreen = screens[screen];

  async function handleUploadSuccess(dataset: DatasetContext, skipPipeline: boolean) {
    if (skipPipeline) {
      navigate(`/dataset/${dataset.datasetId}/`);
      return;
    }
    setDataset(dataset);

    if (!pipeline) {
      const createdPipeline = await createAgentPipeline(dataset.datasetId) as AgentPipeline;
      setPipeline(createdPipeline);
      console.log("CREATED PIPELINE! ", createdPipeline);
    }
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

          {/* Step 1 Upload Screen. */}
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

          {/* Step 2 Profiling Screen. */}
          {screen === "profiling" && pipeline && (
            <Profiling 
            file={file}
            pipeline={pipeline}
            profilingContext={profilingContext}
            draftProfiling={draftProfiling}
            setDraftProfiling={setDraftProfiling}
            setError={setError}/>
          )}

          {/* Step 3 Review Screen, Questions Displayed */}

          {/* Step 4. Aggregation Screen */}

          {/* Step 5. Validate Findings Screen, Re-run aggregations, ask questions. */}

        </section>
      )}
    </div>
  );
}

export default Upload;