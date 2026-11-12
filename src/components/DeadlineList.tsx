import type { Deadline, Extraction } from "../lib/types";
import {
  formatIso,
  kindLabel,
  upcomingFromExtraction,
} from "../lib/deadlines";
import { buildIcs, downloadIcs } from "../lib/calendar";

export function DeadlineList({ extraction }: { extraction: Extraction }) {
  const items = upcomingFromExtraction(extraction);
  if (items.length === 0 && extraction.deadlines.length === 0) return null;

  function downloadAll() {
    const ics = buildIcs(extraction);
    if (ics) {
      downloadIcs(slug(extraction.title || "beforeyousign") + "-dates", ics);
    }
  }

  function downloadOne(d: Deadline) {
    const ics = buildIcs(extraction, { only: d });
    if (ics) downloadIcs(slug(d.label || "date"), ics);
  }

  return (
    <div className="card" id="deadlines">
      <div className="toolbar">
        <h3 style={{ margin: 0 }}>Upcoming dates</h3>
        {items.length > 0 && (
          <button type="button" className="secondary" onClick={downloadAll}>
            Add all to calendar
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          Dates were found as text, but none could be turned into a calendar
          day. You can still read them in the Dates card.
        </p>
      ) : (
        <ul className="deadline-list">
          {items.map((d, i) => (
            <li key={i}>
              <div>
                <div className="kind-pill">{kindLabel(d.kind)}</div>
                <strong>{d.label}</strong>
                <div className="muted">
                  {formatIso(d.isoDate)}
                  {d.dateText && d.dateText !== d.isoDate ? ` · ${d.dateText}` : ""}
                </div>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() => downloadOne(d)}
              >
                .ics
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "beforeyousign";
}
