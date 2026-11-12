export interface SampleDoc {
  id: string;
  title: string;
  file: string;
  mimeType: "image/png" | "image/jpeg";
  blurb: string;
  kind: "clean" | "photo" | "scan";
}

/** Bundled fictional samples. Every page is watermarked and uses invented names. */
export const SAMPLES: SampleDoc[] = [
  {
    id: "rental",
    title: "11-month rental",
    file: "/samples/rental-agreement.png",
    mimeType: "image/png",
    blurb:
      "Leave-and-licence with an 11-month lock-in equal to the full term, and forfeiture of a ₹88,000 deposit.",
    kind: "clean",
  },
  {
    id: "rental-photo",
    title: "Rental, photographed",
    file: "/samples/rental-agreement-photo.jpg",
    mimeType: "image/jpeg",
    blurb:
      "The same rental page, slightly skewed on a desk. This is the hard on-device reading test.",
    kind: "photo",
  },
  {
    id: "job",
    title: "Job offer with bond",
    file: "/samples/job-offer-bond.png",
    mimeType: "image/png",
    blurb:
      "Offer letter with a 24-month service bond and ₹2,50,000 liquidated damages, plus a relocation clawback.",
    kind: "clean",
  },
  {
    id: "loan",
    title: "Loan sanction",
    file: "/samples/loan-sanction.png",
    mimeType: "image/png",
    blurb:
      "Personal-loan sanction with 3% per month penal interest, a 12-month prepayment ban, and a 7-day recall clause.",
    kind: "clean",
  },
  {
    id: "loan-scan",
    title: "Loan, photocopied",
    file: "/samples/loan-sanction-scan.jpg",
    mimeType: "image/jpeg",
    blurb:
      "The same sanction letter as a slightly rotated greyscale scan, with faint streaks.",
    kind: "scan",
  },
  {
    id: "admission",
    title: "Admission fee refund",
    file: "/samples/admission-refund.png",
    mimeType: "image/png",
    blurb:
      "College fee-refund page: never-refundable admission fee, a 15 August cutoff, and a ₹50,000 seat-blocking charge.",
    kind: "clean",
  },
];

export function sampleById(id: string): SampleDoc | undefined {
  return SAMPLES.find((s) => s.id === id);
}
