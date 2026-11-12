import { Schema } from "firebase/ai";

/**
 * Compact structured-output schema. Short property names and minimal
 * descriptions keep both the prompt and the model's reply small, which
 * cuts cloud latency. Used as inCloudParams.generationConfig.responseSchema
 * and as onDeviceParams.promptOptions.responseConstraint.
 *
 * Docs: https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output
 */
export const extractionSchema = Schema.object({
  properties: {
    documentType: Schema.enumString({
      enum: [
        "rental_agreement",
        "job_offer",
        "loan_sanction",
        "admission_form",
        "other",
      ],
    }),
    title: Schema.string(),
    parties: Schema.array({
      items: Schema.object({
        properties: {
          role: Schema.string(),
          name: Schema.string(),
        },
      }),
    }),
    amounts: Schema.array({
      items: Schema.object({
        properties: {
          label: Schema.string(),
          value: Schema.string(),
          currency: Schema.string(),
        },
      }),
    }),
    dates: Schema.array({
      items: Schema.object({
        properties: {
          label: Schema.string(),
          value: Schema.string(),
        },
      }),
    }),
    deadlines: Schema.array({
      items: Schema.object({
        properties: {
          kind: Schema.enumString({
            enum: [
              "notice",
              "rent_due",
              "refund_cutoff",
              "lock_in_end",
              "joining",
              "payment_due",
              "other",
            ],
          }),
          label: Schema.string(),
          dateText: Schema.string(),
          isoDate: Schema.string(),
        },
      }),
    }),
    noticePeriod: Schema.string(),
    lockInPeriod: Schema.string(),
    penalties: Schema.array({
      items: Schema.object({
        properties: {
          trigger: Schema.string(),
          consequence: Schema.string(),
        },
      }),
    }),
    riskFlags: Schema.array({
      items: Schema.object({
        properties: {
          severity: Schema.enumString({
            enum: ["high", "medium", "low", "info"],
          }),
          headline: Schema.string(),
          plainLanguage: Schema.string(),
          clauseHint: Schema.string(),
        },
      }),
    }),
    summary: Schema.string(),
    redactedPreview: Schema.string(),
    piiFound: Schema.array({
      items: Schema.object({
        properties: {
          type: Schema.string(),
          redactedAs: Schema.string(),
        },
      }),
    }),
    jurisdiction: Schema.string(),
  },
});
