import { test } from "node:test";
import assert from "node:assert/strict";
import { scrubTextWithCounts, describeCounts } from "../src/lib/redaction.ts";

const SAMPLE = `FREELANCE SERVICES AGREEMENT
Client: Northwind Pixel Studio LLP
Freelancer: Ananya Rao
Address: 22, Fourth Cross, Indiranagar, Bengaluru 560038
Email ananya.rao@example.com, phone +91 98450 12345
PAN ABCDE1234F, GSTIN 29ABCDE1234F1Z5
Bank: account 123456789012345, IFSC HDFC0001234, UPI ananya@okhdfc
Witness: Mr. Rohan Kulkarni`;

test("scrubs contact details, IDs and bank details", () => {
  const { text, counts } = scrubTextWithCounts(SAMPLE);
  for (const leak of [
    "ananya.rao@example.com",
    "98450 12345",
    "ABCDE1234F",
    "29ABCDE1234F1Z5",
    "123456789012345",
    "HDFC0001234",
    "ananya@okhdfc",
    "Ananya Rao",
    "Rohan Kulkarni",
    "Indiranagar",
  ]) {
    assert.ok(!text.includes(leak), `leaked: ${leak}\n${text}`);
  }
  assert.ok(text.includes("Freelancer: [NAME]"));
  assert.ok(text.includes("Address: [ADDRESS]"));
  assert.ok((counts.name ?? 0) >= 2);
  assert.equal(counts.email, 1);
  assert.equal(counts.upi, 1);
});

test("keeps the contract terms that matter", () => {
  const terms =
    "Payment is due within 60 days. A late fee of ₹1,500 applies. Notice period: 30 days. Deposit ₹88,000.";
  const { text } = scrubTextWithCounts(terms);
  assert.equal(text, terms);
});

test("describes what was removed in plain words", () => {
  assert.equal(describeCounts({}), "nothing personal-looking");
  assert.equal(describeCounts({ name: 2, email: 1 }), "2 names, 1 email");
});

test("keeps spacing around a removed name", () => {
  const { text } = scrubTextWithCounts("Signed before Mr. Rohan Kulkarni on 3 March.");
  assert.equal(text, "Signed before [NAME] on 3 March.");
});

test("only treats a labelled field as an address", () => {
  const line = "(every name, address and number below is invented)";
  assert.equal(scrubTextWithCounts(line).text, line);
  const { text } = scrubTextWithCounts("Residing at 7B, Lotus Apartments, Adyar\nNext line");
  assert.equal(text, "Residing at [ADDRESS]\nNext line");
});
