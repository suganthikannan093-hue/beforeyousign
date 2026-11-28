import { useState } from "react";
import { toPlainText } from "../lib/plainText";
import type { Extraction, FollowUpLang, ProgressEvent } from "../lib/types";
import { redactedPayload } from "../lib/redaction";
import { PrivacyReceipt } from "./PrivacyReceipt";
import { ProgressStatus } from "./ProgressStatus";
import { cloudFollowUp, translateExtraction } from "../firebase/ai";
import { summariseError } from "../lib/promptApi";
import { useOnline } from "../lib/offline";

const BASE_SUGGESTIONS = [
  "Which clauses should I ask to change before signing?",
  "What is the most expensive thing that can go wrong for me?",
  "Which dates should I put in my calendar?",
];

function suggestionsFor(extraction: Extraction): string[] {
  const top =
    extraction.riskFlags.find((r) => r.severity === "high") ??
    extraction.riskFlags[0];
  const extra = top?.headline
    ? [`Explain in simple words: “${top.headline.replace(/[.?!]+$/, "")}”`]
    : [];
  return [...BASE_SUGGESTIONS, ...extra];
}

export function FollowUpPanel({ extraction }: { extraction: Extraction }) {
  const online = useOnline();
  const payload = redactedPayload(extraction);
  const suggestions = suggestionsFor(extraction);
  const [question, setQuestion] = useState(suggestions[0]);
  const [lang, setLang] = useState<FollowUpLang>("en");
  const [receipt, setReceipt] = useState<"ask" | "translate" | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [translation, setTranslation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [event, setEvent] = useState<ProgressEvent | null>(null);

  async function ask() {
    setBusy(true);
    setError(null);
    setEvent(null);
    try {
      const result = await cloudFollowUp(payload, question, {
        lang,
        onProgress: setEvent,
      });
      setAnswer(toPlainText(result.text));
      setReceipt(null);
    } catch (err) {
      setError(summariseError(err));
    } finally {
      setBusy(false);
      setEvent(null);
    }
  }

  async function translate(to: Exclude<FollowUpLang, "en">) {
    setBusy(true);
    setError(null);
    setEvent(null);
    try {
      const result = await translateExtraction(payload, to, setEvent);
      setTranslation(toPlainText(result.text));
      setReceipt(null);
    } catch (err) {
      setError(summariseError(err));
    } finally {
      setBusy(false);
      setEvent(null);
    }
  }

  return (
    <div className="card" id="follow-up">
      <h3>Ask a follow-up in the cloud</h3>
      <p className="muted">
        Only a redacted summary is sent, after you approve the privacy receipt.
        The original page stays here.
      </p>
      {!online && (
        <div className="status-banner warn">
          You're offline. Follow-up questions and translations need a
          connection. The reading on this page is still on your device.
        </div>
      )}
      <div className="suggest-row">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            className={`chip ${question === s ? "chip-on" : ""}`}
            onClick={() => setQuestion(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="followup">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          aria-label="Follow-up question"
        />
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as FollowUpLang)}
          aria-label="Answer language"
        >
          <option value="en">English</option>
          <option value="hi">Hindi</option>
          <option value="ta">Tamil</option>
        </select>
        <button
          type="button"
          onClick={() => setReceipt("ask")}
          disabled={!question.trim() || !online || busy}
        >
          Review &amp; ask
        </button>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button
          type="button"
          className="secondary"
          disabled={!online || busy}
          onClick={() => {
            setLang("hi");
            setReceipt("translate");
          }}
        >
          Translate to Hindi
        </button>
        <button
          type="button"
          className="secondary"
          disabled={!online || busy}
          onClick={() => {
            setLang("ta");
            setReceipt("translate");
          }}
        >
          Translate to Tamil
        </button>
      </div>
      <ProgressStatus event={event} busy={busy} label="Asking in the cloud…" />
      {error && <div className="status-banner err">{error}</div>}
      {answer && (
        <div className="answer" tabIndex={0}>
          {answer}
        </div>
      )}
      {translation && (
        <div className="answer" tabIndex={0} lang={lang === "hi" ? "hi" : "ta"}>
          {translation}
        </div>
      )}
      <PrivacyReceipt
        open={receipt != null}
        payload={payload}
        sendingImage={false}
        approveLabel={
          receipt === "translate" ? "Send and translate" : "Send the redacted summary"
        }
        description={
          receipt === "translate"
            ? "Only this redacted summary would be sent to Firebase AI Logic so it can be translated. The original page stays in this browser."
            : undefined
        }
        onApprove={() => {
          if (receipt === "translate") {
            void translate(lang === "en" ? "hi" : lang);
          } else {
            void ask();
          }
        }}
        onClose={() => setReceipt(null)}
        busy={busy}
      />
    </div>
  );
}
