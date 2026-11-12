# BeforeYouSign

A private “read this before you sign or pay” web app, built for the
[#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com) contest.

Photograph one page of a rental agreement, a job offer with a service bond, a
loan sanction or an admission form. The first reading runs **on this device**
(Chrome’s Gemini Nano, through Firebase AI Logic). A deeper explanation, a
follow-up question, a translation, or a multi-page PDF goes to the **cloud
only after you approve a redacted preview**.

This is **not legal advice**. The bundled sample documents are fictional:
every name, address, bank, college and company is invented, and each page is
watermarked.

## What Phase 1 includes

- Vite + React + TypeScript app with Firebase JS SDK 13.3.0 (hybrid inference
  requires **≥ 12.5.0**).
- Home: upload or camera, results cards, privacy-receipt modal, on-device vs
  cloud badge with latency.
- `/nano-test`: Prompt API availability, model-download button with progress,
  six bundled samples, JSON + `inferenceSource` + latency per sample, and a
  cloud path behind the privacy receipt.
- Six fictional page images (four clean documents, one photographed-at-an-angle
  variant, one photocopier-style scan).

## Requirements

- **On-device inference:** Chrome on Desktop, version **139 or higher**. Enable

  `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`

  set it to **Enabled**, and restart Chrome. The on-device model needs roughly
  22 GB free disk, and either a GPU with more than 4 GB of VRAM or a CPU with
  16 GB of RAM and 4 or more cores. See the
  [Firebase hybrid getting-started guide](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started).
- **Cloud inference:** a Firebase project with AI Logic and the Gemini
  Developer API (already set up on `beforeyousign-206d0`, Spark plan), plus
  App Check (see below). Other browsers, and Chrome without the flag, can use
  the cloud path after you approve the privacy receipt.

## Local setup

```bash
npm install
npm run dev
```

Open http://localhost:5173 and http://localhost:5173/nano-test.

```bash
npm run build        # production build; must pass
npm run preview      # serve the production build
npm run generate-samples   # regenerate public/samples (needs Chrome + Pillow)
```

The Firebase web config is public client configuration (the apiKey is a
browser key). Do not commit a reCAPTCHA **secret**, an App Check debug token,
or a `.env` file.

## How a browser operator should run the Nano test

1. Use **Chrome 139+ on a desktop**. In `chrome://settings/help`, confirm the
   version. If you are on another browser, you will only be able to exercise
   the cloud path.
2. Open `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, set it
   to **Enabled**, and **restart Chrome**.
3. Open the deployed `/nano-test` URL (or http://localhost:5173/nano-test).
4. Read the Setup panel. It reports Chrome version, Prompt API availability
   (`available` / `downloadable` / `downloading` / `unavailable`), and App
   Check status.
5. **Localhost only, for the cloud path:** open DevTools → Console. If you see
   `AppCheck debug token: "…"`, copy it. In the Firebase console go to
   **Security → App Check → Apps** → **BeforeYouSign Web** → ⋮ →
   **Manage debug tokens** → add the token. Reload. Do **not** add `localhost`
   to the reCAPTCHA allowed domains.
6. Click **Initialize on-device model**. This must be a real click. The first
   download can take several minutes; watch the progress bar. Wait until the
   panel says the model is ready (Prompt API: `available`).
7. Leave the mode on **ONLY_ON_DEVICE** and click **Run all six samples**.
   Each card should show an **On-device** badge, a latency in milliseconds,
   and the extracted JSON (document type, amounts, dates, lock-in, penalties,
   plain-language risk flags).
8. Optionally switch to **ONLY_IN_CLOUD**, approve the privacy receipt, and
   run again to compare the cloud fallback. Use **PREFER_ON_DEVICE** to
   confirm that the SDK falls back if Nano is not ready.

The photographed rental (`rental-agreement-photo.jpg`) and the scanned loan
(`loan-sanction-scan.jpg`) are the hard cases. Note any misread amounts,
missed lock-in clauses, or invented figures — that is the point of this test.

## Firebase AI Logic API (verified 12 Nov 2026)

All inference goes through Firebase AI Logic. No other model APIs are used.

```ts
import {
  getAI, getGenerativeModel, GoogleAIBackend,
  InferenceMode, InferenceSource, Schema,
} from "firebase/ai";

const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
const model = getGenerativeModel(ai, {
  mode: InferenceMode.PREFER_ON_DEVICE, // or ONLY_ON_DEVICE / ONLY_IN_CLOUD
  inCloudParams: {
    model: "gemini-3.5-flash-lite",
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: extractionSchema,
    },
  },
  onDeviceParams: {
    promptOptions: { responseConstraint: extractionSchema },
    createOptions: {
      expectedInputs: [{ type: "image" }, { type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
    },
  },
});

// After a user click, and before generateContent():
await model.initializeDeviceModel((fraction) => { /* 0–1 */ });

const result = await model.generateContent([prompt, imagePart]);
result.response.inferenceSource; // InferenceSource.ON_DEVICE ("on_device")
                                 // or InferenceSource.IN_CLOUD ("in_cloud")
result.response.text();
```

Image parts follow the documented shape:

```ts
{ type: "inlineData", inlineData: { data: base64, mimeType: "image/png" } }
```

On-device supports JPEG and PNG only, a 9216-token limit, and single-turn
text generation (no chat, no PDFs). PDFs and follow-up Q&A use
`InferenceMode.ONLY_IN_CLOUD`.

Documentation:

- [Get started with hybrid inference (Web)](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)
- [Configuration options (`mode`, `onDeviceParams`, `inCloudParams`, `inferenceSource`)](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options)
- [Structured output](https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output)
- [App Check with reCAPTCHA Enterprise](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)
- [App Check debug provider](https://firebase.google.com/docs/app-check/web/debug-provider)
- [Prevent Gemini API abuse with App Check](https://firebase.google.com/docs/ai-logic/app-check)

## App Check — exact console steps (not yet done)

App Check is **already enforced** for Firebase AI Logic on this project, but
the web app is **not yet registered** with a production attestation provider.
Until that is done, **cloud** calls from a production deployment will be
rejected. On-device calls are local and do not need App Check.

Do this in the Google account that owns project `beforeyousign-206d0`. Do
not add `localhost` as a reCAPTCHA domain.

### A. Create a score-based reCAPTCHA Enterprise site key

1. Open the [reCAPTCHA / Fraud Defense page](https://console.cloud.google.com/security/recaptcha?project=beforeyousign-206d0)
   in the Google Cloud console. Confirm the project picker shows
   `beforeyousign-206d0`.
2. If you are prompted, click **Enable** to enable the **reCAPTCHA Enterprise
   API**.
3. Click **Create key**.
   - Display name: `BeforeYouSign Web`.
   - Platform type: **Website**.
   - Under domains, add the production host (for example
     `beforeyousign.vercel.app`) and any preview host you will actually use.
     **Do not add `localhost`.**
   - Leave **Use checkbox challenge** **unchecked** (App Check requires a
     score-based key).
   - Click **Create Key**.
4. Copy the **Site key** (a public key). Leave the secret key unused — App
   Check does not need it in the app.

### B. Register the web app in Firebase App Check

1. Open [Firebase App Check](https://console.firebase.google.com/project/beforeyousign-206d0/apicheck)
   (left nav: **Security → App Check**).
2. Open the **Apps** tab.
3. Find the web app **BeforeYouSign Web**. Click **Register**, or the ⋮
   overflow menu and then **Register**.
4. Choose provider **reCAPTCHA Enterprise**.
5. Paste the site key from step A. Leave the app risk threshold at **0.5**
   (recommended; on the Spark plan the allowed values are 0.1, 0.3, 0.5, 0.7
   and 0.9).
6. Click **Save**.

### C. Confirm enforcement for AI Logic

1. Still in App Check, open the **APIs** tab.
2. Find the row **Firebase AI Logic**. It should already say **Enforced**.
3. If it says **Unenforced**, click the row and click **Enforce**.

### D. Put the site key in the build and redeploy

1. Create `.env.local` (gitignored) with:

   ```
   VITE_RECAPTCHA_SITE_KEY=the-site-key-from-step-A
   ```

   This is a public site key, not a secret, but it still should not be
   confused with the secret key.
2. Rebuild and redeploy (`npm run build`, then Vercel). The same variable can
   be set in the Vercel project as `VITE_RECAPTCHA_SITE_KEY` (Production and
   Preview) so later deploys pick it up.
3. After deploy, load the live site once and confirm cloud extraction on
   `/nano-test` (ONLY_IN_CLOUD, after the privacy receipt) returns JSON
   rather than an App Check error.

### E. Debug tokens, for localhost only

1. Run `npm run dev`. The dev build sets `self.FIREBASE_APPCHECK_DEBUG_TOKEN
   = true` **before** `initializeAppCheck`.
2. Open the app, then DevTools → Console. Copy the printed debug token.
3. Firebase console → **Security → App Check → Apps** → **BeforeYouSign Web**
   → ⋮ → **Manage debug tokens** → add the token → Save.
4. Reload localhost. Cloud calls from that browser, on that machine, should
   now be accepted.
5. **Never commit the token. Never ship it in a production build.** If it
   leaks, delete it under Manage debug tokens immediately.

## Licence

Apache License 2.0. See [LICENSE](./LICENSE).

## Contest notes

- Deadline: 1 December 2026, 3:30 AM IST.
- All model calls use Firebase AI Logic. The public repository will carry
  this Apache-2.0 licence. No secrets or real personal data are committed.
- This product is a reading aid, not legal advice, and uses only fictional
  sample documents until a user uploads their own page.
