export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div className="disclaimer" role="note">
      <strong>This is not legal advice.</strong>{" "}
      {compact
        ? "BeforeYouSign is a reading aid. It can miss clauses or misread a photograph. Do not rely on it as counsel, and do not use it on someone else's private document without their permission."
        : "BeforeYouSign is a reading aid for people looking at a document they may sign or pay. It can miss clauses, misread a photograph, or invent a figure. It is not a substitute for a lawyer, and the sample pages in this app are fictional. Do not upload a document that is not yours."}
    </div>
  );
}
