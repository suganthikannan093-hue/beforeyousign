import { useEffect, useState } from "react";

const KEY = "bys-onboarding-v1";

export function Onboarding() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* private mode */
    }
    setOpen(false);
  }

  if (!open) return null;

  return (
    <aside className="onboard panel" aria-labelledby="onboard-title">
      <p className="kicker">Welcome</p>
      <h2 id="onboard-title">Your page stays on this device first</h2>
      <ol className="onboard-steps">
        <li>
          The first reading runs <strong>on this computer</strong>, in Chrome,
          with Gemini Nano through Firebase AI Logic. Nothing is sent to the
          cloud unless you approve a redacted preview.
        </li>
        <li>
          For on-device reading, use Chrome 139+ on a desktop, enable{" "}
          <code>chrome://flags/#prompt-api-for-gemini-nano-multimodal-input</code>,
          restart, then click <strong>Initialize on-device model</strong> on the
          Nano test page. The first download takes a few minutes and happens
          once.
        </li>
        <li>
          A follow-up question, a Hindi or Tamil translation, or a multi-page
          PDF can use the cloud — only after you review exactly what would
          leave this device.
        </li>
        <li>
          This is <strong>not legal advice</strong>. It can miss a clause or
          misread a photograph. Sample pages are fictional.
        </li>
      </ol>
      <div className="row">
        <button type="button" onClick={dismiss}>
          Get started
        </button>
        <button type="button" className="secondary" onClick={dismiss}>
          Dismiss
        </button>
      </div>
    </aside>
  );
}
