export function contentToHtml(content: string): string {
  if (!content) return "";
  return content
    .split("\n\n")
    .map((paragraph) => {
      const escaped = paragraph
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      const withBreaks = escaped.replace(/\n/g, "<br>");
      return `<p>${withBreaks || "<br>"}</p>`;
    })
    .join("");
}

export function htmlToContent(root: HTMLElement): string {
  const paragraphs = Array.from(root.querySelectorAll(":scope > p"));
  if (paragraphs.length === 0) {
    return root.innerText.replace(/\u00a0/g, " ").trimEnd();
  }
  return paragraphs
    .map((paragraph) => (paragraph as HTMLElement).innerText.replace(/\u00a0/g, " "))
    .join("\n\n");
}
