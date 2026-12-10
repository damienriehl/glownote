import { describe, it, expect, vi } from 'vitest';
import { exportPageMarkdown } from '../../src/lib/export/markdown';
import type { Annotation } from '../../src/lib/types';

function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  return {
    id: 'test-id',
    pageUrl: 'https://example.com/article',
    pageTitle: 'Test Article',
    selectedText: 'highlighted text',
    note: null,
    colorId: 'yellow',
    selectors: {
      quote: { type: 'TextQuoteSelector', exact: 'highlighted text', prefix: '', suffix: '' },
      position: { type: 'TextPositionSelector', start: 10, end: 26 },
    },
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides,
  };
}

describe('markdown export', () => {
  it('keeps the ordinary front matter and highlight layout stable', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-02T03:04:05.000Z'));
      const annotations = [makeAnnotation({ note: 'This is important' })];
      const md = exportPageMarkdown(annotations, 'Test Article', 'https://example.com/article');

      expect(md).toBe(`---
source_url: "https://example.com/article"
title: "Test Article"
captured_at: "2026-01-02T03:04:05.000Z"
doc_type: "web_highlight"
highlight_count: 1
---

> [!highlight-yellow] Highlight
> "highlighted text"
>
> **Note:** This is important
>
> *Location: chars 10-26*

`);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps mixed line endings and blank lines inside adjacent callouts', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-02T03:04:05.000Z'));
      const annotations = [
        makeAnnotation({
          selectedText: 'First line\r\nSecond line\rThird line\n\nLast line',
          note: 'First note\r\nSecond note\rThird note\nLast note',
        }),
        makeAnnotation({
          id: 'second',
          colorId: 'pink',
          selectors: {
            quote: { type: 'TextQuoteSelector', exact: 'highlighted text', prefix: '', suffix: '' },
            position: { type: 'TextPositionSelector', start: 80, end: 96 },
          },
        }),
      ];
      const labels = {
        yellow: 'Key Finding\r\nEvidence\rContext\nSummary',
        pink: 'Important',
        blue: 'Definition',
        green: 'Agree',
        orange: 'Question',
        purple: 'Disagree',
      };

      expect(exportPageMarkdown(annotations, 'Test Article', 'https://example.com/article', labels))
        .toBe([
          '---',
          'source_url: "https://example.com/article"',
          'title: "Test Article"',
          'captured_at: "2026-01-02T03:04:05.000Z"',
          'doc_type: "web_highlight"',
          'highlight_count: 2',
          '---',
          '',
          '> [!highlight-yellow] Key Finding',
          '> Evidence',
          '> Context',
          '> Summary',
          '> "First line',
          '> Second line',
          '> Third line',
          '> ',
          '> Last line"',
          '>',
          '> **Note:** First note',
          '> Second note',
          '> Third note',
          '> Last note',
          '>',
          '> *Location: chars 10-26*',
          '',
          '> [!highlight-pink] Important',
          '> "highlighted text"',
          '>',
          '> *Location: chars 80-96*',
          '',
          '',
        ].join('\n'));
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    { kind: 'empty', annotations: [] },
    { kind: 'populated', annotations: [makeAnnotation()] },
  ])('round-trips front matter scalars in the $kind export', ({ annotations }) => {
    const url = 'https://example.com/"quoted"\\path\t\r\n雪';
    const title = ' "Quoted" \\ title\t\r\nCafé 🌟\u0085\u2028\u2029 ';
    const md = exportPageMarkdown(annotations, title, url);
    const scalars = /^---\nsource_url: ([^\r\n]+)\ntitle: ([^\r\n]+)\n/.exec(md);

    expect(scalars).not.toBeNull();
    const [, encodedUrl, encodedTitle] = scalars!;
    expect(JSON.parse(encodedUrl)).toBe(url);
    expect(JSON.parse(encodedTitle)).toBe(title);
    expect(encodedTitle).not.toMatch(/[\u0085\u2028\u2029]/);
  });

  it('should generate highlight callout blocks', () => {
    const annotations = [makeAnnotation()];
    const md = exportPageMarkdown(annotations, 'Test', 'https://example.com');

    expect(md).toContain('> [!highlight-yellow] Highlight');
    expect(md).toContain('> "highlighted text"');
  });

  it('should include notes when present', () => {
    const annotations = [makeAnnotation({ note: 'This is important' })];
    const md = exportPageMarkdown(annotations, 'Test', 'https://example.com');

    expect(md).toContain('**Note:** This is important');
  });

  it('should sort by document position', () => {
    const annotations = [
      makeAnnotation({ id: '2', selectedText: 'second', selectors: { quote: { type: 'TextQuoteSelector', exact: 'second', prefix: '', suffix: '' }, position: { type: 'TextPositionSelector', start: 50, end: 56 } } }),
      makeAnnotation({ id: '1', selectedText: 'first', selectors: { quote: { type: 'TextQuoteSelector', exact: 'first', prefix: '', suffix: '' }, position: { type: 'TextPositionSelector', start: 10, end: 15 } } }),
    ];
    const md = exportPageMarkdown(annotations, 'Test', 'https://example.com');

    const firstIdx = md.indexOf('"first"');
    const secondIdx = md.indexOf('"second"');
    expect(firstIdx).toBeLessThan(secondIdx);
  });

  it('should use custom labels when provided', () => {
    const annotations = [makeAnnotation()];
    const md = exportPageMarkdown(annotations, 'Test', 'https://example.com', { yellow: 'Key Finding' } as any);

    expect(md).toContain('> [!highlight-yellow] Key Finding');
  });

  it('should handle empty annotations', () => {
    const md = exportPageMarkdown([], 'Test', 'https://example.com');

    expect(md).toContain('highlight_count: 0');
    expect(md).toContain('No highlights');
  });

  it('should include location info', () => {
    const annotations = [makeAnnotation()];
    const md = exportPageMarkdown(annotations, 'Test', 'https://example.com');

    expect(md).toContain('*Location: chars 10-26*');
  });
});
