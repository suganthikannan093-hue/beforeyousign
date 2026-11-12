import { useRef, useState, type DragEvent } from "react";
import { ACCEPTED_IMAGES } from "../lib/files";

export function UploadZone({
  onFile,
  disabled,
}: {
  onFile: (file: File) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  function take(list: FileList | null) {
    const file = list?.[0];
    if (file) onFile(file);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    take(e.dataTransfer.files);
  }

  return (
    <div
      className={`upload-zone${drag ? " is-drag" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={onDrop}
    >
      <p style={{ margin: 0, fontWeight: 650 }}>
        Photograph or upload one page (JPEG or PNG)
      </p>
      <p className="muted" style={{ margin: "6px 0 0" }}>
        The first reading tries to run on this device. Multi-page PDFs need the
        cloud path, after you approve a redacted preview.
      </p>
      <div className="upload-actions">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
        >
          Choose a page
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => cameraRef.current?.click()}
          disabled={disabled}
        >
          Use camera
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGES}
        hidden
        onChange={(e) => {
          take(e.target.files);
          e.currentTarget.value = "";
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept={ACCEPTED_IMAGES}
        capture="environment"
        hidden
        onChange={(e) => {
          take(e.target.files);
          e.currentTarget.value = "";
        }}
      />
    </div>
  );
}
