import { describe, it, expect, beforeEach } from 'vitest';

// We need to test anchoring logic with real DOM
describe('anchoring', () => {
  beforeEach(() => {
    document.body.innerHTML = '<p>This is a test paragraph with some sample text for highlighting.</p>';
  });

  it('should convert a Range to TextQuoteSelector', async () => {
    const { rangeToQuoteSelector } = await import('../../src/lib/highlight/anchoring');

    const p = document.querySelector('p')!;
    const textNode = p.firstChild!;
    const range = document.createRange();
    range.setStart(textNode, 10);
    range.setEnd(textNode, 24);

    const selector = rangeToQuoteSelector(range);
    expect(selector.type).toBe('TextQuoteSelector');
    expect(selector.exact).toBe('test paragraph');
    expect(selector.prefix).toBeTruthy();
    expect(selector.suffix).toBeTruthy();
  });

  it('should convert a Range to TextPositionSelector', async () => {
    const { rangeToPositionSelector } = await import('../../src/lib/highlight/anchoring');

    const p = document.querySelector('p')!;
    const textNode = p.firstChild!;
    const range = document.createRange();
    range.setStart(textNode, 10);
    range.setEnd(textNode, 24);

    const selector = rangeToPositionSelector(range);
    expect(selector.type).toBe('TextPositionSelector');
    expect(selector.start).toBe(10);
    expect(selector.end).toBe(24);
  });

  it('should resolve TextPositionSelector back to Range', async () => {
    const { positionSelectorToRange } = await import('../../src/lib/highlight/anchoring');

    const range = positionSelectorToRange({
      type: 'TextPositionSelector',
      start: 10,
      end: 24,
    });

    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('test paragraph');
  });

  it('should resolve TextQuoteSelector back to Range', async () => {
    const { quoteSelectorToRange } = await import('../../src/lib/highlight/anchoring');

    const range = quoteSelectorToRange({
      type: 'TextQuoteSelector',
      exact: 'test paragraph',
      prefix: 'is a ',
      suffix: ' with',
    });

    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('test paragraph');
  });

  it('should handle resolveSelectors with position first', async () => {
    const { resolveSelectors } = await import('../../src/lib/highlight/anchoring');

    const range = resolveSelectors(
      { type: 'TextQuoteSelector', exact: 'test paragraph', prefix: 'is a ', suffix: ' with' },
      { type: 'TextPositionSelector', start: 10, end: 24 }
    );

    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('test paragraph');
  });

  it('should fall back to quote when position gives wrong text', async () => {
    const { resolveSelectors } = await import('../../src/lib/highlight/anchoring');

    // Wrong position, but correct quote
    const range = resolveSelectors(
      { type: 'TextQuoteSelector', exact: 'sample text', prefix: 'some ', suffix: ' for' },
      { type: 'TextPositionSelector', start: 999, end: 1010 }
    );

    expect(range).not.toBeNull();
    expect(range!.toString()).toBe('sample text');
  });

  it.each([
    {
      layout: 'paragraphs with different prefixes',
      original: '<p>Field notes: <span class="quote">repeated quote</span> from the survey.</p>',
      inserted: '<p>Draft notes: <span class="quote">repeated quote</span> from the survey.</p>',
    },
    {
      layout: 'inline elements with different suffixes',
      original: '<p>Finding: <em class="quote">repeated </em><strong class="quote">quote</strong> in the final report.</p>',
      inserted: '<p>Finding: <em class="quote">repeated </em><strong class="quote">quote</strong> in the draft report.</p>',
    },
    {
      layout: 'PDF text layers on different pages',
      original: '<div class="page" data-page-number="2"><div class="textLayer"><span>Results: </span><span class="quote">repeated quote</span><span> Sample group B</span></div></div>',
      inserted: '<div class="page" data-page-number="1"><div class="textLayer"><span>Methods: </span><span class="quote">repeated quote</span><span> Sample group A</span></div></div>',
    },
  ])('should re-anchor repeated text after insertion in $layout', async ({ original, inserted }) => {
    const {
      positionSelectorToRange, rangeToPositionSelector, rangeToQuoteSelector, resolveSelectors,
    } = await import('../../src/lib/highlight/anchoring');

    document.body.innerHTML = original;
    const quoteElements = document.querySelectorAll('.quote');
    const start = quoteElements[0].firstChild!;
    const end = quoteElements[quoteElements.length - 1].firstChild!;
    const range = document.createRange();
    range.setStart(start, 0);
    range.setEnd(end, end.textContent!.length);
    const quote = rangeToQuoteSelector(range);
    const position = rangeToPositionSelector(range);

    document.body.insertAdjacentHTML('afterbegin', inserted);

    const staleRange = positionSelectorToRange(position);
    expect(staleRange?.toString()).toBe('repeated quote');
    expect(staleRange?.startContainer).toBe(document.querySelector('.quote')!.firstChild);
    const resolved = resolveSelectors(quote, position);
    expect(resolved?.toString()).toBe('repeated quote');
    expect(resolved?.startContainer).toBe(start);
    expect(resolved?.endContainer).toBe(end);
  });

  it.each([
    { context: 'matching', prefix: 'Before ', suffix: ' after' },
    { context: 'empty', prefix: '', suffix: '' },
    { context: 'outdated', prefix: 'Missing ', suffix: ' context' },
  ])('should keep a text-matching position with $context context when no other match scores higher', async ({ prefix, suffix }) => {
    const { rangeToPositionSelector, resolveSelectors } = await import('../../src/lib/highlight/anchoring');

    document.body.innerHTML = '<p>Before <span>repeated quote</span> after</p>'.repeat(2);
    const target = document.querySelectorAll('span')[1];
    const range = document.createRange();
    range.selectNodeContents(target);
    const quote = { type: 'TextQuoteSelector' as const, exact: 'repeated quote', prefix, suffix };

    const resolved = resolveSelectors(quote, rangeToPositionSelector(range));

    expect(resolved?.startContainer).toBe(target.firstChild);
  });

  it('should use the first quote match when neither position nor context identifies a copy', async () => {
    const { resolveSelectors } = await import('../../src/lib/highlight/anchoring');

    document.body.innerHTML = '<p>Before <span>repeated quote</span> after</p>'.repeat(2);
    const resolved = resolveSelectors(
      { type: 'TextQuoteSelector', exact: 'repeated quote', prefix: '', suffix: '' },
      { type: 'TextPositionSelector', start: 0, end: 14 }
    );

    expect(resolved?.startContainer).toBe(document.querySelector('span')!.firstChild);
  });
});
