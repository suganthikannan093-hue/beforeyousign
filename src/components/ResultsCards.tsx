import type { Extraction, InferenceSourceLabel } from "../lib/types";
import { SourceBadge } from "./SourceBadge";

export function ResultsCards({
  extraction,
  source,
  latencyMs,
  mode,
}: {
  extraction: Extraction;
  source: InferenceSourceLabel;
  latencyMs: number;
  mode?: string;
}) {
  return (
    <div className="cards">
      <div className="toolbar">
        <SourceBadge source={source} latencyMs={latencyMs} />
        {mode && <span className="muted">{mode}</span>}
      </div>
      {extraction.title && (
        <div className="card">
          <h3>Document</h3>
          <p style={{ margin: "0 0 6px", fontSize: "1.15rem", fontWeight: 650 }}>
            {extraction.title}
          </p>
          <p className="muted" style={{ margin: 0 }}>
            {labelForType(extraction.documentType)}
            {extraction.jurisdiction ? ` · ${extraction.jurisdiction}` : ""}
          </p>
          {extraction.summary && <p>{extraction.summary}</p>}
        </div>
      )}
      {extraction.riskFlags.length > 0 && (
        <div className="card">
          <h3>What to know before you sign</h3>
          {extraction.riskFlags.map((r, i) => (
            <div key={i} className={`risk risk-${r.severity}`}>
              <div className="sev">{r.severity}</div>
              <h4>{r.headline}</h4>
              <p>{r.plainLanguage}</p>
              {r.clauseHint && <div className="clause">{r.clauseHint}</div>}
            </div>
          ))}
        </div>
      )}
      {extraction.amounts.length > 0 && (
        <div className="card">
          <h3>Money</h3>
          <table className="kv">
            <tbody>
              {extraction.amounts.map((a, i) => (
                <tr key={i}>
                  <th>{a.label}</th>
                  <td>
                    {a.value}
                    {a.currency ? ` ${a.currency}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(extraction.lockInPeriod || extraction.noticePeriod) && (
        <div className="card">
          <h3>Lock-in and notice</h3>
          <table className="kv">
            <tbody>
              {extraction.lockInPeriod && (
                <tr>
                  <th>Lock-in or bond</th>
                  <td>{extraction.lockInPeriod}</td>
                </tr>
              )}
              {extraction.noticePeriod && (
                <tr>
                  <th>Notice</th>
                  <td>{extraction.noticePeriod}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {extraction.penalties.length > 0 && (
        <div className="card">
          <h3>Penalties</h3>
          <table className="kv">
            <tbody>
              {extraction.penalties.map((p, i) => (
                <tr key={i}>
                  <th>{p.trigger}</th>
                  <td>{p.consequence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {extraction.dates.length > 0 && (
        <div className="card">
          <h3>Dates</h3>
          <table className="kv">
            <tbody>
              {extraction.dates.map((d, i) => (
                <tr key={i}>
                  <th>{d.label}</th>
                  <td>{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {extraction.parties.length > 0 && (
        <div className="card">
          <h3>Parties</h3>
          <table className="kv">
            <tbody>
              {extraction.parties.map((p, i) => (
                <tr key={i}>
                  <th>{p.role}</th>
                  <td>{p.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function labelForType(t: Extraction["documentType"]): string {
  switch (t) {
    case "rental_agreement":
      return "Rental or leave-and-licence";
    case "job_offer":
      return "Job offer";
    case "loan_sanction":
      return "Loan sanction";
    case "admission_form":
      return "Admission or fee form";
    default:
      return "Other document";
  }
}
