import type { Deadline, Extraction } from "./types";
import { upcomingFromExtraction, type UpcomingDeadline } from "./deadlines";

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

function icsDate(iso: string): string {
  return iso.replaceAll("-", "");
}

function icsStamp(d = new Date()): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeIcs(text: string): string {
  return text
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}

function eventBlock(item: UpcomingDeadline, title: string): string {
  const uid = `${item.isoDate}-${item.kind}-${Math.random().toString(36).slice(2)}@beforeyousign.app`;
  const desc = [
    item.label,
    item.dateText,
    `From: ${title}`,
    "This is not legal advice. BeforeYouSign is a reading aid and can miss dates.",
  ]
    .filter(Boolean)
    .join("\\n");
  return [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${icsStamp()}`,
    `DTSTART;VALUE=DATE:${icsDate(item.isoDate)}`,
    `SUMMARY:${escapeIcs(`${item.label} — ${title}`)}`,
    `DESCRIPTION:${escapeIcs(desc)}`,
    "END:VEVENT",
  ].join("\r\n");
}

export function buildIcs(
  extraction: Extraction,
  opts: { only?: Deadline } = {},
): string | null {
  const items = upcomingFromExtraction(extraction).filter((d) =>
    opts.only
      ? d.kind === opts.only.kind &&
        (d.isoDate === opts.only.isoDate || d.dateText === opts.only.dateText)
      : true,
  );
  if (items.length === 0) return null;
  const title = extraction.title || "BeforeYouSign document";
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BeforeYouSign//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...items.map((i) => eventBlock(i, title)),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return body;
}

export function downloadIcs(filename: string, ics: string): void {
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".ics") ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
