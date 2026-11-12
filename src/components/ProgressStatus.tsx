import type { Extraction, ProgressEvent } from "../lib/types";

export function ProgressStatus({
  event,
  busy,
  label,
  partial,
}: {
  event: ProgressEvent | null;
  busy: boolean;
  label?: string;
  partial?: Extraction | null;
}) {
  if (!busy && !event) return null;
  const retry = event?.stage === "retry" ? event : null;
  const compress = event?.stage === "compress" ? event : null;
  const stream = event?.stage === "stream" ? event : null;
  const message = retry
    ? `The cloud is busy. Trying again in ${Math.ceil(retry.delayMs / 1000)}s (attempt ${retry.attempt + 1} of ${retry.max}).`
    : stream
      ? `Receiving… ${stream.raw.length.toLocaleString()} characters${
          stream.partial?.riskFlags.length
            ? `, ${stream.partial.riskFlags.length} risk${stream.partial.riskFlags.length === 1 ? "" : "s"} so far`
            : ""
        }.`
      : compress
        ? `Shrunk the page from ${kb(compress.bytesIn)} to ${kb(compress.bytesOut)} before sending.`
        : (label ?? "Reading the page…");

  return (
    <div
      className={`status-banner ${retry ? "warn" : "info"}`}
      role="status"
      aria-live="polite"
    >
      <span className="spinner" aria-hidden="true" />
      {message}
      {retry && (
        <div className={`progress${retry.delayMs ? "" : " indeterminate"}`}>
          <span style={{ width: "40%" }} />
        </div>
      )}
      {stream && !retry && (
        <div className="progress indeterminate">
          <span />
        </div>
      )}
      {partial && partial.riskFlags.length > 0 && (
        <ul className="partial-risks">
          {partial.riskFlags.slice(0, 4).map((r, i) => (
            <li key={i}>
              <strong>{r.headline || "Risk"}.</strong> {r.plainLanguage}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function kb(n: number): string {
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(0)} KB`;
}
