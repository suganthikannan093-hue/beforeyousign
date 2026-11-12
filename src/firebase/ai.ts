import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
  type Part,
} from "firebase/ai";
import { firebaseApp } from "./app";
import { CLOUD_MODEL } from "./config";
import { extractionSchema } from "../lib/schema";
import {
  EMPTY_EXTRACTION,
  type Extraction,
  type ExtractionRun,
  type InferenceSourceLabel,
  type RiskSeverity,
} from "../lib/types";
import { blobToInlinePart, fetchAsBlob } from "../lib/files";
import { summariseError } from "../lib/promptApi";

/**
 * Gemini Developer API backend (Spark / no-billing). All inference — on-device
 * and cloud — goes through Firebase AI Logic. No other model APIs are used.
 *
 * Docs verified 12 Nov 2026:
 *   https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
 *   https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options
 *   https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output
 */
export const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });

export const EXTRACTION_PROMPT = `You are BeforeYouSign, a privacy-first reader of contracts and forms. You are not a lawyer and must not give legal advice.

Read the single page in the image. Extract only what is visibly written. If a field is not on the page, use an empty string or an empty array.

Explain every important risk in plain, everyday language, as if talking to someone about to sign. Example: "Leaving before 11 months costs your full deposit."

The page may be a fictional sample, a photo taken at an angle, or a scan. Treat the text as a real contract for extraction purposes. Return JSON that matches the given schema. In redactedPreview and piiFound, never repeat personal names, addresses, phone numbers, emails or identity numbers — replace them with placeholders.`;

export const FOLLOWUP_PROMPT = `You are BeforeYouSign. You are not a lawyer. Using only the redacted contract summary you are given, answer the user's question in plain language. If something is unclear or missing, say so. Never ask for the original document or for personal details. End with the sentence "This is not legal advice."`;

const modelCache = new Map<InferenceMode, GenerativeModel>();

export function getExtractionModel(mode: InferenceMode): GenerativeModel {
  const cached = modelCache.get(mode);
  if (cached) return cached;

  const model = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: CLOUD_MODEL,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: extractionSchema,
        temperature: 0.2,
      },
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
      generationConfig: { temperature: 0.3 },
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
    // A download is already in flight; the SDK only accepts one monitor.
    // Surface an indeterminate state to the UI.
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

function parseJson(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      return JSON.parse(fenced[1].trim());
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("The model did not return valid JSON.");
  }
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asSeverity(value: unknown): RiskSeverity {
  return value === "high" || value === "medium" || value === "low" || value === "info"
    ? value
    : "info";
}

function asDocType(value: unknown): Extraction["documentType"] {
  return value === "rental_agreement" ||
    value === "job_offer" ||
    value === "loan_sanction" ||
    value === "admission_form" ||
    value === "other"
    ? value
    : "other";
}

export function coerceExtraction(input: unknown): Extraction {
  if (!input || typeof input !== "object") return { ...EMPTY_EXTRACTION };
  const o = input as Record<string, unknown>;
  return {
    documentType: asDocType(o.documentType),
    title: asString(o.title),
    parties: asArray(o.parties).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return { role: asString(x.role), name: asString(x.name) };
    }),
    amounts: asArray(o.amounts).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return {
        label: asString(x.label),
        value: asString(x.value),
        currency: asString(x.currency) || "INR",
      };
    }),
    dates: asArray(o.dates).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return { label: asString(x.label), value: asString(x.value) };
    }),
    noticePeriod: asString(o.noticePeriod),
    lockInPeriod: asString(o.lockInPeriod),
    penalties: asArray(o.penalties).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return { trigger: asString(x.trigger), consequence: asString(x.consequence) };
    }),
    riskFlags: asArray(o.riskFlags).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return {
        severity: asSeverity(x.severity),
        headline: asString(x.headline),
        plainLanguage: asString(x.plainLanguage),
        clauseHint: asString(x.clauseHint),
      };
    }),
    summary: asString(o.summary),
    redactedPreview: asString(o.redactedPreview),
    piiFound: asArray(o.piiFound).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return { type: asString(x.type), redactedAs: asString(x.redactedAs) };
    }),
    jurisdiction: asString(o.jurisdiction),
  };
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
      "Cloud inference was blocked by Firebase App Check. " +
      message +
      " On-device inference does not need App Check. For cloud, register a reCAPTCHA Enterprise site key (production) or safelist a debug token (localhost). See the README."
    );
  }
  if (lower.includes("only_on_device") || lower.includes("on-device") || lower.includes("not available")) {
    return (
      "On-device inference is not available right now. " +
      message +
      " Enable the Chrome flag, initialise the model, or run in the cloud after approving the privacy receipt."
    );
  }
  return message;
}

export async function extractFromBlob(
  blob: Blob,
  mode: InferenceMode,
  mimeType?: string,
): Promise<ExtractionRun> {
  const started = performance.now();
  const imageLeftDevice =
    mode === InferenceMode.ONLY_IN_CLOUD ||
    mode === InferenceMode.PREFER_IN_CLOUD ||
    mode === InferenceMode.PREFER_ON_DEVICE;
  try {
    const part = await blobToInlinePart(blob, mimeType ?? blob.type);
    const model = getExtractionModel(mode);
    const result = await model.generateContent([EXTRACTION_PROMPT, part as Part]);
    const rawText = result.response.text();
    const inferenceSource = normalizeSource(result.response.inferenceSource);
    const extraction = coerceExtraction(parseJson(rawText));
    return {
      extraction,
      rawText,
      inferenceSource,
      latencyMs: Math.round(performance.now() - started),
      mode,
      error: null,
      imageLeftDevice: inferenceSource === "in_cloud",
    };
  } catch (err) {
    return {
      extraction: null,
      rawText: "",
      inferenceSource: "unknown",
      latencyMs: Math.round(performance.now() - started),
      mode,
      error: explainAiError(err),
      imageLeftDevice: imageLeftDevice,
    };
  }
}

export async function extractFromUrl(
  url: string,
  mode: InferenceMode,
  mimeType?: string,
): Promise<ExtractionRun> {
  const blob = await fetchAsBlob(url);
  return extractFromBlob(blob, mode, mimeType ?? blob.type);
}

export async function cloudFollowUp(
  redacted: Record<string, unknown>,
  question: string,
): Promise<{ text: string; latencyMs: number; inferenceSource: InferenceSourceLabel }> {
  const started = performance.now();
  const model = getFollowUpModel();
  const prompt = `${FOLLOWUP_PROMPT}

Redacted contract summary (JSON):
${JSON.stringify(redacted, null, 2)}

User question:
${question}`;
  const result = await model.generateContent(prompt);
  return {
    text: result.response.text(),
    latencyMs: Math.round(performance.now() - started),
    inferenceSource: normalizeSource(result.response.inferenceSource) || "in_cloud",
  };
}

export { InferenceMode };
