import { FiDatabase, FiFolder } from "react-icons/fi";

type UploadSelectionProps = {
  onSelect: () => void;
};

function UploadSelection({ onSelect }: UploadSelectionProps) {
  return (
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
          onClick={onSelect}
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
  )
}
export default UploadSelection;