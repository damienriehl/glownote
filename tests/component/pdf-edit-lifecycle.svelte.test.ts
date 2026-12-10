import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import PdfViewer from '../../src/pdf/PdfViewer.svelte';
import {
  addHighlight,
  clearAllHighlights,
  initHighlightRegistry,
} from '../../src/lib/highlight/css-highlight';
import { makeRect } from './helpers';

const highlighter = vi.hoisted(() => ({
  reanchor: vi.fn(async () => 0),
  highlightSelection: vi.fn(async () => null),
  resizeHighlight: vi.fn(async (_id: string, _range: Range, _color: string) => {}),
  removeHighlightById: vi.fn(async (_id: string) => {}),
}));

vi.mock('../../src/pdf/pdf-annotator', async () => {
  const { findContainingHighlights } = await import('../../src/lib/highlight/css-highlight');
  return {
    initPdfHighlighting: () => ({ ...highlighter, findContaining: findContainingHighlights }),
  };
});

vi.mock('../../src/lib/storage/db', () => ({
  getAnnotationsForPage: async () => [],
}));

// Chrome is stubbed by tests/setup.ts. The real renderer uses this single PDF.js page.
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({
    promise: Promise.resolve({
      numPages: 1,
      getPage: async () => ({
        getViewport: () => ({ width: 600, height: 800, transform: [] }),
        render: () => ({ promise: Promise.resolve() }),
        getTextContent: async () => ({
          items: [{ str: 'first second.', transform: [12, 0, 0, 12, 100, 200] }],
        }),
      }),
    }),
  }),
  Util: { transform: (_viewport: number[], item: number[]) => item },
}));

describe('PDF edit lifecycle', () => {
  const originalUrl = window.location.href;
  const geometry = vi.fn(() => [makeRect()]);
  const caretAtPoint = vi.fn<() => Range | null>();
  const listeners: Parameters<typeof document.addEventListener>[] = [];
  let viewer: ReturnType<typeof render>;
  let page: HTMLElement;
  let text: Text;

  function makeRange(start: number, end: number) {
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, end);
    return range;
  }

  function openEdit(offset: number) {
    window.getSelection()!.addRange(makeRange(offset, offset + 1));
    page.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true }));
    return screen.getByRole('button', { name: 'Cancel' });
  }

  function outsideClickRegistrations() {
    return listeners.filter(([type]) => type === 'click');
  }

  function startDrag() {
    const handle = page.querySelectorAll<HTMLElement>('div[style*="col-resize"]')[1];
    handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    return handle;
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    caretAtPoint.mockReturnValue(null);
    history.replaceState(null, '', '?url=https%3A%2F%2Fexample.com%2Ftest.pdf');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    Object.defineProperty(Range.prototype, 'getClientRects', { configurable: true, value: geometry });
    Object.defineProperty(document, 'caretRangeFromPoint', { configurable: true, value: caretAtPoint });

    viewer = render(PdfViewer);
    await vi.advanceTimersByTimeAsync(0);
    text = screen.getByText('first second.').firstChild as Text;
    page = text.parentElement!.closest<HTMLElement>('.glownote-pdf-page')!;
    initHighlightRegistry();
    addHighlight('first', makeRange(0, 5), 'yellow');
    addHighlight('second', makeRange(6, 12), 'yellow');

    const addListener = document.addEventListener.bind(document);
    vi.spyOn(document, 'addEventListener').mockImplementation((...args) => {
      if (args[2] === true) listeners.push(args);
      addListener(...args);
    });
  });

  afterEach(() => {
    cleanup();
    // Remove any leaked handlers even when a regression assertion fails.
    for (const [type, handler, capture] of listeners) {
      document.removeEventListener(type, handler, capture);
    }
    listeners.length = 0;
    clearAllHighlights();
    window.getSelection()!.removeAllRanges();
    history.replaceState(null, '', originalUrl);
    Reflect.deleteProperty(Range.prototype, 'getClientRects');
    Reflect.deleteProperty(document, 'caretRangeFromPoint');
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('does not attach an outside-click listener after quick cancel', async () => {
    const cancel = openEdit(0);
    const handle = page.querySelector<HTMLElement>('div[style*="col-resize"]')!;

    cancel.click();
    await vi.advanceTimersByTimeAsync(0);

    expect(cancel.isConnected).toBe(false);
    expect(handle.isConnected).toBe(false);
    expect(outsideClickRegistrations()).toHaveLength(0);
    const mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    expect(handle.dispatchEvent(mouseDown)).toBe(true);
  });

  it('keeps the second edit open when its toolbar is clicked after a quick replacement', async () => {
    page.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 150, clientY: 210 }));
    const firstCancel = openEdit(0);
    const secondCancel = openEdit(6);
    expect(firstCancel.isConnected).toBe(false);

    await vi.advanceTimersByTimeAsync(20);
    secondCancel.parentElement!.click();

    expect(secondCancel.isConnected).toBe(true);
    expect(outsideClickRegistrations()).toHaveLength(1);
  });

  it('removes controls and drag listeners when unmounted during a drag', async () => {
    openEdit(0);
    const handle = startDrag();
    expect(handle.style.pointerEvents).toBe('none');

    viewer.unmount();
    await vi.advanceTimersByTimeAsync(0);

    expect(document.dispatchEvent(new MouseEvent('mousemove', { cancelable: true }))).toBe(true);
    expect(document.dispatchEvent(new MouseEvent('mouseup', { cancelable: true }))).toBe(true);
    expect(caretAtPoint).not.toHaveBeenCalled();
    expect(highlighter.resizeHighlight).not.toHaveBeenCalled();
    expect(handle.parentElement).toBeNull();
    expect(page.querySelector('button')).toBeNull();
    expect(outsideClickRegistrations()).toHaveLength(0);
  });

  it('saves a completed drag and dismisses the edit on an outside click', async () => {
    const cancel = openEdit(0);
    page.click();
    expect(cancel.isConnected).toBe(true);
    await vi.advanceTimersByTimeAsync(0);

    caretAtPoint.mockReturnValue(makeRange(7, 7));
    startDrag();
    page.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, cancelable: true }));
    page.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    cancel.parentElement!.click();
    expect(cancel.isConnected).toBe(true);
    expect(highlighter.resizeHighlight).toHaveBeenCalledTimes(1);
    const [id, range, color] = highlighter.resizeHighlight.mock.calls[0];
    expect([id, range.toString(), color]).toEqual(['first', 'first second', 'yellow']);

    page.click();

    expect(cancel.isConnected).toBe(false);
    expect(page.querySelector('div[style*="col-resize"]')).toBeNull();
    const nextCancel = openEdit(6);
    nextCancel.parentElement!.click();
    expect(nextCancel.isConnected).toBe(true);
  });

  it('cancels deferred mouseup work when unmounted', async () => {
    page.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: 150, clientY: 210 }));
    viewer.unmount();
    geometry.mockClear();

    await vi.advanceTimersByTimeAsync(20);

    expect(geometry).not.toHaveBeenCalled();
    expect(page.querySelector('button')).toBeNull();
    expect(outsideClickRegistrations()).toHaveLength(0);
  });

  it('keeps a newer edit open when an earlier deletion completes', async () => {
    let finishDeletion!: () => void;
    highlighter.removeHighlightById.mockReturnValueOnce(new Promise<void>((resolve) => {
      finishDeletion = resolve;
    }));
    openEdit(0);
    screen.getByRole('button', { name: 'Delete' }).click();
    expect(highlighter.removeHighlightById).toHaveBeenCalledWith('first');
    const secondCancel = openEdit(6);

    finishDeletion();
    await vi.advanceTimersByTimeAsync(0);

    expect(secondCancel.isConnected).toBe(true);
  });
});
