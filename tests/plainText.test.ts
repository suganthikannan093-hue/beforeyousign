import { test } from "node:test";
import assert from "node:assert/strict";
import { toPlainText } from "../src/lib/plainText.ts";

test("turns Markdown bullets and bold into plain text", () => {
  const md = "You can leave, but:\n\n* **Notice Period:** give **60-day notice**\n- Renewal: by *31 January 2027*";
  assert.equal(
    toPlainText(md),
    "You can leave, but:\n\n• Notice Period: give 60-day notice\n• Renewal: by 31 January 2027",
  );
});

test("leaves ordinary text and arithmetic alone", () => {
  assert.equal(toPlainText("5% per day x 20 days = 100%"), "5% per day x 20 days = 100%");
  assert.equal(toPlainText("## Answer\nThis is not legal advice."), "Answer\nThis is not legal advice.");
});
