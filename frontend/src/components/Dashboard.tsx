import { useEffect, useState } from "react";
import "../styles/Dashboard.css";
import { fetchDatasets, type Dataset } from "../services/dbServices";
import { Link } from "react-router-dom";
import { FiArrowUpRight, FiDatabase, FiPlus } from "react-icons/fi";
import NewDatasetDialog from "./NewDatasetDialog";

function Dashboard() {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isNewDatasetOpen, setIsNewDatasetOpen] = useState(false);

  // For now using local storage to get the user information.
  const username = localStorage.getItem("dataspace_username");

  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      try {
        const datasets = await fetchDatasets();
        if (!cancelled) {
          setDatasets(datasets);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "An unknown error occurred",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchData();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">Dataspace / Workspace</p>
          <h1 className="dashboard-title">Welcome back{username ? `, ${username}` : ""}</h1>
          <p className="dashboard-description">Your datasets, ready to explore.</p>
        </div>
        <button
          className="dashboard-new-button"
          type="button"
          onClick={() => setIsNewDatasetOpen(true)}
        >
          <FiPlus aria-hidden="true" />
          <span>New dataset</span>
        </button>
      </header>

      <section className="dashboard-library" aria-labelledby="dashboard-library-title">
        <div className="dashboard-library-heading">
          <div>
            <p className="dashboard-eyebrow">Library</p>
            <h2 id="dashboard-library-title">Your datasets</h2>
          </div>
          <span className="dashboard-count">{datasets.length} total</span>
        </div>

        {error && <p className="dashboard-state dashboard-state-error" role="alert">{error}</p>}
        {loading ? (
          <p className="dashboard-state">Loading datasets…</p>
        ) : datasets.length === 0 ? (
          <div className="dashboard-empty-state">
            <span className="dashboard-empty-icon"><FiDatabase aria-hidden="true" /></span>
            <div>
              <h3>No datasets yet</h3>
              <p>Upload a CSV to create your first analysis workspace.</p>
            </div>
            <button type="button" className="dashboard-empty-action" onClick={() => setIsNewDatasetOpen(true)}>
              <FiPlus aria-hidden="true" /> Add dataset
            </button>
          </div>
        ) : (
          <div className="dashboard-datasets">
            {datasets.map((dataset) => (
              <Link className="dashboard-dataset-card" to={`/dataset/${dataset.dataset_id}`} key={dataset.dataset_id}>
                <span className="dashboard-card-icon"><FiDatabase aria-hidden="true" /></span>
                <span className="dashboard-card-content">
                  <strong>{dataset.name || "Untitled dataset"}</strong>
                  <span>{dataset.upload_type.toUpperCase()} <i aria-hidden="true">·</i> {dataset.tables.length} {dataset.tables.length === 1 ? "table" : "tables"}</span>
                </span>
                <FiArrowUpRight className="dashboard-card-arrow" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
      </section>

      {isNewDatasetOpen && (
        <NewDatasetDialog onClose={() => setIsNewDatasetOpen(false)} />
      )}
    </div>
  );
}

export default Dashboard;
