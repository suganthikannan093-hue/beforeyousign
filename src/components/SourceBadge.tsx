import type { InferenceSourceLabel } from "../lib/types";

export function SourceBadge({
  source,
  latencyMs,
}: {
  source: InferenceSourceLabel;
  latencyMs?: number;
}) {
  const cls =
    source === "on_device"
      ? "badge badge-device"
      : source === "in_cloud"
        ? "badge badge-cloud"
        : "badge badge-unknown";
  const label =
    source === "on_device"
      ? "On-device"
      : source === "in_cloud"
        ? "Cloud"
        : "Source unknown";
  return (
    <span className={cls} title="Firebase AI Logic inferenceSource">
      <span className="badge-dot" aria-hidden="true" />
      {label}
      {latencyMs != null && (
        <span className="badge-ms">{latencyMs.toLocaleString()} ms</span>
      )}
    </span>
  );
}
