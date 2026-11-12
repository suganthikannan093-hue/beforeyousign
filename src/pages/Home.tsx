import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { InferenceMode } from "firebase/ai";
import { UploadZone } from "../components/UploadZone";
import { ResultsCards } from "../components/ResultsCards";
import { PrivacyReceipt } from "../components/PrivacyReceipt";
import { Disclaimer } from "../components/Disclaimer";
import { SAMPLES, type SampleDoc } from "../lib/samples";
import { appCheckStatus } from "../firebase/app";
import {
  extractFromBlob,
  extractFromUrl,
  initializeOnDevice,
  cloudFollowUp,
} from "../firebase/ai";
import { redactedPayload } from "../lib/redaction";
import { summariseError } from "../lib/promptApi";
import type { ExtractionRun } from "../lib/types";

export function Home() {
  const [preview, setPreview] = useState<string | null>(null);
  const [previewCaption, setPreviewCaption] = useState("");
  const [run, setRun] = useState<ExtractionRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloadPct, setDownloadPct] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [question, setQuestion] = useState(
    "Explain the most expensive thing that happens if I leave early, in one short paragraph.",
  );
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function ensureModel() {
    setStatus("Initialising the on-device model (download may take several minutes the first time)…");
    setDownloadPct(0);
    try {
      await initializeOnDevice((val) => {
        setDownloadPct(val < 0 ? -1 : Math.round(val * 10000) / 100);
      });
      setStatus("On-device model is ready. Reading the page…");
    } catch (err) {
      setStatus(
        `On-device initialisation did not finish (${summariseError(err)}). The app will prefer on-device and fall back to the cloud only if needed.`,
      );
    }
  }

  async function runFile(file: File) {
    setError(null);
    setAnswer(null);
    setRun(null);
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file));
    setPreviewCaption(file.name);
    setBusy(true);
    try {
      await ensureModel();
      const result = await extractFromBlob(file, InferenceMode.PREFER_ON_DEVICE, file.type);
      setRun(result);
      if (result.error) setError(result.error);
      setStatus(null);
    } finally {
      setBusy(false);
      setDownloadPct(null);
    }
  }

  async function runSample(sample: SampleDoc) {
    setError(null);
    setAnswer(null);
    setRun(null);
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview(sample.file);
    setPreviewCaption(`${sample.title} — fictional sample`);
    setBusy(true);
    try {
      await ensureModel();
      const result = await extractFromUrl(
        sample.file,
        InferenceMode.PREFER_ON_DEVICE,
        sample.mimeType,
      );
      setRun(result);
      if (result.error) setError(result.error);
      setStatus(null);
    } finally {
      setBusy(false);
      setDownloadPct(null);
    }
  }

  async function approveFollowUp() {
    if (!run?.extraction) return;
    setAsking(true);
    setError(null);
    try {
      const payload = redactedPayload(run.extraction);
      const follow = await cloudFollowUp(payload, question);
      setAnswer(follow.text);
      setReceiptOpen(false);
    } catch (err) {
      setError(summariseError(err));
    } finally {
      setAsking(false);
    }
  }

  return (
    <>
      <section className="hero wrap">
        <p className="kicker">Private · on-device first · fictional samples</p>
        <h1>Read this before you sign or pay.</h1>
        <p className="lede">
          Photograph a rental, a job offer with a bond, a loan sanction or an
          admission form. The first reading happens on this device, in Chrome,
          with Gemini Nano. Nothing is sent to the cloud until you approve a
          redacted preview.
        </p>
        <div className="privacy-strip">
          <span aria-hidden="true">✦</span>
          <span>
            <strong>Your page stays here</strong> unless you open the privacy
            receipt and approve a redacted summary for a deeper cloud
            explanation, a follow-up question, or a translation.
          </span>
        </div>
      </section>

      <div className="wrap">
        {appCheckStatus.mode === "unconfigured" && (
          <div className="status-banner warn">
            {appCheckStatus.message} On-device reading still works.
          </div>
        )}
        {appCheckStatus.mode === "debug" && (
          <div className="status-banner info">{appCheckStatus.message}</div>
        )}

        <div className="panel">
          <UploadZone onFile={runFile} disabled={busy} />
          <p className="muted" style={{ margin: "18px 0 0" }}>
            Or try a fictional sample — every name and address is invented.
          </p>
          <div className="sample-grid">
            {SAMPLES.filter((s) => s.kind === "clean").map((s) => (
              <button
                key={s.id}
                type="button"
                className="sample-card"
                onClick={() => runSample(s)}
                disabled={busy}
              >
                <img src={s.file} alt="" />
                <div className="meta">
                  <h3>{s.title}</h3>
                  <p>{s.blurb}</p>
                </div>
              </button>
            ))}
          </div>
          <p className="muted" style={{ margin: "14px 0 0" }}>
            Want the harder photographed and scanned pages? Use the{" "}
            <Link to="/nano-test">Nano test</Link> — it reports inference source
            and latency for every sample.
          </p>
        </div>

        {busy && (
          <div className="status-banner info" style={{ marginTop: 16 }}>
            <span className="spinner" aria-hidden="true" />
            {status ?? "Reading the page…"}
            {downloadPct != null && (
              <div className={`progress${downloadPct < 0 ? " indeterminate" : ""}`}>
                <span
                  style={downloadPct >= 0 ? { width: `${downloadPct}%` } : undefined}
                />
              </div>
            )}
            {downloadPct != null && downloadPct >= 0 && (
              <div className="muted">Download {downloadPct.toFixed(1)}%</div>
            )}
          </div>
        )}
        {error && <div className="status-banner err">{error}</div>}

        {(preview || run) && (
          <div className="results">
            {preview && (
              <figure className="preview-frame">
                <img src={preview} alt="The page being read" />
                <figcaption>{previewCaption}</figcaption>
              </figure>
            )}
            {run?.extraction && (
              <div>
                <ResultsCards
                  extraction={run.extraction}
                  source={run.inferenceSource}
                  latencyMs={run.latencyMs}
                  mode={run.mode}
                />
                {run.imageLeftDevice && (
                  <div className="status-banner warn">
                    This reading used the cloud fallback, so the page image was
                    sent to Firebase AI Logic. For a real document, prefer
                    waiting for the on-device model.
                  </div>
                )}
                <div className="card" style={{ marginTop: 12 }}>
                  <h3>Ask a follow-up in the cloud</h3>
                  <p className="muted">
                    Only a redacted summary is sent, after you approve the
                    privacy receipt. The original image stays here.
                  </p>
                  <div className="followup">
                    <input
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      aria-label="Follow-up question"
                    />
                    <button
                      type="button"
                      onClick={() => setReceiptOpen(true)}
                      disabled={!question.trim()}
                    >
                      Review &amp; ask
                    </button>
                  </div>
                  {answer && <p style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{answer}</p>}
                </div>
              </div>
            )}
          </div>
        )}

        <Disclaimer />
      </div>

      <PrivacyReceipt
        open={receiptOpen}
        payload={run?.extraction ? redactedPayload(run.extraction) : {}}
        sendingImage={false}
        approveLabel="Send the redacted summary"
        onApprove={approveFollowUp}
        onClose={() => setReceiptOpen(false)}
        busy={asking}
      />
    </>
  );
}
