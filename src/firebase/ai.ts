import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  ThinkingLevel,
  type GenerativeModel,
  type Part,
} from "firebase/ai";
import { firebaseApp } from "./app";
import { CLOUD_MODEL } from "./config";
import { extractionSchema } from "../lib/schema";
import {
  EMPTY_EXTRACTION,
  type ExtractionRun,
  type FollowUpLang,
  type InferenceSourceLabel,
  type ProgressEvent,
} from "../lib/types";
import { blobToInlinePart, fetchAsBlob } from "../lib/files";
import { compressImageForModel } from "../lib/compress";
import { coerceExtraction, parseJsonLoose } from "../lib/coerce";
import { parsePartialExtraction } from "../lib/partialJson";
import { withRetry } from "../lib/retry";
import { summariseError } from "../lib/promptApi";

/**
 * Gemini Developer API backend. All inference — on-device and cloud — goes
 * through Firebase AI Logic. No other model APIs are used.
 *
 * Cloud model is gemini-3.5-flash-lite, the documented default and the
 * "high-volume, cost-sensitive" Gemini 3 workhorse (billing not required).
 * Faster than gemini-3.8-flash for this structured-extraction task.
 *
 * Docs verified 12 Nov 2026:
 *   https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
 *   https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options
 *   https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output
 *   https://firebase.google.com/docs/ai-logic/models
 */
export const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });

export const EXTRACTION_PROMPT = `You are BeforeYouSign. You are not a lawyer. Extract one contract or form page. Use only visible text. Empty string or array if a field is missing. Write every risk in plain everyday language, e.g. "Leaving before 11 months costs your full deposit." In redactedPreview and piiFound, replace names, addresses, phones, emails and IDs with placeholders. For deadlines, set isoDate to YYYY-MM-DD when a calendar date is written; otherwise leave isoDate empty. Recurring dues (rent on the 5th) use kind rent_due and describe the recurrence in dateText.`;

export const FOLLOWUP_PROMPT = `You are BeforeYouSign. You are not a lawyer. Using only the redacted contract summary you are given, answer the user's question in plain language. If something is unclear or missing, say so. Never ask for the original document or for personal details. End with the sentence "This is not legal advice."`;

const modelCache = new Map<InferenceMode, GenerativeModel>();

function generationConfig() {
  return {
    responseMimeType: "application/json" as const,
    responseSchema: extractionSchema,
    maxOutputTokens: 1536,
    thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
  };
}

export function getExtractionModel(mode: InferenceMode): GenerativeModel {
  const cached = modelCache.get(mode);
  if (cached) return cached;

  const model = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: CLOUD_MODEL,
      generationConfig: generationConfig(),
    },
    onDeviceParams: {
      promptOptions: { responseConstraint: extractionSchema },
      createOptions: {
        expectedInputs: [
          { type: "image" },
          { type: "text", languages: ["en"] },
        ],
        expectedOutputs: [{ type: "text", languages: ["en"] }],
      },
    },
  });
  modelCache.set(mode, model);
  return model;
}

export function getFollowUpModel(): GenerativeModel {
  return getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: CLOUD_MODEL,
      generationConfig: {
        maxOutputTokens: 1024,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    },
  });
}

let deviceInit: Promise<void> | null = null;

/**
 * Starts (or waits for) the on-device model download. Must be called from a
 * user gesture such as a button click, before generateContent().
 * The callback receives a 0–1 progress fraction.
 */
export function initializeOnDevice(
  onProgress?: (fraction: number) => void,
): Promise<void> {
  if (!deviceInit) {
    const model = getExtractionModel(InferenceMode.PREFER_ON_DEVICE);
    deviceInit = model
      .initializeDeviceModel((val) => {
        onProgress?.(val);
      })
      .catch((err) => {
        deviceInit = null;
        throw err;
      });
  } else if (onProgress) {
    onProgress(-1);
  }
  return deviceInit;
}

export function normalizeSource(raw: unknown): InferenceSourceLabel {
  if (raw === InferenceSource.ON_DEVICE || raw === "on_device" || raw === "ON_DEVICE") {
    return "on_device";
  }
  if (raw === InferenceSource.IN_CLOUD || raw === "in_cloud" || raw === "IN_CLOUD") {
    return "in_cloud";
  }
  return "unknown";
}

function explainAiError(err: unknown): string {
  const message = summariseError(err);
  const lower = message.toLowerCase();
  if (
    lower.includes("app check") ||
    lower.includes("appcheck") ||
    lower.includes("403") ||
    lower.includes("unauthenticated") ||
    lower.includes("attestation")
  ) {
    return (
      "The cloud did not accept this browser's security check (Firebase App Check), so nothing was analysed in the cloud. Reload the page and try again in a normal Chrome window. On-device reading does not need this check. " +
      `(Details for developers: ${message} — on localhost, safelist an App Check debug token; see the README.)`
    );
  }
  if (lower.includes("only_on_device") || lower.includes("on-device") || lower.includes("not available")) {
    return (
      "On-device inference is not available right now. " +
      message +
      " Enable the Chrome flag, initialise the model, or run in the cloud after approving the privacy receipt."
    );
  }
  if (/\b(500|503|429|high demand|overloaded|try again later)\b/i.test(message)) {
    return (
      "The cloud model is busy right now. " +
      message +
      " BeforeYouSign will retry automatically; if it still fails, wait a moment and try again."
    );
  }
  return message;
}

export { explainAiError };

interface ExtractOpts {
  mode: InferenceMode;
  mimeType?: string;
  onProgress?: (event: ProgressEvent) => void;
  /** Skip compression (already compressed). */
  alreadyCompressed?: boolean;
  /** Prefer streaming for progressive UI. Defaults to true for cloud modes. */
  stream?: boolean;
}

function isStreamParseError(err: unknown): boolean {
  const msg = summariseError(err).toLowerCase();
  return (
    msg.includes("parse-failed") ||
    msg.includes("parse stream") ||
    msg.includes("parsing json response")
  );
}

/**
 * Stream when we can (progressive UI). Gemini 3 thought-signature tails
 * sometimes leave leftover SSE that the SDK reports as AI/parse-failed
 * even after a 200. If we already have usable text, keep it; otherwise
 * fall back to a non-stream generateContent call.
 */
async function generateOrStream(
  model: GenerativeModel,
  parts: Array<string | Part>,
  useStream: boolean,
  onProgress?: (event: ProgressEvent) => void,
  parsePartial = true,
): Promise<{ rawText: string; inferenceSource: InferenceSourceLabel }> {
  if (!useStream) {
    const result = await model.generateContent(parts);
    return {
      rawText: result.response.text(),
      inferenceSource: normalizeSource(result.response.inferenceSource),
    };
  }
  let rawText = "";
  try {
    const stream = await model.generateContentStream(parts);
    for await (const chunk of stream.stream) {
      rawText += chunk.text();
      onProgress?.({
        stage: "stream",
        raw: rawText,
        partial: parsePartial ? parsePartialExtraction(rawText) : null,
      });
    }
    const final = await stream.response;
    return {
      rawText: final.text() || rawText,
      inferenceSource: normalizeSource(final.inferenceSource),
    };
  } catch (err) {
    if (isStreamParseError(err) && rawText.trim()) {
      const usable = parseJsonLoose(rawText);
      if (usable || !parsePartial) {
        return { rawText, inferenceSource: "in_cloud" };
      }
    }
    if (isStreamParseError(err)) {
      return generateOrStream(model, parts, false, onProgress, parsePartial);
    }
    throw err;
  }
}

async function runOnce(
  part: Part,
  mode: InferenceMode,
  useStream: boolean,
  onProgress?: (event: ProgressEvent) => void,
): Promise<{ rawText: string; inferenceSource: InferenceSourceLabel }> {
  return generateOrStream(
    getExtractionModel(mode),
    [EXTRACTION_PROMPT, part],
    useStream,
    onProgress,
    true,
  );
}

export async function extractFromBlob(
  blob: Blob,
  mode: InferenceMode,
  mimeType?: string,
  opts: Omit<ExtractOpts, "mode" | "mimeType"> = {},
): Promise<ExtractionRun> {
  return extractFromBlobWithOptions(blob, { ...opts, mode, mimeType });
}

export async function extractFromBlobWithOptions(
  blob: Blob,
  opts: ExtractOpts,
): Promise<ExtractionRun> {
  const { mode, onProgress } = opts;
  const started = performance.now();
  let attempts = 0;
  let bytesIn = blob.size;
  let bytesOut = blob.size;
  const imageMayLeave =
    mode === InferenceMode.ONLY_IN_CLOUD ||
    mode === InferenceMode.PREFER_IN_CLOUD ||
    mode === InferenceMode.PREFER_ON_DEVICE;
  const useStream =
    opts.stream ??
    (mode === InferenceMode.ONLY_IN_CLOUD || mode === InferenceMode.PREFER_IN_CLOUD);

  try {
    let work = blob;
    let mime = opts.mimeType ?? blob.type;
    if (!opts.alreadyCompressed && (mime.startsWith("image/") || !mime)) {
      const compressed = await compressImageForModel(blob);
      bytesIn = compressed.bytesIn;
      bytesOut = compressed.bytesOut;
      work = compressed.blob;
      mime = compressed.mimeType;
      onProgress?.({ stage: "compress", bytesIn, bytesOut });
    }
    const part = (await blobToInlinePart(work, mime)) as Part;

    const { rawText, inferenceSource } = await withRetry(
      async (attempt) => {
        attempts = attempt;
        onProgress?.({ stage: "request", attempt });
        return runOnce(part, mode, useStream, onProgress);
      },
      {
        onRetry: ({ attempt, max, delayMs, error }) => {
          onProgress?.({
            stage: "retry",
            attempt,
            max,
            delayMs,
            message: explainAiError(error),
          });
        },
      },
    );

    const extraction = coerceExtraction(parseJsonLoose(rawText));
    onProgress?.({ stage: "done" });
    return {
      extraction,
      rawText,
      inferenceSource,
      latencyMs: Math.round(performance.now() - started),
      mode,
      error: null,
      imageLeftDevice: inferenceSource === "in_cloud",
      attempts,
      bytesIn,
      bytesOut,
    };
  } catch (err) {
    onProgress?.({ stage: "done" });
    return {
      extraction: null,
      rawText: "",
      inferenceSource: "unknown",
      latencyMs: Math.round(performance.now() - started),
      mode,
      error: explainAiError(err),
      imageLeftDevice: imageMayLeave,
      attempts,
      bytesIn,
      bytesOut,
    };
  }
}

export async function extractFromUrl(
  url: string,
  mode: InferenceMode,
  mimeType?: string,
  opts: Omit<ExtractOpts, "mode" | "mimeType"> = {},
): Promise<ExtractionRun> {
  const blob = await fetchAsBlob(url);
  return extractFromBlobWithOptions(blob, {
    ...opts,
    mode,
    mimeType: mimeType ?? blob.type,
  });
}

export async function extractFromText(
  text: string,
  mode: InferenceMode,
  opts: { onProgress?: (event: ProgressEvent) => void } = {},
): Promise<ExtractionRun> {
  const started = performance.now();
  let attempts = 0;
  try {
    const model = getExtractionModel(mode);
    const prompt = `${EXTRACTION_PROMPT}

Document text (already on the device; personal details may have been replaced with placeholders):
${text}`;
    const { rawText, inferenceSource } = await withRetry(
      async (attempt) => {
        attempts = attempt;
        opts.onProgress?.({ stage: "request", attempt });
        return generateOrStream(model, [prompt], true, opts.onProgress, true);
      },
      {
        onRetry: ({ attempt, max, delayMs, error }) => {
          opts.onProgress?.({
            stage: "retry",
            attempt,
            max,
            delayMs,
            message: explainAiError(error),
          });
        },
      },
    );
    opts.onProgress?.({ stage: "done" });
    return {
      extraction: coerceExtraction(parseJsonLoose(rawText)),
      rawText,
      inferenceSource,
      latencyMs: Math.round(performance.now() - started),
      mode,
      error: null,
      imageLeftDevice: false,
      attempts,
      bytesIn: text.length,
      bytesOut: text.length,
    };
  } catch (err) {
    opts.onProgress?.({ stage: "done" });
    return {
      extraction: null,
      rawText: "",
      inferenceSource: "unknown",
      latencyMs: Math.round(performance.now() - started),
      mode,
      error: explainAiError(err),
      imageLeftDevice: false,
      attempts,
      bytesIn: text.length,
      bytesOut: text.length,
    };
  }
}

export async function cloudFollowUp(
  redacted: Record<string, unknown>,
  question: string,
  opts: {
    lang?: FollowUpLang;
    onProgress?: (event: ProgressEvent) => void;
  } = {},
): Promise<{ text: string; latencyMs: number; inferenceSource: InferenceSourceLabel }> {
  const started = performance.now();
  const langHint =
    opts.lang === "hi"
      ? "Reply in Hindi (Devanagari). Keep numbers, amounts and dates as written."
      : opts.lang === "ta"
        ? "Reply in Tamil. Keep numbers, amounts and dates as written."
        : "Reply in clear English.";
  const prompt = `${FOLLOWUP_PROMPT} ${langHint}

Redacted contract summary (JSON):
${JSON.stringify(redacted)}

User question:
${question}`;

  const text = await withRetry(
    async (attempt) => {
      opts.onProgress?.({ stage: "request", attempt });
      const model = getFollowUpModel();
      const result = await generateOrStream(
        model,
        [prompt],
        true,
        opts.onProgress,
        false,
      );
      return result.rawText;
    },
    {
      onRetry: ({ attempt, max, delayMs, error }) => {
        opts.onProgress?.({
          stage: "retry",
          attempt,
          max,
          delayMs,
          message: explainAiError(error),
        });
      },
    },
  );
  opts.onProgress?.({ stage: "done" });
  return {
    text,
    latencyMs: Math.round(performance.now() - started),
    inferenceSource: "in_cloud",
  };
}

export async function translateExtraction(
  redacted: Record<string, unknown>,
  lang: Exclude<FollowUpLang, "en">,
  onProgress?: (event: ProgressEvent) => void,
): Promise<{ text: string; latencyMs: number }> {
  const question =
    lang === "hi"
      ? "Translate the summary and every risk flag into clear Hindi. Keep every amount, date, percentage and proper-noun placeholder unchanged. Do not add legal advice."
      : "Translate the summary and every risk flag into clear Tamil. Keep every amount, date, percentage and proper-noun placeholder unchanged. Do not add legal advice.";
  const result = await cloudFollowUp(redacted, question, { lang, onProgress });
  return { text: result.text, latencyMs: result.latencyMs };
}

export { InferenceMode, EMPTY_EXTRACTION };
