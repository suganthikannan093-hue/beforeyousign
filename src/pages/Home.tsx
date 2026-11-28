import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { InferenceMode } from "firebase/ai";
import { UploadZone } from "../components/UploadZone";
import { ResultsCards } from "../components/ResultsCards";
import { PrivacyReceipt } from "../components/PrivacyReceipt";
import { Disclaimer } from "../components/Disclaimer";
import { Onboarding } from "../components/Onboarding";
import { ProgressStatus } from "../components/ProgressStatus";
import { DeadlineList } from "../components/DeadlineList";
import { FollowUpPanel } from "../components/FollowUpPanel";
import { SAMPLES, type SampleDoc } from "../lib/samples";
import { appCheckStatus } from "../firebase/app";
import {
  extractFromBlob,
  extractFromText,
  extractFromUrl,
  initializeOnDevice,
} from "../firebase/ai";
import { pretty, scrubTextWithCounts, describeCounts } from "../lib/redaction";
import { summariseError } from "../lib/promptApi";
import { useOnline } from "../lib/offline";
import type { PdfDocument } from "../lib/pdf";
import { saveWalletDoc, listWalletDocs } from "../lib/wallet";
import { thumbnailDataUrl } from "../lib/compress";
import type {
  Extraction,
  ExtractionRun,
  ProgressEvent,
  WalletDoc,
} from "../lib/types";
import { EMPTY_EXTRACTION } from "../lib/types";

async function loadPdf(file: Blob, fileName: string) {
  const mod = await import("../lib/pdf");
  return mod.loadPdf(file, fileName);
}

function revokePdf(doc: PdfDocument) {
  for (const page of doc.pages) URL.revokeObjectURL(page.previewUrl);
}


export function Home() {
  const online = useOnline();
  const [preview, setPreview] = useState<string | null>(null);
  const [previewCaption, setPreviewCaption] = useState("");
  const [run, setRun] = useState<ExtractionRun | null>(null);
  const [partial, setPartial] = useState<Extraction | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloadPct, setDownloadPct] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [event, setEvent] = useState<ProgressEvent | null>(null);
  const [pdf, setPdf] = useState<PdfDocument | null>(null);
  const [saved, setSaved] = useState(false);
  const [pasted, setPasted] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [recent, setRecent] = useState<WalletDoc[]>([]);
  const [pendingCloud, setPendingCloud] = useState<{
    kind: "image" | "pdf-text" | "pdf-images";
    payload: unknown;
    sendingImage: boolean;
    description: string;
    run: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    void listWalletDocs().then((d) => setRecent(d.slice(0, 4)));
  }, [saved, run]);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
      if (pdf) revokePdf(pdf);
    };
  }, [preview, pdf]);

  async function ensureModel(): Promise<boolean> {
    setStatus(
      "Initialising the on-device model (the first download can take several minutes)…",
    );
    setDownloadPct(0);
    try {
      await initializeOnDevice((val) => {
        setDownloadPct(val < 0 ? -1 : Math.round(val * 10000) / 100);
      });
      setStatus("On-device model is ready. Reading the page…");
      return true;
    } catch (err) {
      setStatus(
        `On-device initialisation did not finish (${summariseError(err)}). You can still approve a cloud reading.`,
      );
      return false;
    }
  }

  async function persist(
    extraction: Extraction,
    meta: {
      source: ExtractionRun["inferenceSource"];
      latencyMs: number;
      mode: string;
      fileName: string;
      pageCount: number;
      thumbBlob?: Blob | null;
    },
  ) {
    try {
      const thumbnail = meta.thumbBlob
        ? await thumbnailDataUrl(meta.thumbBlob)
        : null;
      await saveWalletDoc({
        id: crypto.randomUUID(),
        savedAt: Date.now(),
        title: extraction.title || meta.fileName || "Untitled page",
        documentType: extraction.documentType,
        extraction,
        source: meta.source,
        latencyMs: meta.latencyMs,
        mode: meta.mode,
        thumbnail,
        fileName: meta.fileName,
        pageCount: meta.pageCount,
      });
      setSaved(true);
    } catch {
      /* wallet is best-effort */
    }
  }

  function resetView() {
    setError(null);
    setSaved(false);
    setRun(null);
    setPartial(null);
    setEvent(null);
  }

  async function finishRun(
    result: ExtractionRun,
    meta: {
      fileName: string;
      pageCount: number;
      thumbBlob?: Blob | null;
    },
  ) {
    setRun(result);
    if (result.error) setError(result.error);
    if (result.extraction) {
      await persist(result.extraction, {
        source: result.inferenceSource,
        latencyMs: result.latencyMs,
        mode: result.mode,
        fileName: meta.fileName,
        pageCount: meta.pageCount,
        thumbBlob: meta.thumbBlob,
      });
    }
    setStatus(null);
  }

  async function onDeviceThenMaybeCloud(opts: {
    runOnDevice: () => Promise<ExtractionRun>;
    cloud: {
      kind: "image" | "pdf-text" | "pdf-images";
      payload: unknown;
      sendingImage: boolean;
      description: string;
      run: () => Promise<ExtractionRun>;
    };
    fileName: string;
    pageCount: number;
    thumbBlob?: Blob | null;
  }) {
    setBusy(true);
    setError(null);
    try {
      const ready = await ensureModel();
      if (ready) {
        const result = await opts.runOnDevice();
        if (result.extraction && !result.error) {
          await finishRun(result, opts);
          return;
        }
        setError(null);
        setStatus(
          result.error
            ? `On-device reading did not finish: ${result.error}`
            : "On-device reading was not available.",
        );
      }
      if (!navigator.onLine) {
        setError(
          "You're offline and the on-device model is not available. Reconnect, or initialise Gemini Nano in Chrome, then try again.",
        );
        return;
      }
      setPendingCloud({
        kind: opts.cloud.kind,
        payload: opts.cloud.payload,
        sendingImage: opts.cloud.sendingImage,
        description: opts.cloud.description,
        run: async () => {
          setBusy(true);
          setError(null);
          try {
            const result = await opts.cloud.run();
            await finishRun(result, opts);
            setPendingCloud(null);
          } finally {
            setBusy(false);
            setDownloadPct(null);
          }
        },
      });
    } finally {
      setBusy(false);
      setDownloadPct(null);
    }
  }

  async function handleImage(file: File, caption?: string) {
    resetView();
    if (pdf) {
      revokePdf(pdf);
      setPdf(null);
    }
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    const url = URL.createObjectURL(file);
    setPreview(url);
    setPreviewCaption(caption ?? file.name);
    await onDeviceThenMaybeCloud({
      fileName: file.name,
      pageCount: 1,
      thumbBlob: file,
      runOnDevice: () =>
        extractFromBlob(file, InferenceMode.ONLY_ON_DEVICE, file.type, {
          onProgress: (e) => {
            setEvent(e);
            if (e.stage === "stream") setPartial(e.partial);
          },
        }),
      cloud: {
        kind: "image",
        sendingImage: true,
        payload: {
          notice:
            "The compressed page image below would be sent to Firebase AI Logic (Gemini Developer API). For a real document, prefer waiting for the on-device model.",
          fileName: file.name,
          mimeType: file.type,
          fictionalSample: Boolean(caption),
        },
        description:
          "On-device reading was not available. Approving will send a compressed JPEG of this page to Firebase AI Logic in the cloud. The original file stays in this browser until then.",
        run: () =>
          extractFromBlob(file, InferenceMode.ONLY_IN_CLOUD, file.type, {
            onProgress: (e) => {
              setEvent(e);
              if (e.stage === "stream") setPartial(e.partial);
            },
          }),
      },
    });
  }

  async function runSample(sample: SampleDoc) {
    resetView();
    if (pdf) {
      revokePdf(pdf);
      setPdf(null);
    }
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview(sample.file);
    setPreviewCaption(`${sample.title} — fictional sample`);
    const blob = await fetch(sample.file).then((r) => r.blob());
    await onDeviceThenMaybeCloud({
      fileName: sample.file,
      pageCount: 1,
      thumbBlob: blob,
      runOnDevice: () =>
        extractFromUrl(sample.file, InferenceMode.ONLY_ON_DEVICE, sample.mimeType, {
          onProgress: (e) => {
            setEvent(e);
            if (e.stage === "stream") setPartial(e.partial);
          },
        }),
      cloud: {
        kind: "image",
        sendingImage: true,
        payload: {
          notice:
            "This is a fictional sample. A compressed JPEG would be sent to Firebase AI Logic.",
          sample: sample.id,
          fictional: true,
        },
        description:
          "On-device reading was not available. This sample is fictional (invented names). Approving will send a compressed page image to Firebase AI Logic.",
        run: () =>
          extractFromUrl(sample.file, InferenceMode.ONLY_IN_CLOUD, sample.mimeType, {
            onProgress: (e) => {
              setEvent(e);
              if (e.stage === "stream") setPartial(e.partial);
            },
          }),
      },
    });
  }

  async function handlePdf(file: File) {
    resetView();
    if (pdf) revokePdf(pdf);
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview(null);
    setBusy(true);
    setStatus("Reading the PDF on this device (pages are rendered here, not uploaded yet)…");
    try {
      const doc = await loadPdf(file, file.name);
      setPdf(doc);
      setPreviewCaption(`${file.name} · ${doc.pageCount} page${doc.pageCount === 1 ? "" : "s"}`);
      if (doc.bornDigital) {
        await onDeviceThenMaybeCloud({
          fileName: file.name,
          pageCount: doc.pageCount,
          thumbBlob: doc.pages[0]?.blob,
          runOnDevice: () =>
            extractFromText(doc.allRedactedText, InferenceMode.ONLY_ON_DEVICE, {
              onProgress: (e) => {
                setEvent(e);
                if (e.stage === "stream") setPartial(e.partial);
              },
            }),
          cloud: {
            kind: "pdf-text",
            sendingImage: false,
            payload: {
              notice:
                "Only the redacted text below would be sent. Page images stay in this browser.",
              fileName: file.name,
              pageCount: doc.pageCount,
              removedOnThisDevice: describeCounts(scrubTextWithCounts(doc.allText).counts),
              redactedText: doc.allRedactedText.slice(0, 8000),
              truncated: doc.allRedactedText.length > 8000,
            },
            description:
              "This PDF has selectable text. Personal-looking strings were replaced on this device. Approving sends only that redacted text, not the file or page images.",
            run: () =>
              extractFromText(doc.allRedactedText, InferenceMode.ONLY_IN_CLOUD, {
                onProgress: (e) => {
                  setEvent(e);
                  if (e.stage === "stream") setPartial(e.partial);
                },
              }),
          },
        });
      } else {
        setStatus(
          "This PDF looks like a scan (little selectable text). We can try an on-device reading of each page as an image, or send compressed pages to the cloud after you approve.",
        );
        setBusy(false);
      }
    } catch (err) {
      setError(summariseError(err));
      setBusy(false);
    }
  }

  async function readScannedPdfOnDevice() {
    if (!pdf) return;
    setBusy(true);
    setError(null);
    const ready = await ensureModel();
    if (!ready) {
      setBusy(false);
      setDownloadPct(null);
      offerScannedPdfCloud();
      return;
    }
    const parts: Extraction[] = [];
    try {
      for (const page of pdf.pages) {
        setStatus(`Reading page ${page.index} of ${pdf.pageCount} on this device…`);
        const result = await extractFromBlob(
          page.blob,
          InferenceMode.ONLY_ON_DEVICE,
          page.mimeType,
          {
            alreadyCompressed: true,
            onProgress: (e) => {
              setEvent(e);
              if (e.stage === "stream") setPartial(e.partial);
            },
          },
        );
        if (result.extraction) parts.push(result.extraction);
        else {
          setStatus(
            `Page ${page.index} could not be read on-device${result.error ? `: ${result.error}` : ""}.`,
          );
        }
      }
      if (parts.length === 0) {
        offerScannedPdfCloud();
        return;
      }
      const merged = mergeExtractions(parts);
      const fakeRun: ExtractionRun = {
        extraction: merged,
        rawText: pretty(merged),
        inferenceSource: "on_device",
        latencyMs: 0,
        mode: InferenceMode.ONLY_ON_DEVICE,
        error: null,
        imageLeftDevice: false,
        attempts: 1,
        bytesIn: 0,
        bytesOut: 0,
      };
      await finishRun(fakeRun, {
        fileName: pdf.fileName,
        pageCount: pdf.pageCount,
        thumbBlob: pdf.pages[0]?.blob,
      });
    } finally {
      setBusy(false);
      setDownloadPct(null);
    }
  }

  function offerScannedPdfCloud() {
    if (!pdf) return;
    const total = pdf.pages.reduce((n, p) => n + p.blob.size, 0);
    setPendingCloud({
      kind: "pdf-images",
      sendingImage: true,
      payload: {
        notice:
          "On-device reading was not available. Approving will send compressed JPEG images of every page listed below to Firebase AI Logic. This is a last resort for scanned PDFs.",
        fileName: pdf.fileName,
        pageCount: pdf.pageCount,
        totalBytes: total,
        pages: pdf.pages.map((p) => ({
          index: p.index,
          width: p.width,
          height: p.height,
          bytes: p.blob.size,
        })),
      },
      description: `Approving will send ${pdf.pageCount} compressed page image${pdf.pageCount === 1 ? "" : "s"} (${(total / 1024).toFixed(0)} KB in total) to Firebase AI Logic. The original PDF stays in this browser.`,
      run: async () => {
        setBusy(true);
        setError(null);
        try {
          const parts: Extraction[] = [];
          let last: ExtractionRun | null = null;
          for (const page of pdf.pages) {
            setStatus(`Cloud reading page ${page.index} of ${pdf.pageCount}…`);
            last = await extractFromBlob(
              page.blob,
              InferenceMode.ONLY_IN_CLOUD,
              page.mimeType,
              {
                alreadyCompressed: true,
                onProgress: (e) => {
                  setEvent(e);
                  if (e.stage === "stream") setPartial(e.partial);
                },
              },
            );
            if (last.extraction) parts.push(last.extraction);
            if (last.error && parts.length === 0) {
              await finishRun(last, {
                fileName: pdf.fileName,
                pageCount: pdf.pageCount,
                thumbBlob: pdf.pages[0]?.blob,
              });
              return;
            }
          }
          const merged = mergeExtractions(parts);
          await finishRun(
            {
              extraction: merged,
              rawText: pretty(merged),
              inferenceSource: "in_cloud",
              latencyMs: last?.latencyMs ?? 0,
              mode: InferenceMode.ONLY_IN_CLOUD,
              error: parts.length ? null : (last?.error ?? "No pages could be read."),
              imageLeftDevice: true,
              attempts: last?.attempts ?? 1,
              bytesIn: last?.bytesIn ?? 0,
              bytesOut: last?.bytesOut ?? 0,
            },
            {
              fileName: pdf.fileName,
              pageCount: pdf.pageCount,
              thumbBlob: pdf.pages[0]?.blob,
            },
          );
        } finally {
          setBusy(false);
          setPendingCloud(null);
        }
      },
    });
  }

  async function handleText(raw: string) {
    const trimmed = raw.trim();
    if (trimmed.length < 80) {
      setError("Paste at least a few lines of the contract (80+ characters) so there is something to read.");
      return;
    }
    resetView();
    if (pdf) {
      revokePdf(pdf);
      setPdf(null);
    }
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    setPreview(null);
    const { text: redacted, counts } = scrubTextWithCounts(trimmed);
    const removed = describeCounts(counts);
    setPreviewCaption(`Pasted text · ${trimmed.length.toLocaleString()} characters`);
    await onDeviceThenMaybeCloud({
      fileName: "Pasted contract text",
      pageCount: 1,
      runOnDevice: () =>
        extractFromText(redacted, InferenceMode.ONLY_ON_DEVICE, {
          onProgress: (e) => {
            setEvent(e);
            if (e.stage === "stream") setPartial(e.partial);
          },
        }),
      cloud: {
        kind: "pdf-text",
        sendingImage: false,
        payload: {
          notice:
            "Only the redacted text below would be sent. Your original paste stays in this browser.",
          removedOnThisDevice: removed,
          redactedText: redacted.slice(0, 8000),
          truncated: redacted.length > 8000,
        },
        description: `Personal-looking details were replaced on this device (${removed}). Approving sends only the redacted text below to Firebase AI Logic in the cloud.`,
        run: () =>
          extractFromText(redacted, InferenceMode.ONLY_IN_CLOUD, {
            onProgress: (e) => {
              setEvent(e);
              if (e.stage === "stream") setPartial(e.partial);
            },
          }),
      },
    });
  }

  async function onUpload(file: File) {
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      await handlePdf(file);
    } else {
      await handleImage(file);
    }
  }

  const extraction = run?.extraction ?? (partial && busy ? partial : null);

  return (
    <>
      <section className="hero wrap">
        <p className="kicker">Private · on-device first · fictional samples</p>
        <h1>Read this before you sign or pay.</h1>
        <p className="lede">
          Photograph a rental, a job offer with a bond, a loan sanction or an
          admission form. The first reading happens on this device. Nothing is
          sent to the cloud until you approve a redacted preview.
        </p>
        <div className="privacy-strip">
          <span aria-hidden="true">✦</span>
          <span>
            <strong>Your page stays here.</strong> A follow-up question, a
            Hindi or Tamil translation, or a multi-page PDF uses the cloud only
            after you review exactly what would leave this device. Saved
            readings live in a wallet on this computer, not on a server.
          </span>
        </div>
      </section>

      <div className="wrap">
        <Onboarding />

        {!online && (
          <div className="status-banner warn" role="status">
            You're offline. On-device reading still works if Gemini Nano is
            already on this computer. Cloud follow-ups, translations and PDF
            cloud readings will wait until you reconnect.
          </div>
        )}
        {appCheckStatus.mode === "unconfigured" && (
          <div className="status-banner warn">{appCheckStatus.message}</div>
        )}
        {appCheckStatus.mode === "debug" && (
          <div className="status-banner info">{appCheckStatus.message}</div>
        )}

        <div className="panel">
          <UploadZone onFile={(f) => void onUpload(f)} disabled={busy} />
          <details className="paste-box" open={pasteOpen} onToggle={(e) => setPasteOpen(e.currentTarget.open)}>
            <summary>Or paste the contract text</summary>
            <textarea
              aria-label="Contract text"
              placeholder="Paste a clause, a page, or the whole agreement. Names, phone numbers, emails, ID and bank numbers are replaced on this device before anything can leave it."
              rows={7}
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              disabled={busy}
            />
            <div className="row" style={{ marginTop: 10, gap: 10, alignItems: "center" }}>
              <button
                type="button"
                onClick={() => void handleText(pasted)}
                disabled={busy || pasted.trim().length === 0}
              >
                Read pasted text
              </button>
              <span className="muted">
                {pasted.trim()
                  ? `Will remove on this device: ${describeCounts(scrubTextWithCounts(pasted).counts)}`
                  : "Nothing is sent while you type."}
              </span>
            </div>
          </details>
          <p className="muted" style={{ margin: "18px 0 0" }}>
            Or try a fictional sample — every name and address is invented.
          </p>
          <div className="sample-grid">
            {SAMPLES.filter((s) => s.kind === "clean").map((s) => (
              <button
                key={s.id}
                type="button"
                className="sample-card"
                onClick={() => void runSample(s)}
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
            Photographed and scanned variants, and a latency lab, are on the{" "}
            <Link to="/nano-test">Nano test</Link> page. Readings you keep are
            in your <Link to="/wallet">wallet</Link>.
          </p>
        </div>

        {pdf && (
          <div className="panel" style={{ marginTop: 16 }}>
            <h2 className="section-title">PDF · {pdf.fileName}</h2>
            <p className="muted">
              {pdf.pageCount} page{pdf.pageCount === 1 ? "" : "s"} rendered in
              this browser.{" "}
              {pdf.bornDigital
                ? "Selectable text was found and personal-looking strings were replaced on this device."
                : "Little selectable text — this looks like a scan."}
            </p>
            <div className="pdf-strip">
              {pdf.pages.map((p) => (
                <figure key={p.index}>
                  <img src={p.previewUrl} alt={`Page ${p.index}`} />
                  <figcaption>Page {p.index}</figcaption>
                </figure>
              ))}
            </div>
            {!pdf.bornDigital && !run && (
              <div className="row" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => void readScannedPdfOnDevice()}
                  disabled={busy}
                >
                  Read each page on this device
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={offerScannedPdfCloud}
                  disabled={busy || !online}
                >
                  Review a cloud reading…
                </button>
              </div>
            )}
          </div>
        )}

        {(busy || (event && event.stage !== "done")) && (
          <div style={{ marginTop: 16 }}>
            <ProgressStatus
              event={event}
              busy={busy}
              label={status ?? "Reading the page…"}
              partial={partial}
            />
            {downloadPct != null && (
              <div className={`progress${downloadPct < 0 ? " indeterminate" : ""}`}>
                <span
                  style={downloadPct >= 0 ? { width: `${downloadPct}%` } : undefined}
                />
              </div>
            )}
            {downloadPct != null && downloadPct >= 0 && (
              <div className="muted">Model download {downloadPct.toFixed(1)}%</div>
            )}
          </div>
        )}
        {error && <div className="status-banner err">{error}</div>}
        {pendingCloud && !busy && (
          <div className="status-banner warn">
            On-device reading was not available. Review the privacy receipt to
            use the cloud, or try again after initialising Gemini Nano.
          </div>
        )}
        {saved && (
          <div className="status-banner ok">
            Saved to your wallet on this computer.{" "}
            <Link to="/wallet">Open the wallet</Link>.
          </div>
        )}

        {(preview || extraction || run) && (
          <div className="results">
            {preview && (
              <figure className="preview-frame">
                <img src={preview} alt="The page being read" />
                <figcaption>{previewCaption}</figcaption>
              </figure>
            )}
            {extraction && (
              <div>
                <ResultsCards
                  extraction={extraction}
                  source={run?.inferenceSource ?? "unknown"}
                  latencyMs={run?.latencyMs ?? 0}
                  mode={run?.mode}
                />
                {run?.inferenceSource === "in_cloud" && !run.imageLeftDevice && (
                  <div className="status-banner info">
                    This reading used Firebase AI Logic in the cloud, after your
                    approval. Only the redacted text from the privacy receipt
                    was sent — no file, no page image.
                  </div>
                )}
                {run?.inferenceSource === "on_device" && (
                  <div className="status-banner ok">
                    Read by Gemini Nano on this device. Nothing left this
                    computer.
                  </div>
                )}
                {run?.imageLeftDevice && (
                  <div className="status-banner warn">
                    This reading used the cloud, so a compressed page image was
                    sent to Firebase AI Logic. For a real document, prefer the
                    on-device model.
                  </div>
                )}
                <DeadlineList extraction={extraction} />
                {run?.extraction && <FollowUpPanel extraction={run.extraction} />}
              </div>
            )}
          </div>
        )}

        {recent.length > 0 && (
          <section className="wallet-preview" aria-labelledby="wallet-preview-title">
            <div className="toolbar">
              <h2 id="wallet-preview-title" className="section-title">
                On this device
              </h2>
              <Link to="/wallet">Open wallet</Link>
            </div>
            <div className="sample-grid">
              {recent.map((d) => (
                <Link key={d.id} to="/wallet" className="sample-card wallet-mini">
                  {d.thumbnail ? (
                    <img src={d.thumbnail} alt="" />
                  ) : (
                    <div className="thumb-fallback" />
                  )}
                  <div className="meta">
                    <h3>{d.title}</h3>
                    <p>
                      {new Date(d.savedAt).toLocaleString("en-IN")} ·{" "}
                      {d.source === "on_device" ? "On-device" : "Cloud"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <Disclaimer />
      </div>

      <PrivacyReceipt
        open={pendingCloud != null}
        payload={pendingCloud?.payload ?? {}}
        sendingImage={pendingCloud?.sendingImage ?? false}
        description={pendingCloud?.description}
        approveLabel="Approve and run"
        onApprove={() => {
          if (!pendingCloud) return;
          const run = pendingCloud.run;
          setPendingCloud(null);
          void run();
        }}
        onClose={() => setPendingCloud(null)}
        busy={busy}
      />
    </>
  );
}

function mergeExtractions(parts: Extraction[]): Extraction {
  if (parts.length === 1) return parts[0];
  const base: Extraction = { ...EMPTY_EXTRACTION, ...parts[0] };
  for (const p of parts.slice(1)) {
    base.parties = [...base.parties, ...p.parties];
    base.amounts = [...base.amounts, ...p.amounts];
    base.dates = [...base.dates, ...p.dates];
    base.deadlines = [...base.deadlines, ...p.deadlines];
    base.penalties = [...base.penalties, ...p.penalties];
    base.riskFlags = [...base.riskFlags, ...p.riskFlags];
    if (!base.lockInPeriod) base.lockInPeriod = p.lockInPeriod;
    if (!base.noticePeriod) base.noticePeriod = p.noticePeriod;
    if (p.summary) base.summary = `${base.summary} ${p.summary}`.trim();
    if (p.redactedPreview) {
      base.redactedPreview = `${base.redactedPreview} ${p.redactedPreview}`.trim();
    }
    base.piiFound = [...base.piiFound, ...p.piiFound];
  }
  return base;
}
