import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { useOnline } from "../lib/offline";
import { checkPromptApi, type PromptAvailability } from "../lib/promptApi";

/** What the hybrid router will do on this browser, shown in the header. */
function useAiMode(): PromptAvailability | null {
  const [mode, setMode] = useState<PromptAvailability | null>(null);
  useEffect(() => {
    let alive = true;
    const run = () =>
      void checkPromptApi()
        .then((s) => alive && setMode(s.availability))
        .catch(() => alive && setMode("unsupported"));
    run();
    const id = window.setInterval(run, 15000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  return mode;
}

const AI_MODE_LABEL: Record<PromptAvailability, string> = {
  available: "Gemini Nano ready · on-device",
  downloading: "Gemini Nano downloading",
  downloadable: "Gemini Nano downloadable",
  unavailable: "No Nano here · cloud after consent",
  unsupported: "No Nano here · cloud after consent",
};

export function Header() {
  const online = useOnline();
  const aiMode = useAiMode();
  return (
    <header className="site-header wrap">
      <NavLink to="/" className="brand">
        <span className="seal" aria-hidden="true">
          BYS
        </span>
        <span>
          <span className="brand-name">BeforeYouSign</span>
          <span className="brand-tag">Read this before you sign or pay</span>
        </span>
      </NavLink>
      <nav className="nav" aria-label="Primary">
        {aiMode && (
          <span
            className={`net-pill ai-pill ${aiMode === "available" ? "ai-device" : aiMode === "downloadable" || aiMode === "downloading" ? "ai-pending" : "ai-cloud"}`}
            role="status"
            title="Firebase AI Logic hybrid inference: on-device (Gemini Nano via Chrome's Prompt API) when available, otherwise cloud only after you approve a privacy receipt."
            data-testid="ai-mode"
          >
            <span className="badge-dot" aria-hidden="true" />
            {AI_MODE_LABEL[aiMode]}
          </span>
        )}
        <span
          className={`net-pill ${online ? "net-on" : "net-off"}`}
          role="status"
          aria-live="polite"
        >
          <span className="badge-dot" aria-hidden="true" />
          {online ? "Online" : "Offline"}
        </span>
        <NavLink to="/" end>
          Home
        </NavLink>
        <NavLink to="/wallet">Wallet</NavLink>
        <NavLink to="/nano-test">Nano test</NavLink>
      </nav>
    </header>
  );
}
