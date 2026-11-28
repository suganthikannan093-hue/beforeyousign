import { initializeApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import { firebaseConfig } from "./config";

export const firebaseApp = initializeApp(firebaseConfig);

export type AppCheckMode = "recaptcha-enterprise" | "debug" | "unconfigured";

export interface AppCheckStatus {
  mode: AppCheckMode;
  message: string;
}

/**
 * App Check must initialise before any Firebase AI Logic call. In `npm run
 * dev`, the debug provider is turned on automatically (a token is printed
 * in the browser console and must be safelisted). Production builds only
 * initialise a provider when VITE_RECAPTCHA_SITE_KEY is set at build time.
 *
 * Docs:
 *   https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
 *   https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider
 *   https://firebase.google.com/docs/app-check/web/debug-provider
 */
function setupAppCheck(): AppCheckStatus {
  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY?.trim();

  // Optional fixed debug token for a local, never-deployed build (for example
  // `vite build --mode record` with a gitignored .env.record.local) used to
  // record the demo from an automated browser, which reCAPTCHA scores as a
  // bot. The token must be registered under App Check → Manage debug tokens
  // and deleted afterwards. Vercel builds never set this variable.
  const fixedDebugToken = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN?.trim();
  if (fixedDebugToken) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = fixedDebugToken;
  } else if (import.meta.env.DEV) {
    // Must be set BEFORE initializeAppCheck. Never baked into production.
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }

  if (siteKey && fixedDebugToken) {
    initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    return {
      mode: "debug",
      message: "Local recording build: App Check is using a registered debug token.",
    };
  }

  if (siteKey) {
    initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    if (import.meta.env.DEV) {
      return {
        mode: "debug",
        message:
          "Dev build: App Check debug provider is on (a site key is also present). Register the debug token printed in the console under Firebase → App Check → Apps → Manage debug tokens. Do not add localhost to the reCAPTCHA allowed domains.",
      };
    }
    return {
      mode: "recaptcha-enterprise",
      message: "App Check is using reCAPTCHA Enterprise.",
    };
  }

  if (import.meta.env.DEV) {
    // A provider is required; the debug token short-circuits attestation so
    // this placeholder site key is never used against the real reCAPTCHA API
    // once the debug token is set.
    initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(
        "debug-placeholder-not-a-real-site-key",
      ),
      isTokenAutoRefreshEnabled: true,
    });
    return {
      mode: "debug",
      message:
        "Dev build without VITE_RECAPTCHA_SITE_KEY. Using the App Check debug provider. Copy the debug token from the browser console and safelist it under Firebase → Security → App Check → Apps → BeforeYouSign Web → ⋮ → Manage debug tokens. Cloud calls fail until that token is registered. Do not add localhost to the reCAPTCHA allowed domains.",
    };
  }

  return {
    mode: "unconfigured",
    message:
      "This production build has no VITE_RECAPTCHA_SITE_KEY. On-device inference still works. Cloud inference will be rejected by App Check until a reCAPTCHA Enterprise site key is registered, the env var is set, and the app is rebuilt. See the README for exact console steps.",
  };
}

export const appCheckStatus: AppCheckStatus = setupAppCheck();
