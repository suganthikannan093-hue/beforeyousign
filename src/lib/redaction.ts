import type { Extraction } from "./types";

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
// Indian-style 10-digit mobiles and 12-digit Aadhaar-like groups, plus PAN-like.
const PHONE = /(?:\+91[-\s]?)?[6-9]\d{9}\b/g;
const AADHAAR = /\b\d{4}\s?\d{4}\s?\d{4}\b/g;
const PAN = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const ACCOUNT = /\b\d{11,18}\b/g;

function scrub(text: string): string {
  return text
    .replace(EMAIL, "[EMAIL]")
    .replace(PAN, "[ID]")
    .replace(AADHAAR, "[ID]")
    .replace(PHONE, "[PHONE]")
    .replace(ACCOUNT, "[ACCOUNT]");
}

/**
 * Build the payload that may leave the device. Names are replaced with the
 * model's placeholders when available; residual contact-shaped strings are
 * scrubbed on the client as a second pass. The original image is never
 * included.
 */
export function redactedPayload(extraction: Extraction): Record<string, unknown> {
  const nameMap = new Map<string, string>();
  for (const item of extraction.piiFound) {
    if (item.type === "person_name" || item.type === "organisation") {
      nameMap.set(item.redactedAs, item.redactedAs);
    }
  }

  const parties = extraction.parties.map((p) => {
    const placeholder =
      extraction.piiFound.find(
        (item) =>
          item.redactedAs &&
          p.name &&
          item.type.toLowerCase().includes("name"),
      )?.redactedAs ?? `[${(p.role || "PARTY").toUpperCase().replace(/\s+/g, "_")}]`;
    return { role: p.role, name: placeholder };
  });

  return {
    documentType: extraction.documentType,
    title: scrub(extraction.title),
    parties,
    amounts: extraction.amounts.map((a) => ({
      label: a.label,
      value: a.value,
      currency: a.currency,
    })),
    dates: extraction.dates,
    noticePeriod: extraction.noticePeriod,
    lockInPeriod: extraction.lockInPeriod,
    penalties: extraction.penalties,
    riskFlags: extraction.riskFlags.map((r) => ({
      severity: r.severity,
      headline: r.headline,
      plainLanguage: scrub(r.plainLanguage),
      clauseHint: r.clauseHint,
    })),
    summary: extraction.redactedPreview || scrub(extraction.summary),
    jurisdiction: extraction.jurisdiction,
    piiTypesStripped: extraction.piiFound.map((p) => p.type),
    notice:
      "This payload was redacted on the device. It is not legal advice. It may still contain errors.",
  };
}

export function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}
