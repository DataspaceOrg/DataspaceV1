import { useState } from "react";
import type { DatasetContext, ProfilingContext } from "../Upload";
import UploadLoading from "./UploadLoading";
import { runProfiling } from "../../services/profilingService";

type ProfilingProps = {
  datasetContext: DatasetContext;
  profilingContext: ProfilingContext
  file: File | null;
  setError: (message: string) => void;
};

function Profiling({ datasetContext, profilingContext, file, setError }: ProfilingProps) {
  const { domain, goal, description } = profilingContext;
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState("");

  async function handleProfile() {
    if (loading) return;
    if (!file) return;

    setError("");
    setLoading(true);

    try {
      const result = await runProfiling(datasetContext, file);
      setResponse(result.response)
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not profile the dataset.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <UploadLoading
        title="Running profiling agent"
        detail="Analyzing your dataset and identifying its structure."
      />
    );
  }

  return (
    <div className="upload-window-body">

      {/* Dataset metadata */}
      <section className="upload-details">
        <h2>Dataset information</h2>

        <dl>
          <dt>Domain</dt>
          <dd>{domain || "Not provided"}</dd>

          <dt>Goal</dt>
          <dd>{goal || "Not provided"}</dd>

          <dt>Description</dt>
          <dd>{description || "Not provided"}</dd>
        </dl>
      </section>

      {/* Profiling agent response */}
      <section className="upload-details">
        <h2>Profiling agent response</h2>

        { response ? (
          <div style={{ whiteSpace: "pre-wrap" }}>
            {response}
          </div>
        ) :
          <button
            type="button"
            className="button primary"
            onClick={handleProfile}
          >
            Run profiling
          </button>
        }
      </section>

    </div>
  );
}

export default Profiling;