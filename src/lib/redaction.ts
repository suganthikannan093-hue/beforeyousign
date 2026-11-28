import type { Extraction } from "./types";

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const UPI = /\b[a-z0-9._-]{2,}@(?:ok)?[a-z]{2,}\b/gi;
const PHONE = /(?:\+91[-\s]?)?[6-9]\d{9}\b|(?:\+91[-\s]?)?[6-9]\d{4}[-\s]\d{5}\b/g;
const AADHAAR = /\b\d{4}\s?\d{4}\s?\d{4}\b/g;
const PAN = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const GSTIN = /\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]\b/g;
const IFSC = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const ACCOUNT = /\b\d{11,18}\b/g;
const PINCODE = /\b(?:PIN|Pin|pin)?\s?[1-9]\d{2}\s?\d{3}\b(?=\s*[.,)\n]|\s*$)/g;
/** "Mr. Arjun Mehta", "Ms Kavya R. Iyer", "Dr. S. Nair" */
const HONORIFIC_NAME =
  /\b(?:Mr|Mrs|Ms|Miss|Dr|Shri|Smt|Kumari)\.?\s+(?:[A-Z][a-z]*\.?[ \t]?){1,4}/g;
/** "Name: Arjun Mehta", "Landlord: Kavya Iyer" — label kept, value removed. */
const LABELLED_NAME =
  /\b(?<![A-Za-z])(Name|Full name|Licensor|Licensee|Landlord|Tenant|Owner|Client|Freelancer|Contractor|Employee|Borrower|Guarantor|Witness|Signed by|Signature)([ \t]*[:\-–][ \t]*)(?:[A-Z][a-zA-Z.'-]*[ \t]?){1,4}/g;
/** "Address: 14, Lake View Road, ..." up to the end of the line. */
const LABELLED_ADDRESS =
  /\b(Address|Registered office|Residing at|Resident of)((?<=t|f)[ \t]*[:\-–]?[ \t]+|[ \t]*[:\-–][ \t]*)[^\n]{4,100}(?=\n|$)/gim;

export type PiiKind =
  | "email"
  | "upi"
  | "phone"
  | "id"
  | "account"
  | "name"
  | "address"
  | "pincode";

export interface ScrubResult {
  text: string;
  counts: Partial<Record<PiiKind, number>>;
}

/**
 * Client-side PII scrub. Runs in the browser before anything can be sent to
 * the cloud. Heuristic, not perfect — the privacy receipt always shows the
 * exact text so the user can cancel.
 */
export function scrubTextWithCounts(text: string): ScrubResult {
  const counts: Partial<Record<PiiKind, number>> = {};
  const bump = (k: PiiKind) => (counts[k] = (counts[k] ?? 0) + 1);
  const out = text
    .replace(LABELLED_ADDRESS, (_m, label: string, sep: string) => {
      bump("address");
      return `${label}${sep}[ADDRESS]`;
    })
    .replace(EMAIL, () => (bump("email"), "[EMAIL]"))
    .replace(UPI, () => (bump("upi"), "[UPI_ID]"))
    .replace(GSTIN, () => (bump("id"), "[ID]"))
    .replace(PAN, () => (bump("id"), "[ID]"))
    .replace(IFSC, () => (bump("account"), "[IFSC]"))
    .replace(AADHAAR, () => (bump("id"), "[ID]"))
    .replace(PHONE, () => (bump("phone"), "[PHONE]"))
    .replace(ACCOUNT, () => (bump("account"), "[ACCOUNT]"))
    .replace(LABELLED_NAME, (m: string, label: string, sep: string) => {
      bump("name");
      return `${label}${sep}[NAME]${/[ \t]$/.test(m) ? " " : ""}`;
    })
    .replace(HONORIFIC_NAME, (m: string) => {
      bump("name");
      return `[NAME]${/[ \t]$/.test(m) ? " " : ""}`;
    })
    .replace(PINCODE, () => (bump("pincode"), "[PIN]"));
  return { text: out, counts };
}

export function scrubText(text: string): string {
  return scrubTextWithCounts(text).text;
}

export function describeCounts(counts: Partial<Record<PiiKind, number>>): string {
  const labels: Record<PiiKind, [string, string]> = {
    name: ["name", "names"],
    address: ["address", "addresses"],
    email: ["email", "emails"],
    upi: ["UPI ID", "UPI IDs"],
    phone: ["phone number", "phone numbers"],
    id: ["ID number", "ID numbers"],
    account: ["bank detail", "bank details"],
    pincode: ["PIN code", "PIN codes"],
  };
  const parts = (Object.keys(labels) as PiiKind[])
    .filter((k) => (counts[k] ?? 0) > 0)
    .map((k) => `${counts[k]} ${counts[k] === 1 ? labels[k][0] : labels[k][1]}`);
  return parts.length ? parts.join(", ") : "nothing personal-looking";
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
