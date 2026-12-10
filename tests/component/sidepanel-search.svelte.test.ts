import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { expect, it, vi } from 'vitest';
import App from '../../src/entrypoints/sidepanel/App.svelte';
import { saveAnnotation } from '../../src/lib/storage/db';
import type { Annotation } from '../../src/lib/types';

const pageUrl = 'https://example.com/page';

function makeAnnotation(id: string, selectedText: string): Annotation {
  return {
    id,
    pageUrl,
    pageTitle: 'Test Page',
    selectedText,
    note: null,
    colorId: 'yellow',
    selectors: {
      quote: { type: 'TextQuoteSelector', exact: selectedText, prefix: '', suffix: '' },
      position: { type: 'TextPositionSelector', start: 0, end: selectedText.length },
    },
    createdAt: 0,
    updatedAt: 0,
  };
}

it('finds a decomposed highlight from a composed query in the side panel', async () => {
  const selectedText = 'A cafe\u0301 table';
  await saveAnnotation(makeAnnotation('match', selectedText));
  await saveAnnotation(makeAnnotation('other', 'A cafe table'));

  const queryTabs = vi.spyOn(chrome.tabs, 'query').mockResolvedValue([{ url: pageUrl } as chrome.tabs.Tab]);
  try {
    render(App);
    await screen.findByText('2 highlights');
    await fireEvent.input(screen.getByRole('textbox'), { target: { value: 'CAFÉ' } });

    await waitFor(() => {
      expect(screen.getByText('1 highlight')).toBeTruthy();
      expect(screen.getByRole('button', { name: `"${selectedText}"` })).toBeTruthy();
    });
  } finally {
    queryTabs.mockRestore();
  }
});
