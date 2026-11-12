/**
 * Public Firebase web-app config. The apiKey is a client key, intended to
 * ship in the browser; protect the project with App Check (and optional
 * HTTP-referrer restrictions in Google Cloud). Do not put server secrets
 * or a reCAPTCHA *secret* key here.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyDFXR_wKPYnoopu4Wmk5JH1pvhYMuUjF5k",
  authDomain: "beforeyousign-206d0.firebaseapp.com",
  projectId: "beforeyousign-206d0",
  storageBucket: "beforeyousign-206d0.firebasestorage.app",
  messagingSenderId: "285762683772",
  appId: "1:285762683772:web:97df1ae25056b0c49f1af9",
} as const;

/** Default and fastest suitable cloud model as of Firebase JS SDK v13 (Nov 2026).
 *  Documented as the Gemini 3 "high-volume, cost-sensitive workhorse"
 *  (billing not required). gemini-3.8-flash is higher-quality but slower;
 *  we keep flash-lite for extraction latency.
 *  https://firebase.google.com/docs/ai-logic/models
 */
export const CLOUD_MODEL = "gemini-3.5-flash-lite";
