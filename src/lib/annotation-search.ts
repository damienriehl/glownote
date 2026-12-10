import type { Annotation } from './types';

function normalizeSearchText(text: string): string {
  // Normalize equivalent inputs before casing, then recompose the result.
  return text.normalize('NFC').toLowerCase().normalize('NFC');
}

export function createAnnotationSearchFilter(query: string) {
  const normalizedQuery = normalizeSearchText(query);
  return (annotation: Annotation) =>
    normalizeSearchText(annotation.selectedText).includes(normalizedQuery) ||
    normalizeSearchText(annotation.note ?? '').includes(normalizedQuery);
}
