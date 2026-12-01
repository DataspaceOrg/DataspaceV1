import { type ChangeEvent, useState } from "react";
import { uploadDataset } from "../services/datasetService";

type UploadStatus = "idle" | "uploading" | "success" | "error";

function Upload() {
  // Either going to be a file, or it will be null, no file.
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<UploadStatus>("idle");

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files) {
      setFile(e.target.files[0]);
    }
  }

  async function handleFileUpload() {
    if (!file) return;
    setStatus("uploading");
    try {
      const data = await uploadDataset(file);
      console.log(data);
      setStatus("success");
    } catch (e) {
      setStatus("error");
    }
  }

  return (
    <div>
      <div>
        <h1 className="text-2xl font-bold mb-4">Upload Dataset </h1>
        <input
          className="mb-4 w-full text-lg"
          type="file"
          onChange={handleFileChange}
        />
      </div>
      {file && (
        <div className="mb-4 text-sm">
          <p className="text-gray-500 text-lg">File Name: {file.name}</p>
          <p className="text-gray-500 text-lg">File Type: {file.type}</p>
          <p className="text-gray-500 text-lg">File Size: {file.size}</p>
        </div>
      )}
      {/* Dont want to render button if we are already uploading. */}
      {file && status !== "uploading" && (
        <button
          className="bg-blue-500 text-white px-4 py-2 rounded-md"
          onClick={handleFileUpload}
        >
          Upload
        </button>
      )}
      {status === "success" && (
        <p className="text-green-500">File uploaded successfully</p>
      )}
      {status === "error" && <p className="text-red-500">File upload failed</p>}
      {status === "uploading" && (
        <p className="text-yellow-500">Uploading... {pct}%</p>
      )}
      <button
        onClick={handleFileUpload}
        disabled={!file || status === "uploading"}
        className="bg-blue-500 text-white px-4 py-2 rounded-md"
      >
        Upload dataset
      </button>
    </div>
  );
}

export default Upload;
