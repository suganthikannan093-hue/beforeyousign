export type DocumentType =
  | "rental_agreement"
  | "job_offer"
  | "loan_sanction"
  | "admission_form"
  | "other";

export type RiskSeverity = "high" | "medium" | "low" | "info";

/** Normalised form of Firebase InferenceSource ("on_device" | "in_cloud"). */
export type InferenceSourceLabel = "on_device" | "in_cloud" | "unknown";

export interface Party {
  role: string;
  name: string;
}

export interface MoneyAmount {
  label: string;
  value: string;
  currency: string;
}

export interface DatedItem {
  label: string;
  value: string;
}

export interface Penalty {
  trigger: string;
  consequence: string;
}

export interface RiskFlag {
  severity: RiskSeverity;
  headline: string;
  plainLanguage: string;
  clauseHint: string;
}

export interface PiiItem {
  type: string;
  redactedAs: string;
}

export interface Extraction {
  documentType: DocumentType;
  title: string;
  parties: Party[];
  amounts: MoneyAmount[];
  dates: DatedItem[];
  noticePeriod: string;
  lockInPeriod: string;
  penalties: Penalty[];
  riskFlags: RiskFlag[];
  summary: string;
  /** Plain-language summary with names and identifiers already replaced. */
  redactedPreview: string;
  piiFound: PiiItem[];
  jurisdiction: string;
}

export interface ExtractionRun {
  extraction: Extraction | null;
  rawText: string;
  inferenceSource: InferenceSourceLabel;
  latencyMs: number;
  mode: string;
  error: string | null;
  /** True when the original image would have to leave the device. */
  imageLeftDevice: boolean;
}

export const EMPTY_EXTRACTION: Extraction = {
  documentType: "other",
  title: "",
  parties: [],
  amounts: [],
  dates: [],
  noticePeriod: "",
  lockInPeriod: "",
  penalties: [],
  riskFlags: [],
  summary: "",
  redactedPreview: "",
  piiFound: [],
  jurisdiction: "",
};
