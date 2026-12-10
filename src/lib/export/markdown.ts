import type { Annotation } from '../types';
import { DEFAULT_CATEGORIES, type ColorId } from '../colors';

/** Generate YAML front matter + highlight blocks */
export function exportPageMarkdown(
  annotations: Annotation[],
  pageTitle: string,
  pageUrl: string,
  customLabels?: Record<ColorId, string>
): string {
  const frontMatter = `---\nsource_url: ${encodeYamlScalar(pageUrl)}\ntitle: ${encodeYamlScalar(pageTitle)}\n`;

  if (annotations.length === 0) {
    return `${frontMatter}highlight_count: 0\n---\n\nNo highlights on this page.\n`;
  }

  // Sort by document position
  const sorted = [...annotations].sort(
    (a, b) => a.selectors.position.start - b.selectors.position.start
  );

  const capturedAt = new Date().toISOString();

  // YAML front matter
  let md = `${frontMatter}captured_at: "${capturedAt}"\ndoc_type: "web_highlight"\nhighlight_count: ${sorted.length}\n---\n\n`;

  // Highlight blocks
  for (const annotation of sorted) {
    const label = customLabels?.[annotation.colorId]
      ?? DEFAULT_CATEGORIES[annotation.colorId]?.label
      ?? annotation.colorId;

    md += `> [!highlight-${annotation.colorId}] ${escapeBlockquote(label)}\n`;
    md += `> "${escapeBlockquote(annotation.selectedText)}"\n`;

    if (annotation.note) {
      md += `>\n> **Note:** ${escapeBlockquote(annotation.note)}\n`;
    }

    md += `>\n> *Location: chars ${annotation.selectors.position.start}-${annotation.selectors.position.end}*\n\n`;
  }

  return md;
}

function encodeYamlScalar(value: string): string {
  // Escape characters JSON permits literally that YAML may reject or treat as line breaks.
  return JSON.stringify(value).replace(/[\u007f-\u009f\u2028\u2029\ufffe\uffff]/g, (character) =>
    `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`
  );
}

/** Normalize line endings and prefix blockquote continuation lines. */
function escapeBlockquote(s: string): string {
  return s.replace(/\r\n?|\n/g, '\n> ');
}
