/**
 * Cloud follow-up answers sometimes arrive with Markdown emphasis and list
 * markers. The answer box shows plain text, so turn them into readable
 * plain text instead of showing raw asterisks.
 */
export function toPlainText(text: string): string {
  return text
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s+/, "")
        .replace(/^(\s*)[*-]\s+/, "$1• ")
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/__(.+?)__/g, "$1")
        .replace(/(^|[^*\w])\*(?!\s)([^*\n]+?)\*(?!\w)/g, "$1$2"),
    )
    .join("\n")
    .trim();
}
