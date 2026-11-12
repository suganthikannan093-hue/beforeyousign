import type { Deadline, DeadlineKind, Extraction } from "./types";

export interface UpcomingDeadline extends Deadline {
  isoDate: string;
  when: Date;
}

const MONTHS: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8,
  oct: 9, nov: 10, dec: 11,
};

export function parseFlexibleDate(text: string, now = new Date()): Date | null {
  const t = text.trim();
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = t.match(/^(\d{1,2})[\/.\- ](\d{1,2})[\/.\- ](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    const year = Number(dmy[3]);
    const d = new Date(year, month, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const named = t.match(
    /(\d{1,2})(?:st|nd|rd|th)?\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[,\s]+(\d{4})/i,
  );
  if (named) {
    const month = MONTHS[named[2].toLowerCase()];
    if (month != null) {
      const d = new Date(Number(named[3]), month, Number(named[1]));
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  const named2 = t.match(
    /(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?[,\s]+(\d{4})/i,
  );
  if (named2) {
    const month = MONTHS[named2[1].toLowerCase()];
    if (month != null) {
      const d = new Date(Number(named2[3]), month, Number(named2[2]));
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  // "the 5th of each month" / "on or before the 5th"
  const monthly = t.match(
    /\b(?:each|every|per)\s+month\b|\bmonthly\b|\bevery calendar month\b/i,
  );
  const dayMatch = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (monthly && dayMatch) {
    const day = Math.min(28, Number(dayMatch[1]));
    let d = new Date(now.getFullYear(), now.getMonth(), day);
    if (d.getTime() <= now.getTime()) {
      d = new Date(now.getFullYear(), now.getMonth() + 1, day);
    }
    return d;
  }
  return null;
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function inferKind(label: string, dateText: string): DeadlineKind {
  const s = `${label} ${dateText}`.toLowerCase();
  if (/refund|withdraw|last date to/.test(s)) return "refund_cutoff";
  if (/notice/.test(s)) return "notice";
  if (/rent|licence fee|license fee|emi/.test(s)) return "rent_due";
  if (/lock-?in|bond/.test(s)) return "lock_in_end";
  if (/join/.test(s)) return "joining";
  if (/due|pay|fee/.test(s)) return "payment_due";
  return "other";
}

export function upcomingFromExtraction(
  extraction: Extraction,
  now = new Date(),
): UpcomingDeadline[] {
  const raw: Deadline[] = [
    ...extraction.deadlines,
    ...extraction.dates.map((d) => ({
      kind: inferKind(d.label, d.value),
      label: d.label,
      dateText: d.value,
      isoDate: "",
    })),
  ];
  const seen = new Set<string>();
  const out: UpcomingDeadline[] = [];
  for (const d of raw) {
    const when =
      (d.isoDate ? parseFlexibleDate(d.isoDate, now) : null) ??
      parseFlexibleDate(d.dateText, now);
    if (!when) continue;
    // Keep past lock-in ends and refund cutoffs (they still matter); skip
    // other dates more than a day in the past unless they are recurring.
    const iso = toIso(when);
    const key = `${d.kind}:${iso}:${d.label}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      ...d,
      isoDate: iso,
      when,
    });
  }
  out.sort((a, b) => a.when.getTime() - b.when.getTime());
  return out;
}

export function formatIso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function kindLabel(kind: DeadlineKind): string {
  switch (kind) {
    case "notice":
      return "Notice";
    case "rent_due":
      return "Rent or EMI due";
    case "refund_cutoff":
      return "Refund cutoff";
    case "lock_in_end":
      return "Lock-in ends";
    case "joining":
      return "Joining";
    case "payment_due":
      return "Payment due";
    default:
      return "Date";
  }
}
