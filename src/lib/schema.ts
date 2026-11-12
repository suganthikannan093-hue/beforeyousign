import { Schema } from "firebase/ai";

/**
 * Shared structured-output schema. Passed both as
 * inCloudParams.generationConfig.responseSchema and as
 * onDeviceParams.promptOptions.responseConstraint.
 *
 * Docs: https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output
 */
export const extractionSchema = Schema.object({
  description:
    "Structured extraction of a single page of a contract or form.",
  properties: {
    documentType: Schema.enumString({
      description: "Best-fit type of the document.",
      enum: [
        "rental_agreement",
        "job_offer",
        "loan_sanction",
        "admission_form",
        "other",
      ],
    }),
    title: Schema.string({
      description: "Document title or heading as written.",
    }),
    parties: Schema.array({
      description: "People or organisations named, with their role.",
      items: Schema.object({
        properties: {
          role: Schema.string({
            description:
              "Role such as licensor, licensee, employer, employee, lender, borrower, institution, student.",
          }),
          name: Schema.string(),
        },
      }),
    }),
    amounts: Schema.array({
      description: "Money figures: rent, deposit, salary, fees, penalties, EMIs.",
      items: Schema.object({
        properties: {
          label: Schema.string(),
          value: Schema.string({
            description: "Amount as written, including the numeral.",
          }),
          currency: Schema.string({
            description: "Currency symbol or code, e.g. INR or ₹.",
          }),
        },
      }),
    }),
    dates: Schema.array({
      description: "Important dates: start, end, joining, due, withdrawal deadline.",
      items: Schema.object({
        properties: {
          label: Schema.string(),
          value: Schema.string(),
        },
      }),
    }),
    noticePeriod: Schema.string({
      description:
        "Notice required to leave or terminate, or empty string if not stated.",
    }),
    lockInPeriod: Schema.string({
      description:
        "Lock-in, service-bond or mandatory stay period, or empty string if not stated.",
    }),
    penalties: Schema.array({
      description: "Fees, forfeitures, liquidated damages, penal interest.",
      items: Schema.object({
        properties: {
          trigger: Schema.string({
            description: "What causes the penalty.",
          }),
          consequence: Schema.string({
            description: "What the person has to pay or lose.",
          }),
        },
      }),
    }),
    riskFlags: Schema.array({
      description:
        "The most important things a person should know before signing, in everyday language.",
      items: Schema.object({
        properties: {
          severity: Schema.enumString({
            enum: ["high", "medium", "low", "info"],
          }),
          headline: Schema.string({
            description: "A short label, a few words.",
          }),
          plainLanguage: Schema.string({
            description:
              "One or two sentences as if explaining to a friend. Example: 'Leaving before 11 months costs your full deposit.'",
          }),
          clauseHint: Schema.string({
            description: "Clause number or heading if visible, else empty.",
          }),
        },
      }),
    }),
    summary: Schema.string({
      description: "Three or four sentence overview of the page.",
    }),
    redactedPreview: Schema.string({
      description:
        "The same overview with personal names, addresses, phone numbers, emails, account or identity numbers replaced by placeholders such as [LICENSEE], [ADDRESS], [ACCOUNT].",
    }),
    piiFound: Schema.array({
      description:
        "Types of personal data seen on the page. Never repeat the actual values, only the type and the placeholder used.",
      items: Schema.object({
        properties: {
          type: Schema.string({
            description:
              "For example person_name, address, phone, email, account_number, government_id.",
          }),
          redactedAs: Schema.string({
            description: "Placeholder used, for example [LICENSEE].",
          }),
        },
      }),
    }),
    jurisdiction: Schema.string({
      description: "Governing law or place named, or empty string.",
    }),
  },
});
