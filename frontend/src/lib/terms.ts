import { marked } from "marked";

/**
 * Renders Standard Terms to HTML. The templates mark sub-items "a." or "iv.",
 * which Markdown does not read as lists: they run into the paragraph above, or
 * become a code block. Each is turned into a list item that keeps its letter.
 */
export function renderTerms(markdown: string): string {
  const nested = markdown.replace(
    /^( {4,})([a-z]|[ivx]+)\. /gm,
    '$1- <span class="marker">$2.</span> ',
  );
  return marked.parse(nested, { async: false });
}
