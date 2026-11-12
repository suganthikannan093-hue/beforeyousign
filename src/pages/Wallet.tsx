import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ResultsCards } from "../components/ResultsCards";
import { DeadlineList } from "../components/DeadlineList";
import { FollowUpPanel } from "../components/FollowUpPanel";
import { Disclaimer } from "../components/Disclaimer";
import { deleteWalletDoc, listWalletDocs } from "../lib/wallet";
import {
  formatIso,
  kindLabel,
  upcomingFromExtraction,
  type UpcomingDeadline,
} from "../lib/deadlines";
import { buildIcs, downloadIcs } from "../lib/calendar";
import type { WalletDoc } from "../lib/types";

interface UpcomingRow {
  doc: WalletDoc;
  deadline: UpcomingDeadline;
}

export function Wallet() {
  const [docs, setDocs] = useState<WalletDoc[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    try {
      const list = await listWalletDocs();
      setDocs(list);
      if (openId && !list.some((d) => d.id === openId)) setOpenId(list[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the wallet.");
    }
  }

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const upcoming: UpcomingRow[] = useMemo(() => {
    if (!docs) return [];
    const rows: UpcomingRow[] = [];
    for (const doc of docs) {
      for (const deadline of upcomingFromExtraction(doc.extraction)) {
        rows.push({ doc, deadline });
      }
    }
    rows.sort((a, b) => a.deadline.when.getTime() - b.deadline.when.getTime());
    return rows;
  }, [docs]);

  const open = docs?.find((d) => d.id === openId) ?? null;

  async function remove(id: string) {
    if (!confirm("Remove this reading from this computer? It cannot be undone.")) {
      return;
    }
    await deleteWalletDoc(id);
    await reload();
  }

  return (
    <div className="wrap">
      <p className="kicker">On this computer only</p>
      <h1 className="page-title">Document wallet</h1>
      <p className="muted" style={{ maxWidth: "42em", marginTop: 0 }}>
        Readings you keep are stored in IndexedDB on this device — never on a
        BeforeYouSign server. Upcoming dates come from the last extraction.
        You can add them to a calendar as an <code>.ics</code> file. This is
        not legal advice.
      </p>

      {error && <div className="status-banner err">{error}</div>}
      {docs == null && <p className="muted">Opening the wallet…</p>}

      {docs && docs.length === 0 && (
        <div className="panel">
          <h2 className="section-title">Nothing saved yet</h2>
          <p className="muted">
            Run a reading on the <Link to="/">home page</Link> or the{" "}
            <Link to="/nano-test">Nano test</Link>. Successful extractions are
            saved here automatically.
          </p>
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="card" style={{ margin: "8px 0 22px" }}>
          <div className="toolbar">
            <h3 style={{ margin: 0 }}>Upcoming dates</h3>
          </div>
          <ul className="deadline-list">
            {upcoming.slice(0, 8).map((row, i) => (
              <li key={`${row.doc.id}-${i}`}>
                <div>
                  <div className="kind-pill">{kindLabel(row.deadline.kind)}</div>
                  <strong>{row.deadline.label}</strong>
                  <div className="muted">
                    {formatIso(row.deadline.isoDate)} · {row.doc.title}
                  </div>
                </div>
                <div className="row">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      const ics = buildIcs(row.doc.extraction, {
                        only: row.deadline,
                      });
                      if (ics) downloadIcs(row.deadline.label, ics);
                    }}
                  >
                    .ics
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setOpenId(row.doc.id)}
                  >
                    Open
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {docs && docs.length > 0 && (
        <div className="wallet-grid">
          <div className="wallet-list">
            {docs.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`wallet-item${d.id === openId ? " is-open" : ""}`}
                onClick={() => setOpenId(d.id)}
                aria-current={d.id === openId ? "true" : undefined}
              >
                {d.thumbnail ? (
                  <img src={d.thumbnail} alt="" />
                ) : (
                  <div className="thumb-fallback" aria-hidden="true" />
                )}
                <span>
                  <strong>{d.title}</strong>
                  <span className="muted">
                    {new Date(d.savedAt).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · {d.source === "on_device" ? "On-device" : d.source === "in_cloud" ? "Cloud" : "Unknown"}
                    {d.pageCount > 1 ? ` · ${d.pageCount} pages` : ""}
                  </span>
                </span>
              </button>
            ))}
          </div>

          <div>
            {open ? (
              <>
                <div className="toolbar">
                  <h2 className="section-title" style={{ margin: 0 }}>
                    {open.title}
                  </h2>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void remove(open.id)}
                  >
                    Remove from this device
                  </button>
                </div>
                <p className="muted" style={{ marginTop: 0 }}>
                  Saved {new Date(open.savedAt).toLocaleString("en-IN")} ·{" "}
                  {open.fileName} · {open.latencyMs} ms
                </p>
                <ResultsCards
                  extraction={open.extraction}
                  source={open.source}
                  latencyMs={open.latencyMs}
                  mode={open.mode}
                />
                <DeadlineList extraction={open.extraction} />
                <FollowUpPanel extraction={open.extraction} />
              </>
            ) : (
              <p className="muted">Select a reading to open it.</p>
            )}
          </div>
        </div>
      )}

      <Disclaimer />
    </div>
  );
}
