import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { copyToClipboard } from '../../src/lib/export/clipboard';

describe('copyToClipboard', () => {
  const text = 'GlowNote export';
  const writeText = vi.fn<(text: string) => Promise<void>>();
  const execCommand = vi.fn<(command: string) => boolean>();
  const originalExecCommand = Object.getOwnPropertyDescriptor(document, 'execCommand');

  beforeEach(() => {
    writeText.mockReset();
    execCommand.mockReset();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: execCommand,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalExecCommand) {
      Object.defineProperty(document, 'execCommand', originalExecCommand);
    } else {
      Reflect.deleteProperty(document, 'execCommand');
    }
    document.body.replaceChildren();
  });

  it('returns true when the primary clipboard write succeeds', async () => {
    writeText.mockResolvedValueOnce(undefined);

    expect(await copyToClipboard(text)).toBe(true);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(text);
    expect(execCommand).not.toHaveBeenCalled();
  });

  it.each([
    { outcome: 'succeeds', legacyCopy: () => true, expected: true },
    { outcome: 'is refused', legacyCopy: () => false, expected: false },
    {
      outcome: 'throws',
      legacyCopy: () => { throw new Error('Legacy copy unavailable'); },
      expected: false,
    },
  ])('returns $expected and removes the textarea when the fallback $outcome', async ({ legacyCopy, expected }) => {
    writeText.mockRejectedValueOnce(new Error('Clipboard write rejected'));
    let textarea: HTMLTextAreaElement | null = null;
    execCommand.mockImplementationOnce(() => {
      textarea = document.querySelector('textarea');
      return legacyCopy();
    });

    const result = await copyToClipboard(text);

    expect(writeText).toHaveBeenCalledExactlyOnceWith(text);
    expect(execCommand).toHaveBeenCalledExactlyOnceWith('copy');
    expect(textarea).toHaveProperty('value', text);
    expect(textarea).toHaveProperty('isConnected', false);
    expect(result).toBe(expected);
  });
});
