#!/usr/bin/env python3
"""Generate fictional sample document page images for BeforeYouSign.

All names, addresses, account numbers and institutions are obviously fake.
Every page is watermarked FICTIONAL SAMPLE.
"""
from __future__ import annotations

import math
import os
import random
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps, ImageChops

ROOT = Path(__file__).resolve().parents[1]
DOCS = Path(__file__).resolve().parent / "docs"
OUT = ROOT / "public" / "samples"

# Viewport in CSS pixels. Device scale 2 → ~1700×2460 px PNG, then we downscale.
WIDTH = 850
HEIGHT = 1230
SCALE = 2

WATERMARK = "FICTIONAL SAMPLE — NOT A REAL DOCUMENT — FOR DEMO ONLY"
SHARED_CSS = """
  @page { size: 850px 1230px; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 850px; height: 1230px; overflow: hidden; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page { position: relative; width: 850px; height: 1230px; overflow: hidden; }
  .watermark {
    position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
    pointer-events: none; z-index: 5; transform: rotate(-28deg);
    font-family: "Source Sans Pro", sans-serif;
    font-weight: 700; font-size: 42px; letter-spacing: 0.12em;
    color: rgba(180, 30, 30, 0.11); text-align: center; line-height: 1.25;
    white-space: pre-line;
  }
  .banner {
    text-align: center; font-family: "Source Sans Pro", sans-serif;
    font-weight: 700; font-size: 11px; letter-spacing: 0.14em;
    text-transform: uppercase; padding: 6px 10px;
  }
  .fine { font-size: 10.5px; line-height: 1.45; }
  table { border-collapse: collapse; width: 100%; }
  td, th { vertical-align: top; }
"""


def write(name: str, html: str) -> Path:
    DOCS.mkdir(parents=True, exist_ok=True)
    path = DOCS / name
    path.write_text(html, encoding="utf-8")
    return path


def rental_html() -> str:
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
{SHARED_CSS}
body {{ background: #e8f0d8; }}
.page {{
  background:
    linear-gradient(180deg, rgba(80,110,40,0.05), transparent 80px),
    repeating-linear-gradient(0deg, transparent, transparent 27px, rgba(60,80,30,0.03) 28px),
    #e7efd4;
  color: #1a2410;
  font-family: "EB Garamond", "Source Serif Pro", serif;
  padding: 0;
}}
.banner {{ background: #3d5a1f; color: #f4f7ea; }}
.inner {{ padding: 18px 36px 22px; }}
.stamp-head {{
  display: flex; justify-content: space-between; align-items: flex-start;
  border-bottom: 2px solid #3d5a1f; padding-bottom: 10px; margin-bottom: 10px;
}}
.ashoka {{
  width: 78px; height: 78px; border: 2px dashed #3d5a1f; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; text-align: center;
  font-family: "Source Sans Pro", sans-serif; font-size: 8px; letter-spacing: 0.08em;
  text-transform: uppercase; color: #3d5a1f; line-height: 1.3; font-weight: 700;
}}
.jurisdiction {{ text-align: center; flex: 1; padding: 0 12px; }}
.jurisdiction h1 {{
  font-family: "Source Sans Pro", sans-serif; font-size: 13px; letter-spacing: 0.22em;
  margin: 0 0 4px; font-weight: 700; color: #3d5a1f;
}}
.jurisdiction h2 {{
  font-size: 20px; margin: 0; font-weight: 700; letter-spacing: 0.02em;
}}
.jurisdiction p {{ margin: 4px 0 0; font-size: 11px; font-style: italic; }}
.estamp {{
  width: 200px; border: 1px solid #3d5a1f; padding: 6px 8px;
  font-family: "Source Sans Pro", sans-serif; font-size: 9.5px; line-height: 1.4;
  background: rgba(255,255,255,0.45);
}}
.estamp strong {{ display: block; font-size: 15px; letter-spacing: 0.04em; }}
h3.title {{
  text-align: center; font-size: 16.5px; margin: 12px 0 8px;
  text-transform: uppercase; letter-spacing: 0.06em;
}}
p, li {{ font-size: 12.5px; line-height: 1.48; margin: 0 0 7px; }}
.parties {{ width: 100%; margin: 8px 0 12px; font-size: 12.5px; }}
.parties td {{ padding: 4px 8px 4px 0; }}
.lbl {{ font-family: "Source Sans Pro", sans-serif; font-size: 9.5px; letter-spacing: 0.12em;
  text-transform: uppercase; color: #3d5a1f; font-weight: 700; }}
.clause {{
  margin: 8px 0; padding: 8px 12px; border-left: 3px solid #3d5a1f;
  background: rgba(255,255,255,0.38);
}}
.clause.trap {{
  border-left-color: #8a1f12; background: rgba(180, 40, 20, 0.08);
}}
.clause h4 {{
  margin: 0 0 4px; font-family: "Source Sans Pro", sans-serif;
  font-size: 10.5px; letter-spacing: 0.14em; text-transform: uppercase;
}}
.sigs {{ display: flex; justify-content: space-between; margin-top: 22px; }}
.sig {{ width: 38%; text-align: center; font-size: 11.5px; }}
.sig .line {{ border-top: 1px solid #1a2410; margin-top: 36px; padding-top: 4px; }}
.foot {{
  position: absolute; bottom: 0; left: 0; right: 0;
  font-family: "Source Sans Pro", sans-serif; font-size: 9px; letter-spacing: 0.08em;
  text-align: center; padding: 7px 16px; background: #3d5a1f; color: #f4f7ea;
}}
</style></head><body>
<div class="page">
  <div class="banner">Fictional sample — zero legal value — all parties and addresses are invented</div>
  <div class="watermark">FICTIONAL SAMPLE\\nNOT A REAL INSTRUMENT</div>
  <div class="inner">
    <div class="stamp-head">
      <div class="ashoka">Demo seal<br>not a govt<br>emblem</div>
      <div class="jurisdiction">
        <h1>Demo State of Maplewood · India (fictional)</h1>
        <h2>Leave and Licence Agreement</h2>
        <p>Residential premises · Term of eleven (11) months</p>
      </div>
      <div class="estamp">
        <strong>DEMO e-STAMP</strong>
        Certificate: DEMO-KA-2026-000111<br>
        Denomination: ₹200 (fictional)<br>
        Purchased: 20 Nov 2026<br>
        Article: Leave &amp; Licence (Demo)
      </div>
    </div>
    <h3 class="title">11-Month Residential Leave and Licence Agreement</h3>
    <p>This Agreement is made on <strong>28 November 2026</strong> at Demo Nagar (a fictional locality).</p>
    <table class="parties">
      <tr><td style="width:50%">
        <div class="lbl">Licensor (owner)</div>
        <strong>Maple Grove Demo Housing LLP</strong><br>
        (Fictional entity · CIN U70100ZZ2020NPL000001)<br>
        Represented by Mr. Vikram Placeholder, Designated Partner<br>
        Registered office: Plot 99, Fictional Lakefront Layout,<br>
        Demo Nagar, Bengaluru 560099 (fake PIN)
      </td><td>
        <div class="lbl">Licensee (occupant)</div>
        <strong>Aarav Sampleton</strong><br>
        (Fictional person — not a real individual)<br>
        S/o Demo Sampleton, aged 29 years (invented)<br>
        Current address: Hostel Block F, Sample Campus,<br>
        Imaginary Cross, Bengaluru 560098 (fake PIN)
      </td></tr>
    </table>
    <div class="clause">
      <h4>Clause 1 — Premises and term</h4>
      The Licensor grants a personal, non-transferable licence to occupy
      <strong>Unit 4B, Plot 99, Fictional Lakefront Layout, Demo Nagar</strong>,
      being a two-bedroom residential flat, from
      <strong>1 December 2026</strong> to <strong>31 October 2027</strong>,
      being a period of <strong>exactly eleven (11) months</strong>. This is a
      leave-and-licence and does not create a tenancy or any interest in land.
    </div>
    <div class="clause">
      <h4>Clause 2 — Licence fee and security deposit</h4>
      The monthly licence fee is <strong>₹22,000</strong> (Rupees twenty-two thousand only),
      payable on or before the 5th of each calendar month. A refundable security
      deposit of <strong>₹88,000</strong> (equal to four months' fee) is paid on signing.
      A monthly maintenance charge of <strong>₹2,500 plus GST</strong> is payable in addition
      to the licence fee and is non-adjustable against the deposit.
    </div>
    <div class="clause trap">
      <h4>Clause 3 — Lock-in (read carefully) and forfeiture</h4>
      The Licensee agrees to a <strong>mandatory lock-in for the entire eleven-month term</strong>.
      If the Licensee vacates, surrenders or otherwise stops occupying the premises
      <strong>before 31 October 2027 for any reason</strong> (including a job transfer or
      illness), <strong>the entire security deposit of ₹88,000 shall stand forfeited</strong>
      in favour of the Licensor, and the Licensee shall also pay the licence fee
      for the unexpired lock-in, without prejudice to other claims. No part of the
      deposit shall be refunded in that event.
    </div>
    <div class="clause">
      <h4>Clause 4 — Notice after lock-in, and inspection</h4>
      Because the lock-in covers the full term, the Licensee may give
      <strong>two (2) months' prior written notice only after 31 October 2027</strong>,
      i.e. only if the agreement is first renewed in writing. The Licensor may
      inspect the premises on 24 hours' notice. A delay of more than seven days
      in paying the licence fee attracts interest at <strong>2% per month</strong>.
    </div>
    <div class="clause">
      <h4>Clause 5 — Deductibles on a lawful refund</h4>
      If the term is completed in full, the deposit shall be refunded within
      30 days after handover, less unpaid dues, damage beyond fair wear, and
      a mandatory professional cleaning fee of ₹3,000. The refund shall be by
      bank transfer to an account nominated in writing, not in cash.
    </div>
    <p class="fine">Governing law: the fictional Demo State of Maplewood. Disputes shall
    first be referred to mediation at Demo Nagar. Stamp duty and registration,
    if any, shall be borne equally. Both parties state they have read this
    two-page-equivalent single sheet and have received a copy.</p>
    <div class="sigs">
      <div class="sig"><div class="line">Licensor · Maple Grove Demo Housing LLP<br>Mr. Vikram Placeholder (fictional)</div></div>
      <div class="sig"><div class="line">Licensee · Aarav Sampleton<br>(fictional person)</div></div>
    </div>
  </div>
  <div class="foot">{WATERMARK} · Page 1 of 1 · Agreement No. DEMO-LL-11M-2026-044</div>
</div>
</body></html>"""


def job_html() -> str:
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
{SHARED_CSS}
.page {{
  background: #f7f4ee;
  color: #1b1a17;
  font-family: "Source Serif Pro", "EB Garamond", serif;
}}
.banner {{ background: #1b2a4a; color: #f3e6c4; }}
.inner {{ padding: 16px 44px 60px; }}
.letterhead {{
  display: flex; justify-content: space-between; align-items: center;
  border-bottom: 3px solid #1b2a4a; padding: 10px 0 12px; margin-bottom: 14px;
}}
.logo-mark {{
  width: 54px; height: 54px; background: #1b2a4a; color: #f3e6c4;
  display: flex; align-items: center; justify-content: center;
  font-family: "Source Sans Pro", sans-serif; font-weight: 700;
  font-size: 16px; letter-spacing: 0.08em; margin-right: 12px;
}}
.brand {{ display: flex; align-items: center; }}
.brand h1 {{
  margin: 0; font-size: 20px; color: #1b2a4a; letter-spacing: 0.02em;
}}
.brand p {{ margin: 2px 0 0; font-family: "Source Sans Pro", sans-serif;
  font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #6a5a3a; }}
.meta {{
  font-family: "Source Sans Pro", sans-serif; font-size: 10.5px;
  text-align: right; line-height: 1.45; color: #333;
}}
h2 {{
  text-align: center; font-size: 18px; margin: 8px 0 14px;
  letter-spacing: 0.08em; text-transform: uppercase; color: #1b2a4a;
}}
p, li {{ font-size: 12.4px; line-height: 1.5; margin: 0 0 8px; }}
.grid {{ width: 100%; margin: 6px 0 12px; font-size: 12.4px; }}
.grid td {{ padding: 5px 10px; border: 1px solid #d8d0c0; }}
.grid td.k {{
  width: 38%; background: #ece6d8; font-family: "Source Sans Pro", sans-serif;
  font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase; font-weight: 700;
  color: #1b2a4a;
}}
.trap {{
  border: 2px solid #8a1f12; background: #f8ebe6; padding: 10px 14px; margin: 12px 0;
}}
.trap h4 {{
  margin: 0 0 6px; font-family: "Source Sans Pro", sans-serif;
  font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #8a1f12;
}}
.sigs {{ display: flex; justify-content: space-between; margin-top: 20px; }}
.sig {{ width: 42%; font-size: 11.5px; }}
.sig .line {{ border-top: 1px solid #1b1a17; margin-top: 38px; padding-top: 4px; }}
.foot {{
  position: absolute; bottom: 0; left: 0; right: 0;
  font-family: "Source Sans Pro", sans-serif; font-size: 9px; letter-spacing: 0.08em;
  text-align: center; padding: 7px 16px; background: #1b2a4a; color: #f3e6c4;
}}
</style></head><body>
<div class="page">
  <div class="banner">Fictional employer · fictional candidate · this is not a real offer of employment</div>
  <div class="watermark">FICTIONAL SAMPLE\\nNOT A REAL OFFER</div>
  <div class="inner">
    <div class="letterhead">
      <div class="brand">
        <div class="logo-mark">NS</div>
        <div>
          <h1>Northwind Sample Technologies Pvt. Ltd.</h1>
          <p>A fictional company · CIN U72900ZZ2018PTC000777 · Demo SEZ, Pune 411099</p>
        </div>
      </div>
      <div class="meta">
        Ref: NST/HR/OFFER/DEMO-2026-441<br>
        Date: 18 November 2026<br>
        Strictly confidential (demo)
      </div>
    </div>
    <h2>Offer of Employment</h2>
    <p>Dear <strong>Meera Placeholder</strong> (fictional person — not a real individual),</p>
    <p>We are pleased to offer you the position of <strong>Associate Product Analyst</strong>
    in our Demo Products group, based at our fictional Demo SEZ campus, Pune.
    This letter sets out the commercial terms. A detailed appointment letter will
    follow only after you sign the service-bond undertaking below.</p>
    <table class="grid">
      <tr><td class="k">Date of joining</td><td>5 January 2027 (or an earlier date agreed in writing)</td></tr>
      <tr><td class="k">Annual cost to company</td><td><strong>₹8,40,000</strong> (Rupees eight lakh forty thousand only), inclusive of employer PF and a flexible benefit allowance. A detailed split is in Annex A (not attached to this sample page).</td></tr>
      <tr><td class="k">Probation</td><td>Six (6) months. During probation, either party may end the employment with 15 days' notice or pay in lieu.</td></tr>
      <tr><td class="k">Notice after confirmation</td><td><strong>Ninety (90) days</strong> written notice, or salary in lieu at the company's sole option. Garden leave may be required.</td></tr>
      <tr><td class="k">Relocation</td><td>A relocation advance of <strong>₹40,000</strong> will be paid in the first month and is <strong>fully recoverable</strong> if you leave for any reason within twelve (12) months of joining.</td></tr>
    </table>
    <div class="trap">
      <h4>Service bond and liquidated damages — condition of this offer</h4>
      <p>As a condition of this offer, and in consideration of the training that will be
      provided in the first six months (estimated value ₹1,20,000), you agree to a
      <strong>mandatory service period of twenty-four (24) months</strong> from the date of joining.</p>
      <p>If you resign, abandon service, or are terminated for cause
      <strong>before completing twenty-four months of continuous service</strong>, you shall
      pay the company <strong>liquidated damages of ₹2,50,000</strong> (Rupees two lakh fifty
      thousand only) <strong>plus</strong> any unamortised training and relocation costs,
      <strong>within 15 days</strong> of cessation. The company may recover this amount from
      any unpaid salary, gratuity or other dues, and pursue the balance separately.</p>
      <p style="margin:0">This offer <strong>lapses automatically</strong> if the service-bond undertaking
      is not signed and returned within seven (7) days of this letter. Signing the bond
      is not optional if you wish to accept the role.</p>
    </div>
    <p>Please sign and return one copy. This offer is not a contract of employment
    until the appointment letter is issued and you join on the stated date.
    It is governed by the laws of the fictional Demo State of Maplewood.</p>
    <div class="sigs">
      <div class="sig">For Northwind Sample Technologies Pvt. Ltd.<div class="line">Kavitha Example, Head of People (fictional)</div></div>
      <div class="sig">I have read and accept the terms, including the 24-month bond and ₹2,50,000 damages.
        <div class="line">Meera Placeholder (fictional) · Date</div>
      </div>
    </div>
  </div>
  <div class="foot">{WATERMARK} · Page 1 of 1 · NST/HR/OFFER/DEMO-2026-441</div>
</div>
</body></html>"""


def loan_html() -> str:
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
{SHARED_CSS}
.page {{
  background: #f4f7f6;
  color: #14201c;
  font-family: "Source Sans Pro", "IBM Plex Sans", sans-serif;
}}
.banner {{ background: #0f3d36; color: #e6f0ea; }}
.inner {{ padding: 16px 40px 60px; }}
.letterhead {{
  display: flex; justify-content: space-between; align-items: flex-start;
  border-bottom: 3px solid #0f3d36; padding-bottom: 10px; margin-bottom: 12px;
}}
.bank-name h1 {{
  margin: 0; font-size: 20px; color: #0f3d36; letter-spacing: 0.01em;
  font-family: "Source Serif Pro", serif;
}}
.bank-name p {{ margin: 3px 0 0; font-size: 10.5px; letter-spacing: 0.08em;
  text-transform: uppercase; color: #3d5a54; }}
.badge {{
  border: 2px solid #0f3d36; padding: 6px 10px; text-align: center;
  font-size: 10px; letter-spacing: 0.12em; text-transform: uppercase;
  font-weight: 700; color: #0f3d36; background: #fff;
}}
.badge strong {{ display: block; font-size: 16px; letter-spacing: 0; margin-top: 2px; }}
h2 {{
  text-align: center; font-size: 16px; margin: 6px 0 12px;
  letter-spacing: 0.16em; text-transform: uppercase; color: #0f3d36;
}}
p {{ font-size: 12.2px; line-height: 1.48; margin: 0 0 8px; }}
table.grid {{ width: 100%; margin: 4px 0 10px; font-size: 12.2px; }}
table.grid td {{ padding: 5px 9px; border: 1px solid #c5d4cf; }}
table.grid td.k {{
  width: 40%; background: #dce8e4; font-size: 10.5px; letter-spacing: 0.08em;
  text-transform: uppercase; font-weight: 700; color: #0f3d36;
}}
.trap {{
  border: 2px solid #8a1f12; background: #f8ebe6; padding: 9px 13px; margin: 10px 0;
}}
.trap h4 {{
  margin: 0 0 5px; font-size: 11px; letter-spacing: 0.14em;
  text-transform: uppercase; color: #8a1f12;
}}
.two {{ display: flex; gap: 12px; }}
.two .trap {{ flex: 1; }}
.foot {{
  position: absolute; bottom: 0; left: 0; right: 0;
  font-size: 9px; letter-spacing: 0.08em;
  text-align: center; padding: 7px 16px; background: #0f3d36; color: #e6f0ea;
}}
.sigline {{ margin-top: 22px; display: flex; justify-content: space-between; font-size: 11.5px; }}
.sigline .line {{ border-top: 1px solid #14201c; margin-top: 36px; padding-top: 4px; width: 40%; text-align: center; }}
</style></head><body>
<div class="page">
  <div class="banner">Fictional bank · fictional borrower · this is not a real loan sanction or a banking document</div>
  <div class="watermark">FICTIONAL SAMPLE\\nNOT A REAL SANCTION</div>
  <div class="inner">
    <div class="letterhead">
      <div class="bank-name">
        <h1>Cedar Creek Fictional Co-operative Bank Ltd.</h1>
        <p>Not a real bank · Demo Licence COOP-DEMO-0003 · 14 Imaginary Bund, Nashik 422099</p>
        <p style="text-transform:none;letter-spacing:0;margin-top:6px;font-size:12px;">
          To: <strong>Rohan Demo-Applicant</strong> (fictional person)<br>
          Address: 12-B, Placeholder Residency, Fake River Road, Nashik 422098
        </p>
      </div>
      <div class="badge">Sanction letter<br><strong>CCFB/PL/DEMO/8891</strong><br>14 Nov 2026</div>
    </div>
    <h2>Personal Loan — Sanction (conditional)</h2>
    <p>Dear Mr. Demo-Applicant, we are pleased to <strong>sanction in principle</strong> a
    personal loan on the terms below. This is not a disbursement. Funds will be
    released only after documentation, a mandate for EMIs, and a signed guarantee.</p>
    <table class="grid">
      <tr><td class="k">Facility</td><td>Unsecured personal loan (fictional product "CedarEase")</td></tr>
      <tr><td class="k">Amount sanctioned</td><td><strong>₹4,50,000</strong> (Rupees four lakh fifty thousand only)</td></tr>
      <tr><td class="k">Tenure</td><td>36 months</td></tr>
      <tr><td class="k">Interest</td><td><strong>16.5% per annum</strong> on a reducing-balance basis</td></tr>
      <tr><td class="k">Instalment (EMI)</td><td><strong>₹15,920</strong> per month, due on the 5th, starting 5 January 2027</td></tr>
      <tr><td class="k">Processing fee</td><td><strong>2.5% of the sanctioned amount plus GST</strong>, deducted from disbursement (₹4,50,000 × 2.5% + GST), so you will receive less than the sanctioned figure.</td></tr>
      <tr><td class="k">Mandatory insurance</td><td>A bundled credit-life policy of <strong>₹18,000</strong> is compulsory, deducted upfront, and is <strong>non-refundable</strong> even if the loan is prepaid or cancelled after disbursement.</td></tr>
      <tr><td class="k">Guarantor</td><td>An immediate family member acceptable to the Bank must execute an unlimited personal guarantee before disbursement.</td></tr>
    </table>
    <div class="two">
      <div class="trap">
        <h4>Penal interest</h4>
        On any overdue EMI or other amount, the Bank will charge
        <strong>penal interest of 3% per month</strong> (thirty-six percent per year)
        <em>in addition to</em> the regular 16.5% interest, from the due date until clearance,
        without a separate notice.
      </div>
      <div class="trap">
        <h4>Prepayment and recall</h4>
        <strong>Prepayment is not allowed in the first 12 months.</strong>
        Thereafter a prepayment charge of <strong>5% of the outstanding principal</strong> applies.
        The Bank may <strong>recall the entire loan on 7 days' notice, at its sole discretion</strong>,
        and on recall all amounts become immediately due.
      </div>
    </div>
    <p>This sanction is valid for 15 days from the date of this letter. It may be
    withdrawn if any statement in your application (application no. DEMO-PL-77821)
    is found incorrect. Please sign below and return.</p>
    <div class="sigline">
      <div class="line">Authorised signatory<br>Anil Fictional, Credit Manager</div>
      <div class="line">I accept these terms<br>Rohan Demo-Applicant (fictional)</div>
    </div>
  </div>
  <div class="foot">{WATERMARK} · Page 1 of 1 · CCFB/PL/DEMO/8891 · Not a RBI-regulated instrument</div>
</div>
</body></html>"""


def admission_html() -> str:
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
{SHARED_CSS}
.page {{
  background: #fbf6ee;
  color: #2a1612;
  font-family: "EB Garamond", "Source Serif Pro", serif;
}}
.banner {{ background: #6b1d2a; color: #f6e6c8; }}
.inner {{ padding: 16px 44px 60px; }}
.letterhead {{
  text-align: center; border-bottom: 3px double #6b1d2a; padding-bottom: 10px; margin-bottom: 12px;
}}
.crest {{
  display: inline-block; border: 2px solid #6b1d2a; border-radius: 50%;
  width: 64px; height: 64px; line-height: 1.15;
  font-family: "Source Sans Pro", sans-serif; font-size: 8.5px;
  letter-spacing: 0.08em; text-transform: uppercase; font-weight: 700;
  color: #6b1d2a; padding-top: 14px; margin-bottom: 6px;
}}
.letterhead h1 {{
  margin: 0; font-size: 22px; color: #6b1d2a; letter-spacing: 0.04em;
}}
.letterhead p {{
  margin: 3px 0 0; font-family: "Source Sans Pro", sans-serif;
  font-size: 10.5px; letter-spacing: 0.12em; text-transform: uppercase; color: #6b1d2a;
}}
h2 {{
  text-align: center; font-size: 16.5px; margin: 6px 0 12px;
  letter-spacing: 0.1em; text-transform: uppercase; color: #6b1d2a;
}}
p, li {{ font-size: 12.4px; line-height: 1.48; margin: 0 0 8px; }}
table.grid {{ width: 100%; margin: 6px 0 10px; font-size: 12.3px; }}
table.grid td {{ padding: 5px 9px; border: 1px solid #e0d0b8; }}
table.grid td.k {{
  width: 40%; background: #f0e2cc; font-family: "Source Sans Pro", sans-serif;
  font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase;
  font-weight: 700; color: #6b1d2a;
}}
table.fees td {{ text-align: right; }}
table.fees td.k, table.fees td:first-child {{ text-align: left; }}
table.fees tr.total td {{ font-weight: 700; background: #f0e2cc; }}
.trap {{
  border: 2px solid #8a1f12; background: #f8ebe6; padding: 10px 14px; margin: 10px 0;
}}
.trap h4 {{
  margin: 0 0 6px; font-family: "Source Sans Pro", sans-serif;
  font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #8a1f12;
}}
.foot {{
  position: absolute; bottom: 0; left: 0; right: 0;
  font-family: "Source Sans Pro", sans-serif; font-size: 9px; letter-spacing: 0.08em;
  text-align: center; padding: 7px 16px; background: #6b1d2a; color: #f6e6c8;
}}
</style></head><body>
<div class="page">
  <div class="banner">Fictional institution · fictional student · this is not a real admission or fee receipt</div>
  <div class="watermark">FICTIONAL SAMPLE\\nNOT A REAL ADMISSION</div>
  <div class="inner">
    <div class="letterhead">
      <div class="crest">Saffron<br>Valley<br>Demo</div>
      <h1>Saffron Valley Institute of Applied Studies</h1>
      <p>A fictional university · Demo Campus, Mysuru 570099 · UGC-demo (not recognised)</p>
    </div>
    <h2>Provisional Admission &amp; Fee-Refund Policy</h2>
    <p>This letter confirms <strong>provisional admission</strong> only. It is not a degree,
    a migration certificate, or a receipt for a government seat.</p>
    <table class="grid">
      <tr><td class="k">Student (fictional)</td><td><strong>Kavya Example-Student</strong>, D/o Demo Example-Student, Application No. <strong>SV-DEMO-2026-7781</strong></td></tr>
      <tr><td class="k">Programme</td><td>B.Sc. (Fictional Data Practice), 2026–2029, Demo Campus, Mysuru</td></tr>
      <tr><td class="k">Classes commence</td><td><strong>1 August 2026</strong></td></tr>
      <tr><td class="k">Last date to withdraw with a partial refund</td><td><strong>15 August 2026</strong> (see the refund schedule below)</td></tr>
    </table>
    <table class="grid fees">
      <tr><td class="k" colspan="2" style="text-align:center;letter-spacing:0.16em;">Year 1 fees paid with this letter</td></tr>
      <tr><td>Admission fee (non-refundable in every case)</td><td><strong>₹25,000</strong></td></tr>
      <tr><td>Tuition, Year 1</td><td><strong>₹1,40,000</strong></td></tr>
      <tr><td>Caution deposit (see conditions)</td><td><strong>₹20,000</strong></td></tr>
      <tr class="total"><td>Total paid</td><td><strong>₹1,85,000</strong></td></tr>
    </table>
    <div class="trap">
      <h4>Refund and seat-blocking rules — please read before you pay</h4>
      <ol style="margin:0;padding-left:18px;">
        <li>The <strong>admission fee of ₹25,000 is never refundable</strong>, including when the Institute withdraws a programme.</li>
        <li>If a written withdrawal reaches the Registrar <strong>on or before 15 August 2026</strong>, tuition is refunded at 50% and the caution deposit is refunded in full, after a processing period of 60 days.</li>
        <li>If withdrawal is requested <strong>after 15 August 2026, tuition is 100% non-refundable</strong>.</li>
        <li>If withdrawal is requested <strong>after classes commence on 1 August 2026</strong>, a further <strong>seat-blocking charge of ₹50,000</strong> is deducted from any amount otherwise due. This can reduce the refund to zero and may leave a balance payable by the student.</li>
        <li>The caution deposit, when refundable, is paid only after 60 days of clearance of library, hostel and laboratory dues, less any such dues.</li>
        <li>Fees once paid may be adjusted only against a future academic year at this Institute and are <strong>not transferable</strong> to another student, campus or university, and are <strong>not payable in cash</strong>.</li>
      </ol>
    </div>
    <p>This provisional admission lapses if Year 1 fees are not received by
    20 July 2026. Queries: refunds-demo@saffronvalley.example (fictional address).
    Signed for the Institute by Prof. Lata Placeholder, Registrar (fictional).</p>
  </div>
  <div class="foot">{WATERMARK} · Page 1 of 1 · SV-DEMO-2026-7781 · Fee circular FC/DEMO/2026/09</div>
</div>
</body></html>"""


def screenshot(html_path: Path, png_path: Path) -> None:
    png_path.parent.mkdir(parents=True, exist_ok=True)
    # Chrome writes --screenshot next to cwd unless given an absolute path.
    out = png_path.resolve()
    if out.exists():
        out.unlink()
    cmd = [
        "/usr/bin/google-chrome-stable",
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu",
        "--disable-software-rasterizer",
        "--hide-scrollbars",
        "--disable-extensions",
        "--disable-dev-shm-usage",
        "--font-render-hinting=none",
        f"--force-device-scale-factor={SCALE}",
        f"--window-size={WIDTH},{HEIGHT}",
        f"--screenshot={out}",
        f"file://{html_path.resolve()}",
    ]
    env = os.environ.copy()
    env["HOME"] = "/tmp/chrome-bys-home"
    os.makedirs(env["HOME"], exist_ok=True)
    r = subprocess.run(cmd, capture_output=True, text=True, env=env, timeout=60)
    if r.returncode != 0 or not out.exists():
        sys.stderr.write(r.stdout + "\n" + r.stderr + "\n")
        raise SystemExit(f"Chrome screenshot failed for {html_path} (code {r.returncode})")
    # Crop to exact page if chrome added any chrome.
    im = Image.open(out).convert("RGB")
    expected = (WIDTH * SCALE, HEIGHT * SCALE)
    if im.size[0] >= expected[0] and im.size[1] >= expected[1]:
        im = im.crop((0, 0, expected[0], expected[1]))
    # Downscale to a Nano-friendly size (~1000 px on the long side) while remaining readable.
    target_w = 1000
    ratio = target_w / im.size[0]
    im = im.resize((target_w, int(im.size[1] * ratio)), Image.Resampling.LANCZOS)
    im.save(out, "PNG", optimize=True)
    print(f"wrote {out} {im.size} {out.stat().st_size} bytes")


def add_desk_photo(src: Path, dst: Path, seed: int = 7) -> None:
    """Make a slightly skewed, photographed-on-a-desk JPEG of a clean page."""
    rng = random.Random(seed)
    page = Image.open(src).convert("RGB")
    # Warm the paper a little, as if under indoor light.
    page = ImageEnhance.Color(page).enhance(0.92)
    page = ImageEnhance.Contrast(page).enhance(0.94)
    page = ImageEnhance.Brightness(page).enhance(1.04)

    # Desk background — warm wood grain approximation.
    margin = 140
    W, H = page.size[0] + margin * 2, page.size[1] + margin * 2
    desk = Image.new("RGB", (W, H), (92, 62, 38))
    px = desk.load()
    for y in range(H):
        for x in range(W):
            band = 8 * math.sin(y / 14.0) + 6 * math.sin(x / 55.0)
            n = rng.randint(-10, 10)
            r = int(110 + band + n)
            g = int(72 + band * 0.6 + n * 0.7)
            b = int(42 + n * 0.4)
            px[x, y] = (max(40, min(160, r)), max(28, min(110, g)), max(16, min(70, b)))
    desk = desk.filter(ImageFilter.GaussianBlur(0.6))

    # Soft drop shadow.
    canvas = desk.copy()
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    # Destination quad for a mild perspective (top narrower, rotated a bit).
    pw, ph = page.size
    ox, oy = margin - 10, margin + 20
    skew_x = 48
    skew_y = 28
    quad = [
        (ox + skew_x, oy),
        (ox + pw + 8, oy + skew_y),
        (ox + pw - 18, oy + ph + 10),
        (ox - 20, oy + ph - skew_y + 8),
    ]
    # Shadow under the quad, offset.
    off = 18
    shadow_quad = [(x + off, y + off) for (x, y) in quad]
    sd.polygon(shadow_quad, fill=(20, 10, 4, 130))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    canvas = Image.alpha_composite(canvas.convert("RGBA"), shadow).convert("RGB")

    # Perspective-warp the page into the quad.
    # PIL Image.Transform.PERSPECTIVE maps dest -> source. Compute coefficients.
    def perspective_coeffs(src_pts, dst_pts):
        # Solve for coeffs that map dst to src (PIL convention).
        matrix = []
        for (xs, ys), (xd, yd) in zip(src_pts, dst_pts):
            matrix.append([xd, yd, 1, 0, 0, 0, -xs * xd, -xs * yd])
            matrix.append([0, 0, 0, xd, yd, 1, -ys * xd, -ys * yd])
        A = matrix
        B = [c for p in src_pts for c in p]
        # Simple Gaussian elimination
        n = 8
        M = [A[i] + [B[i]] for i in range(n)]
        for i in range(n):
            # pivot
            piv = max(range(i, n), key=lambda r: abs(M[r][i]))
            M[i], M[piv] = M[piv], M[i]
            div = M[i][i] or 1e-12
            for k in range(i, n + 1):
                M[i][k] /= div
            for r in range(n):
                if r == i:
                    continue
                f = M[r][i]
                for k in range(i, n + 1):
                    M[r][k] -= f * M[i][k]
        return [M[i][n] for i in range(n)]

    src_pts = [(0, 0), (pw, 0), (pw, ph), (0, ph)]
    coeffs = perspective_coeffs(src_pts, quad)
    warped = page.transform((W, H), Image.Transform.PERSPECTIVE, coeffs, Image.Resampling.BICUBIC)
    # Composite non-white? The page has a full background; use a mask of the quad.
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon(quad, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(0.8))
    canvas.paste(warped, (0, 0), mask)

    # Indoor lighting: warm wash + a brighter corner.
    light = Image.new("RGB", (W, H), (255, 230, 190))
    canvas = Image.blend(canvas, light, 0.07)
    # Slight overall blur as a cheap phone camera would.
    canvas = canvas.filter(ImageFilter.GaussianBlur(0.7))
    # Film-ish noise
    noise = Image.effect_noise((W, H), 12).convert("RGB")
    canvas = ImageChops.blend(canvas, ImageChops.overlay(canvas, noise), 0.12)
    # Vignette
    vig = Image.new("L", (W, H), 0)
    vd = ImageDraw.Draw(vig)
    vd.ellipse((-W * 0.05, -H * 0.08, W * 1.05, H * 1.08), fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(80))
    canvas = Image.composite(
        canvas,
        ImageEnhance.Brightness(canvas).enhance(0.72),
        vig,
    )
    # Crop a little tighter, as a phone photo would.
    crop_box = (80, 90, W - 70, H - 70)
    canvas = canvas.crop(crop_box)
    # Final size similar to the clean pages.
    canvas = canvas.resize((1100, int(1100 * canvas.size[1] / canvas.size[0])), Image.Resampling.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(dst, "JPEG", quality=86, optimize=True, subsampling=2)
    print(f"wrote {dst} {canvas.size} {dst.stat().st_size} bytes")


def make_scan(src: Path, dst: Path, seed: int = 3) -> None:
    """A slightly rotated, high-contrast greyscale photocopier look."""
    rng = random.Random(seed)
    page = Image.open(src).convert("RGB")
    gray = ImageOps.grayscale(page)
    gray = ImageOps.autocontrast(gray, cutoff=1)
    gray = ImageEnhance.Contrast(gray).enhance(1.15)
    # faint streaks
    g = gray.convert("RGB")
    px = g.load()
    w, h = g.size
    for _ in range(7):
        x = rng.randint(0, w - 1)
        shade = rng.randint(150, 210)
        for y in range(h):
            jitter = x + rng.randint(-1, 1)
            if 0 <= jitter < w:
                r, gg, b = px[jitter, y]
                px[jitter, y] = (min(255, (r + shade) // 2),) * 3
    g = g.rotate(-2.4, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=(230, 230, 228))
    g = g.filter(ImageFilter.GaussianBlur(0.35))
    noise = Image.effect_noise(g.size, 8).convert("RGB")
    g = ImageChops.blend(g, ImageChops.multiply(g, noise), 0.08)
    g.save(dst, "JPEG", quality=80, optimize=True, subsampling=2)
    print(f"wrote {dst} {g.size} {dst.stat().st_size} bytes")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    docs = {
        "rental-agreement": rental_html(),
        "job-offer-bond": job_html(),
        "loan-sanction": loan_html(),
        "admission-refund": admission_html(),
    }
    paths = {}
    for name, html in docs.items():
        hp = write(f"{name}.html", html)
        png = OUT / f"{name}.png"
        screenshot(hp, png)
        paths[name] = png

    add_desk_photo(paths["rental-agreement"], OUT / "rental-agreement-photo.jpg", seed=11)
    make_scan(paths["loan-sanction"], OUT / "loan-sanction-scan.jpg", seed=5)
    print("done")


if __name__ == "__main__":
    main()
