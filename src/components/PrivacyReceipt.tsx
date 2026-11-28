import { useEffect, useRef } from "react";
import { pretty } from "../lib/redaction";

export function PrivacyReceipt({
  open,
  title = "Before anything leaves this device",
  description,
  payload,
  sendingImage = false,
  approveLabel = "Send the redacted summary",
  onApprove,
  onClose,
  busy = false,
}: {
  open: boolean;
  title?: string;
  description?: string;
  payload: unknown;
  sendingImage?: boolean;
  approveLabel?: string;
  onApprove: () => void;
  onClose: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const obj =
    payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const redactedText =
    typeof obj.redactedText === "string" ? obj.redactedText : null;
  const removed =
    typeof obj.removedOnThisDevice === "string" ? obj.removedOnThisDevice : null;

  return (
    <dialog
      ref={ref}
      className="receipt"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="receipt-title"
    >
      <div className="receipt-body">
        <h2 id="receipt-title">{title}</h2>
        <p>
          {description ??
            "The original page stays in this browser. Only the redacted summary below would be sent to Firebase AI Logic (Gemini Developer API) in the cloud."}
        </p>
        {sendingImage && (
          <div className="status-banner warn">
            This path also sends the page <strong>image</strong> itself. Use it
            only for fictional samples, or when you have accepted that a
            photograph of a real document will leave this device.
          </div>
        )}
        {redactedText != null ? (
          <>
            <div className="receipt-sent-label">
              Exactly this text would be sent
              {removed ? <> · removed on this device: <strong>{removed}</strong></> : null}
            </div>
            <pre className="receipt-text" data-testid="receipt-text">
              {highlightPlaceholders(redactedText)}
            </pre>
            <details className="receipt-raw">
              <summary>Full request payload (JSON)</summary>
              <pre className="json-view">{pretty(payload)}</pre>
            </details>
          </>
        ) : (
          <pre className="json-view">{pretty(payload)}</pre>
        )}
        <p className="muted">
          This is not legal advice. You can cancel and keep everything on this
          device.
        </p>
      </div>
      <div className="receipt-actions">
        <button type="button" className="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" data-testid="approve-cloud" onClick={onApprove} disabled={busy}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Sending…
            </>
          ) : (
            approveLabel
          )}
        </button>
      </div>
    </dialog>
  );
}

function highlightPlaceholders(text: string) {
  const parts = text.split(/(\[[A-Z_]{2,}\])/g);
  return parts.map((part, i) =>
    /^\[[A-Z_]{2,}\]$/.test(part) ? (
      <mark key={i} className="redacted-mark">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}
