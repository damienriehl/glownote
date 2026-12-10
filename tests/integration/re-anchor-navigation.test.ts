import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineContentScript } from 'wxt/sandbox';
import { clearAllHighlights, getActiveHighlights } from '../../src/lib/highlight/css-highlight';
import { getOrphanedAnnotations } from '../../src/lib/highlight/re-anchor';
import { getAnnotationsForPage } from '../../src/lib/storage/db';
import type { Annotation } from '../../src/lib/types';

vi.mock('wxt/client', () => ({ createShadowRootUi: vi.fn() }));
vi.mock('../../src/lib/storage/db', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/lib/storage/db')>(),
  getAnnotationsForPage: vi.fn(),
}));

const readAnnotations = vi.mocked(getAnnotationsForPage);
const originalUrl = window.location.href;
const pageUrl = (path: string) => new URL(path, originalUrl).href;

function annotations(page: string, revision: string): Annotation[] {
  return [
    { id: `${revision}-rendered`, text: 'Visible passage' },
    { id: `${revision}-orphan`, text: 'Missing quotation' },
  ].map(({ id, text }) => ({
    id,
    pageUrl: pageUrl(page),
    pageTitle: 'Example article',
    selectedText: text,
    note: null,
    colorId: 'yellow',
    selectors: {
      quote: { type: 'TextQuoteSelector', exact: text, prefix: '', suffix: '' },
      position: { type: 'TextPositionSelector', start: 0, end: text.length },
    },
    createdAt: 0,
    updatedAt: 0,
  }));
}

function deferRead() {
  const read = Promise.withResolvers<Annotation[]>();
  readAnnotations.mockReturnValueOnce(read.promise);
  return read;
}

function expectHighlights(revision: string) {
  expect({
    renderedIds: [...getActiveHighlights().keys()],
    orphanIds: getOrphanedAnnotations().map(({ id }) => id),
  }).toEqual({
    renderedIds: [`${revision}-rendered`],
    orphanIds: [`${revision}-orphan`],
  });
}

async function navigate(path: string) {
  window.history.replaceState(null, '', path);
  await vi.advanceTimersByTimeAsync(1000);
}

async function rerender() {
  const nodes = Array.from({ length: 4 }, () => document.createElement('p'));
  document.querySelector('main')!.append(...nodes);
  await Promise.resolve(); // Let jsdom deliver the mutations before advancing the debounce.
  await vi.advanceTimersByTimeAsync(500);
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('defineContentScript', defineContentScript);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(MutationObserver.prototype, 'observe');
  vi.spyOn(document, 'addEventListener');
  vi.mocked(chrome.storage.sync.get).mockResolvedValue({});
  window.history.replaceState(null, '', '/initial');
  document.body.innerHTML = '<main><p>Visible passage in the article.</p></main>';
  readAnnotations.mockResolvedValueOnce(annotations('/initial', 'initial'));

  const { default: contentScript } = await import('../../src/entrypoints/glownote.content');
  await contentScript.main({} as Parameters<typeof contentScript.main>[0]);
  expectHighlights('initial');
});

afterEach(() => {
  for (const observer of vi.mocked(MutationObserver.prototype.observe).mock.contexts) {
    observer.disconnect();
  }
  for (const [type, listener, options] of vi.mocked(document.addEventListener).mock.calls) {
    document.removeEventListener(type, listener, options);
  }
  clearAllHighlights();
  document.body.replaceChildren();
  window.history.replaceState(null, '', originalUrl);
  readAnnotations.mockReset();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('content-script re-anchoring', () => {
  it('keeps the newer navigation when an older URL read finishes last', async () => {
    const older = deferRead();
    await navigate('/older');
    const newer = deferRead();
    await navigate('/newer');
    expect(readAnnotations).toHaveBeenNthCalledWith(2, pageUrl('/older'));
    expect(readAnnotations).toHaveBeenNthCalledWith(3, pageUrl('/newer'));

    newer.resolve(annotations('/newer', 'newer'));
    await newer.promise;
    expectHighlights('newer');

    older.resolve(annotations('/older', 'older'));
    await older.promise;
    expectHighlights('newer');
  });

  it('discards a read after the URL changes before the next SPA poll', async () => {
    const older = deferRead();
    await navigate('/older');
    window.history.replaceState(null, '', '/newer');
    expect(readAnnotations).toHaveBeenCalledTimes(2);

    older.resolve(annotations('/older', 'older'));
    await older.promise;
    expectHighlights('initial');
  });

  it('keeps the newer DOM re-anchor when a read on the same URL finishes last', async () => {
    const older = deferRead();
    await rerender();
    const newer = deferRead();
    await rerender();
    expect(readAnnotations).toHaveBeenNthCalledWith(2, pageUrl('/initial'));
    expect(readAnnotations).toHaveBeenNthCalledWith(3, pageUrl('/initial'));

    newer.resolve(annotations('/initial', 'newer'));
    await newer.promise;
    expectHighlights('newer');

    older.resolve(annotations('/initial', 'older'));
    await older.promise;
    expectHighlights('newer');
  });

  it.each([
    { source: 'DOM observer', trigger: rerender, path: '/initial' },
    { source: 'SPA poller', trigger: () => navigate('/newer'), path: '/newer' },
  ])('preserves the last successful result after a $source read fails', async ({ trigger, path }) => {
    const failure = new Error('IndexedDB read failed');
    const failed = deferRead();
    await trigger();
    expect(readAnnotations).toHaveBeenNthCalledWith(2, pageUrl(path));

    failed.reject(failure);
    await vi.advanceTimersByTimeAsync(0);
    expectHighlights('initial');
    expect(console.warn).toHaveBeenLastCalledWith(expect.any(String), failure);

    readAnnotations.mockResolvedValueOnce(annotations(path, 'recovered'));
    await rerender();
    expectHighlights('recovered');
  });
});
