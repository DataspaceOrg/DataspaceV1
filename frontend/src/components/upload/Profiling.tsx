import type { DatasetContext } from "../Upload";

type ProfilingProps = {
  dataset: DatasetContext;
};

function Profiling({ dataset }: ProfilingProps) {
  const { domain, goal, description } = dataset.profilingContext;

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

        <span className="upload-muted">
          No profile yet.
        </span>
      </section>

    </div>
  );
}

export default Profiling;