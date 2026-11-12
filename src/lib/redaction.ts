import type { Extraction } from "./types";

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE = /(?:\+91[-\s]?)?[6-9]\d{9}\b/g;
const AADHAAR = /\b\d{4}\s?\d{4}\s?\d{4}\b/g;
const PAN = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const ACCOUNT = /\b\d{11,18}\b/g;

export function scrubText(text: string): string {
  return text
    .replace(EMAIL, "[EMAIL]")
    .replace(PAN, "[ID]")
    .replace(AADHAAR, "[ID]")
    .replace(PHONE, "[PHONE]")
    .replace(ACCOUNT, "[ACCOUNT]");
}

/**
 * Build the payload that may leave the device. Names are replaced with
 * placeholders; residual contact-shaped strings are scrubbed on the client.
 * The original image is never included in this payload.
 */
export function redactedPayload(extraction: Extraction): Record<string, unknown> {
  const parties = extraction.parties.map((p) => ({
    role: p.role,
    name: `[${(p.role || "PARTY").toUpperCase().replace(/\s+/g, "_")}]`,
  }));

  return {
    documentType: extraction.documentType,
    title: scrubText(extraction.title),
    parties,
    amounts: extraction.amounts.map((a) => ({
      label: a.label,
      value: a.value,
      currency: a.currency,
    })),
    dates: extraction.dates,
    deadlines: extraction.deadlines,
    noticePeriod: extraction.noticePeriod,
    lockInPeriod: extraction.lockInPeriod,
    penalties: extraction.penalties,
    riskFlags: extraction.riskFlags.map((r) => ({
      severity: r.severity,
      headline: r.headline,
      plainLanguage: scrubText(r.plainLanguage),
      clauseHint: r.clauseHint,
    })),
    summary: extraction.redactedPreview || scrubText(extraction.summary),
    jurisdiction: extraction.jurisdiction,
    piiTypesStripped: extraction.piiFound.map((p) => p.type),
    notice:
      "This payload was redacted on the device. It is not legal advice. It may still contain errors.",
  };
}

export function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}
