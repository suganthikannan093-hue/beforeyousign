/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RECAPTCHA_SITE_KEY?: string;
  readonly VITE_APPCHECK_DEBUG_TOKEN?: string;
}

interface LanguageModelStatic {
  availability(options?: unknown): Promise<string>;
  create(options?: unknown): Promise<unknown>;
}

interface Window {
  FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
  LanguageModel?: LanguageModelStatic;
}

declare const LanguageModel: LanguageModelStatic | undefined;
