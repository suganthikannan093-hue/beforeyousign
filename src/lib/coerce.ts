import {
  EMPTY_EXTRACTION,
  type DeadlineKind,
  type DocumentType,
  type Extraction,
  type RiskSeverity,
} from "./types";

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

function asDocType(value: unknown): DocumentType {
  return value === "rental_agreement" ||
    value === "job_offer" ||
    value === "loan_sanction" ||
    value === "admission_form" ||
    value === "other"
    ? value
    : "other";
}

function asKind(value: unknown): DeadlineKind {
  return value === "notice" ||
    value === "rent_due" ||
    value === "refund_cutoff" ||
    value === "lock_in_end" ||
    value === "joining" ||
    value === "payment_due" ||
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
    deadlines: asArray(o.deadlines).map((p) => {
      const x = (p ?? {}) as Record<string, unknown>;
      return {
        kind: asKind(x.kind),
        label: asString(x.label),
        dateText: asString(x.dateText) || asString(x.value),
        isoDate: asString(x.isoDate),
      };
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

export function parseJsonLoose(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) return JSON.parse(fenced[1].trim());
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("The model did not return valid JSON.");
  }
}
