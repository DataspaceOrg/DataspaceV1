type LoadingProps = {
  title: string;
  detail: string;
};

function UploadLoading({title, detail}: LoadingProps) {
  return (
    <div className="upload-loading" role="status">
      <span className="upload-spinner" aria-hidden="true" />
      <h2>{title}</h2>
      <span className="upload-muted">
        {detail}
      </span>
    </div>
  )
}

export default UploadLoading;