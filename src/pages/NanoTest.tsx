import { useEffect, useState } from "react";
import { InferenceMode } from "firebase/ai";
import { SourceBadge } from "../components/SourceBadge";
import { PrivacyReceipt } from "../components/PrivacyReceipt";
import { Disclaimer } from "../components/Disclaimer";
import { ProgressStatus } from "../components/ProgressStatus";
import { SAMPLES, type SampleDoc } from "../lib/samples";
import { appCheckStatus } from "../firebase/app";
import { CLOUD_MODEL } from "../firebase/config";
import {
  extractFromUrl,
  initializeOnDevice,
} from "../firebase/ai";
import {
  checkPromptApi,
  summariseError,
  type PromptApiStatus,
} from "../lib/promptApi";
import { pretty } from "../lib/redaction";
import type { ExtractionRun, ProgressEvent } from "../lib/types";

type ModeChoice =
  | typeof InferenceMode.ONLY_ON_DEVICE
  | typeof InferenceMode.PREFER_ON_DEVICE
  | typeof InferenceMode.ONLY_IN_CLOUD;

interface RunRow {
  sample: SampleDoc;
  run: ExtractionRun | null;
  busy: boolean;
  event: ProgressEvent | null;
}

const MODE_HELP: Record<ModeChoice, string> = {
  [InferenceMode.ONLY_ON_DEVICE]:
    "Fails if Gemini Nano is not ready. The image never leaves this device.",
  [InferenceMode.PREFER_ON_DEVICE]:
    "Uses Nano when it is ready; otherwise falls back to the cloud and the image is sent. Approve the receipt first if you are not sure.",
  [InferenceMode.ONLY_IN_CLOUD]:
    "Always uses Firebase AI Logic in the cloud (Gemini Developer API). A compressed JPEG is sent. A privacy receipt is required. 500/503/429 errors retry automatically.",
};

export function NanoTest() {
  const [prompt, setPrompt] = useState<PromptApiStatus | null>(null);
  const [downloadPct, setDownloadPct] = useState<number | null>(null);
  const [initState, setInitState] = useState<"idle" | "running" | "ready" | "error">("idle");
  const [initError, setInitError] = useState<string | null>(null);
  const [mode, setMode] = useState<ModeChoice>(InferenceMode.ONLY_ON_DEVICE);
  const [rows, setRows] = useState<RunRow[]>(() =>
    SAMPLES.map((sample) => ({ sample, run: null, busy: false, event: null })),
  );
  const [batchBusy, setBatchBusy] = useState(false);
  const [pendingCloud, setPendingCloud] = useState<
    { samples: SampleDoc[]; mode: ModeChoice } | null
  >(null);
  const [receiptBusy, setReceiptBusy] = useState(false);

  useEffect(() => {
    void checkPromptApi().then(setPrompt);
  }, []);

  async function refreshPrompt() {
    setPrompt(await checkPromptApi());
  }

  async function initModel() {
    setInitState("running");
    setInitError(null);
    setDownloadPct(0);
    try {
      await initializeOnDevice((val) => {
        setDownloadPct(val < 0 ? -1 : Math.round(val * 10000) / 100);
      });
      setInitState("ready");
      setDownloadPct(100);
      await refreshPrompt();
    } catch (err) {
      setInitState("error");
      setInitError(summariseError(err));
    }
  }

  function needsReceipt(next: ModeChoice): boolean {
    return (
      next === InferenceMode.ONLY_IN_CLOUD ||
      next === InferenceMode.PREFER_ON_DEVICE
    );
  }

  function requestRun(samples: SampleDoc[], next: ModeChoice) {
    if (needsReceipt(next)) {
      setPendingCloud({ samples, mode: next });
      return;
    }
    void runSamples(samples, next);
  }

  async function runSamples(samples: SampleDoc[], next: ModeChoice) {
    setPendingCloud(null);
    setReceiptBusy(false);
    setBatchBusy(true);
    for (const sample of samples) {
      setRows((prev) =>
        prev.map((r) =>
          r.sample.id === sample.id
            ? { ...r, busy: true, event: null, run: null }
            : r,
        ),
      );
      try {
        const run = await extractFromUrl(sample.file, next, sample.mimeType, {
          onProgress: (event) => {
            setRows((prev) =>
              prev.map((r) =>
                r.sample.id === sample.id ? { ...r, event } : r,
              ),
            );
          },
        });
        setRows((prev) =>
          prev.map((r) =>
            r.sample.id === sample.id
              ? { sample, run, busy: false, event: null }
              : r,
          ),
        );
      } catch (err) {
        setRows((prev) =>
          prev.map((r) =>
            r.sample.id === sample.id
              ? {
                  sample,
                  busy: false,
                  event: null,
                  run: {
                    extraction: null,
                    rawText: "",
                    inferenceSource: "unknown",
                    latencyMs: 0,
                    mode: next,
                    error: summariseError(err),
                    imageLeftDevice: false,
                    attempts: 0,
                    bytesIn: 0,
                    bytesOut: 0,
                  },
                }
              : r,
          ),
        );
      }
    }
    setBatchBusy(false);
  }

  const pendingPayload = pendingCloud
    ? {
        notice:
          pendingCloud.mode === InferenceMode.ONLY_IN_CLOUD
            ? "You are about to send a compressed JPEG of a fictional sample page to Firebase AI Logic (Gemini Developer API) in the cloud."
            : "If the on-device model is not available, a compressed JPEG of the fictional sample will be sent to Firebase AI Logic in the cloud.",
        samples: pendingCloud.samples.map((s) => ({
          id: s.id,
          title: s.title,
          file: s.file,
          fictional: true,
        })),
        mode: pendingCloud.mode,
        cloudModel: CLOUD_MODEL,
        containsRealPii: false,
      }
    : {};

  return (
    <div className="wrap">
      <p className="kicker">Latency lab · Gemini Nano and cloud</p>
      <h1 className="page-title">On-device extraction test</h1>
      <p className="muted" style={{ maxWidth: "42em", marginTop: 0 }}>
        This page checks whether Chrome's Prompt API is available, downloads
        the on-device model after a click, and runs structured extraction on
        six fictional document pages — including a photographed and a scanned
        variant. Every result shows the Firebase{" "}
        <code>inferenceSource</code>, wall-clock latency, retry attempts, and
        compressed bytes. Cloud calls retry automatically on 500, 503 and 429
        “high demand” errors.
      </p>

      <div className="nano-layout" style={{ marginTop: 22 }}>
        <aside className="side-panel">
          <div className="panel">
            <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>Setup</h2>
            <ul className="check-list">
              <li>
                <div className="label">Browser</div>
                {prompt == null
                  ? "Checking…"
                  : prompt.isChromeDesktop
                    ? `Chrome ${prompt.chromeVersion ?? "?"} on desktop`
                    : `Not Chrome desktop (v${prompt.chromeVersion ?? "?"})`}
              </li>
              <li>
                <div className="label">Prompt API</div>
                {prompt?.detail ?? "Checking…"}
              </li>
              <li>
                <div className="label">Chrome flag</div>
                Enable{" "}
                <code>chrome://flags/#prompt-api-for-gemini-nano-multimodal-input</code>{" "}
                and restart Chrome. Required for on-device multimodal input.
              </li>
              <li>
                <div className="label">App Check</div>
                {appCheckStatus.message}
              </li>
              <li>
                <div className="label">Cloud model</div>
                {CLOUD_MODEL} via Firebase AI Logic, Gemini Developer API.
              </li>
            </ul>
            <div className="row" style={{ marginTop: 12 }}>
              <button type="button" className="secondary" onClick={() => void refreshPrompt()}>
                Recheck Prompt API
              </button>
            </div>
          </div>

          <div className="panel">
            <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>
              Initialize on-device model
            </h2>
            <p className="muted" style={{ marginTop: 0 }}>
              Must be triggered by a click. The first download can take several
              minutes. After that, Nano stays on this computer.
            </p>
            <button
              type="button"
              onClick={() => void initModel()}
              disabled={initState === "running"}
            >
              {initState === "running" && <span className="spinner" aria-hidden="true" />}
              {initState === "ready" ? "Re-initialize model" : "Initialize on-device model"}
            </button>
            {initState === "running" && (
              <>
                <div className={`progress${downloadPct != null && downloadPct < 0 ? " indeterminate" : ""}`}>
                  <span
                    style={
                      downloadPct != null && downloadPct >= 0
                        ? { width: `${downloadPct}%` }
                        : undefined
                    }
                  />
                </div>
                <div className="muted">
                  {downloadPct != null && downloadPct >= 0
                    ? `Download ${downloadPct.toFixed(1)}%`
                    : "Download in progress…"}
                </div>
              </>
            )}
            {initState === "ready" && (
              <div className="status-banner ok" style={{ marginTop: 12 }}>
                On-device model is ready.
              </div>
            )}
            {initState === "error" && (
              <div className="status-banner err" style={{ marginTop: 12 }}>
                {initError}
              </div>
            )}
          </div>

          <div className="panel">
            <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>Inference mode</h2>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as ModeChoice)}
              aria-label="Inference mode"
              style={{ width: "100%" }}
            >
              <option value={InferenceMode.ONLY_ON_DEVICE}>ONLY_ON_DEVICE</option>
              <option value={InferenceMode.PREFER_ON_DEVICE}>PREFER_ON_DEVICE (cloud fallback)</option>
              <option value={InferenceMode.ONLY_IN_CLOUD}>ONLY_IN_CLOUD</option>
            </select>
            <p className="muted">{MODE_HELP[mode]}</p>
            <div className="row">
              <button
                type="button"
                onClick={() => requestRun(SAMPLES, mode)}
                disabled={batchBusy}
              >
                {batchBusy && <span className="spinner" aria-hidden="true" />}
                Run all six samples
              </button>
            </div>
          </div>
        </aside>

        <div className="run-grid">
          {rows.map(({ sample, run, busy, event }) => (
            <article key={sample.id} className="run-result">
              <header>
                <div>
                  <div className="kind-pill">{sample.kind}</div>
                  <h3>{sample.title}</h3>
                  <p className="muted" style={{ margin: "2px 0 0", fontSize: "0.85rem" }}>
                    {sample.blurb}
                  </p>
                </div>
                <div className="row">
                  {run && !run.error && (
                    <SourceBadge
                      source={run.inferenceSource}
                      latencyMs={run.latencyMs}
                    />
                  )}
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy || batchBusy}
                    onClick={() => requestRun([sample], mode)}
                  >
                    {busy && <span className="spinner" aria-hidden="true" />}
                    Run
                  </button>
                </div>
              </header>
              <div className="run-body">
                <img src={sample.file} alt="" />
                <div>
                  {busy && (
                    <div style={{ margin: 12 }}>
                      <ProgressStatus
                        event={event}
                        busy={busy}
                        label="Extracting…"
                        partial={event?.stage === "stream" ? event.partial : null}
                      />
                    </div>
                  )}
                  {run?.error && (
                    <div className="status-banner err" style={{ margin: 12 }}>
                      {run.error}
                      <div className="muted">
                        Latency {run.latencyMs} ms · mode {run.mode}
                        {run.attempts ? ` · ${run.attempts} attempt${run.attempts === 1 ? "" : "s"}` : ""}
                      </div>
                    </div>
                  )}
                  {run && !run.error && (
                    <>
                      {run.imageLeftDevice && (
                        <div className="status-banner warn" style={{ margin: 12 }}>
                          Cloud path: a compressed JPEG of this fictional sample left this device.
                        </div>
                      )}
                      <pre className="json-view">
                        {run.extraction
                          ? pretty({
                              inferenceSource: run.inferenceSource,
                              latencyMs: run.latencyMs,
                              mode: run.mode,
                              attempts: run.attempts,
                              bytesIn: run.bytesIn,
                              bytesOut: run.bytesOut,
                              extraction: run.extraction,
                            })
                          : run.rawText || "(empty response)"}
                      </pre>
                    </>
                  )}
                  {!run && !busy && (
                    <p className="muted" style={{ padding: 16 }}>
                      Not run yet. Choose a mode and click Run, or Run all six
                      samples.
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <Disclaimer />

      <PrivacyReceipt
        open={pendingCloud != null}
        title="Cloud path — review before sending"
        description="These pages are fictional samples with invented names. Approving will send a compressed page image to Firebase AI Logic (Gemini Developer API) under the selected inference mode."
        payload={pendingPayload}
        sendingImage
        approveLabel="Approve and run"
        onApprove={() => {
          if (!pendingCloud) return;
          setReceiptBusy(true);
          void runSamples(pendingCloud.samples, pendingCloud.mode);
        }}
        onClose={() => setPendingCloud(null)}
        busy={receiptBusy}
      />
    </div>
  );
}
