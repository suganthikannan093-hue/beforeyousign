export type PromptAvailability =
  | "unavailable"
  | "downloadable"
  | "downloading"
  | "available"
  | "unsupported";

export interface PromptApiStatus {
  availability: PromptAvailability;
  chromeVersion: number | null;
  isChromeDesktop: boolean;
  hasLanguageModel: boolean;
  detail: string;
}

function chromeVersion(): number | null {
  const m = navigator.userAgent.match(/Chrome\/(\d+)/);
  return m ? Number(m[1]) : null;
}

function isChromeDesktop(): boolean {
  const ua = navigator.userAgent;
  return /Chrome\//.test(ua) && !/Edg\//.test(ua) && !/OPR\//.test(ua) && !/Mobile|Android|iPhone/.test(ua);
}

function languageModel(): LanguageModelStatic | undefined {
  const fromWindow = window.LanguageModel;
  const fromGlobal =
    typeof LanguageModel !== "undefined" ? LanguageModel : undefined;
  return fromWindow ?? fromGlobal;
}

/**
 * Checks Chrome's Prompt API (the on-device path used by Firebase AI Logic).
 * Docs: https://firebase.google.com/docs/ai-logic/hybrid/web/get-started
 * Flag: chrome://flags/#prompt-api-for-gemini-nano-multimodal-input
 */
export async function checkPromptApi(): Promise<PromptApiStatus> {
  const version = chromeVersion();
  const desktop = isChromeDesktop();
  const LM = languageModel();

  if (!LM) {
    let detail =
      "The Prompt API (LanguageModel) is not available on this page.";
    if (!desktop) {
      detail =
        "On-device inference needs Chrome on Desktop, version 139 or higher. Other browsers and Chrome on mobile fall back to the cloud (after you approve).";
    } else if (version !== null && version < 139) {
      detail = `Chrome ${version} is too old. Update to 139 or higher at chrome://settings/help.`;
    } else {
      detail =
        "Enable chrome://flags/#prompt-api-for-gemini-nano-multimodal-input, set it to Enabled, and restart Chrome. Then reload this page.";
    }
    return {
      availability: "unsupported",
      chromeVersion: version,
      isChromeDesktop: desktop,
      hasLanguageModel: false,
      detail,
    };
  }

  try {
    const raw = await LM.availability();
    const availability = (
      ["unavailable", "downloadable", "downloading", "available"].includes(raw)
        ? raw
        : "unavailable"
    ) as PromptAvailability;
    const hints: Record<PromptAvailability, string> = {
      available: "The on-device model is already on this computer and ready.",
      downloadable:
        "The on-device model can be downloaded. Click “Initialize on-device model” — this needs a click, and the download can take several minutes.",
      downloading:
        "The on-device model is already downloading. You can initialise to watch progress, or wait.",
      unavailable:
        "The Prompt API is present but the model is unavailable. This is often a hardware limit (Chrome asks for about 22 GB free disk, and either a GPU with more than 4 GB of VRAM or a CPU with 16 GB of RAM and 4 or more cores).",
      unsupported: "",
    };
    return {
      availability,
      chromeVersion: version,
      isChromeDesktop: desktop,
      hasLanguageModel: true,
      detail: `Prompt API reports “${availability}”. ${hints[availability]}`,
    };
  } catch (err) {
    return {
      availability: "unavailable",
      chromeVersion: version,
      isChromeDesktop: desktop,
      hasLanguageModel: true,
      detail: `LanguageModel.availability() failed: ${summariseError(err)}`,
    };
  }
}

export function summariseError(err: unknown): string {
  if (err instanceof Error) {
    return err.message || err.name;
  }
  return String(err);
}
