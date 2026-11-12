import { coerceExtraction } from "./coerce";
import type { Extraction } from "./types";

/** Try to parse a complete object, then a truncated JSON stream of one. */
export function parsePartialExtraction(raw: string): Extraction | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return coerceExtraction(JSON.parse(stripFence(trimmed)));
  } catch {
    /* continue */
  }
  const start = trimmed.indexOf("{");
  if (start < 0) return null;
  // Close open braces/brackets enough to try a partial object.
  const slice = trimmed.slice(start);
  const repaired = repairJson(slice);
  if (!repaired) return null;
  try {
    return coerceExtraction(JSON.parse(repaired));
  } catch {
    return null;
  }
}

function stripFence(s: string): string {
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return m ? m[1].trim() : s;
}

function repairJson(s: string): string | null {
  let out = s;
  // Drop a trailing incomplete string or key.
  const lastQuote = out.lastIndexOf('"');
  const escapes = lastQuote >= 0 ? out.slice(0, lastQuote).match(/\\+$/) : null;
  const inString =
    lastQuote >= 0 && (!escapes || escapes[0].length % 2 === 0)
      ? (out.slice(0, lastQuote).split('"').length - 1) % 2 === 0
      : false;
  // Simpler: if odd number of unescaped quotes, close the string.
  if (countUnescapedQuotes(out) % 2 === 1) {
    out += '"';
  } else if (inString) {
    out += '"';
  }
  // Remove trailing comma
  out = out.replace(/,\s*$/, "");
  const stack: string[] = [];
  let str = false;
  let esc = false;
  for (const ch of out) {
    if (str) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') str = false;
      continue;
    }
    if (ch === '"') str = true;
    else if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if (ch === "}" || ch === "]") stack.pop();
  }
  if (str) out += '"';
  out = out.replace(/,\s*$/, "");
  while (stack.length) out += stack.pop();
  return out;
}

function countUnescapedQuotes(s: string): number {
  let n = 0;
  let esc = false;
  for (const ch of s) {
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === "\\") esc = true;
    else if (ch === '"') n += 1;
  }
  return n;
}
