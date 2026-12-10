import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSettings, onSettingsChange, saveSettings } from '../../src/lib/storage/settings';
import type { GlowNoteSettings } from '../../src/lib/types';

const SETTINGS_KEY = 'glownote_settings';
const defaults: GlowNoteSettings = {
  noteMode: 'popover',
  autoSync: false,
  activeColorId: 'yellow',
  categoryLabels: {
    yellow: 'Highlight',
    pink: 'Important',
    blue: 'Definition',
    green: 'Agree',
    orange: 'Question',
    purple: 'Disagree',
  },
};

const custom: GlowNoteSettings = {
  noteMode: 'sidepanel',
  autoSync: true,
  activeColorId: 'green',
  categoryLabels: {
    yellow: 'Key point',
    pink: 'Follow up',
    blue: 'Vocabulary',
    green: 'Confirm',
    orange: 'Research',
    purple: 'Review',
  },
};

const settingsCases = [
  { name: 'empty settings', stored: {}, expected: defaults },
  { name: 'complete custom settings', stored: custom, expected: custom },
  {
    name: 'legacy partial labels',
    stored: { autoSync: true, categoryLabels: { blue: ' Terms ', orange: 'Ask' } },
    expected: {
      ...defaults,
      autoSync: true,
      categoryLabels: { ...defaults.categoryLabels, blue: ' Terms ', orange: 'Ask' },
    },
  },
  {
    name: 'malformed fields alongside a valid label',
    stored: {
      noteMode: 'inline',
      autoSync: 'true',
      activeColorId: 'red',
      categoryLabels: { yellow: null, pink: 42, green: '', orange: '  ', purple: 'Check', red: 'Extra' },
    },
    expected: { ...defaults, categoryLabels: { ...defaults.categoryLabels, purple: 'Check' } },
  },
  { name: 'null settings', stored: null, expected: defaults },
  { name: 'string settings', stored: 'settings', expected: defaults },
  { name: 'array settings', stored: [custom], expected: defaults },
  { name: 'null label map', stored: { categoryLabels: null }, expected: defaults },
  { name: 'string label map', stored: { categoryLabels: 'labels' }, expected: defaults },
  { name: 'array label map', stored: { categoryLabels: ['labels'] }, expected: defaults },
];

const readStorage = vi.mocked(chrome.storage.sync.get);
const writeStorage = vi.mocked(chrome.storage.sync.set);
const addListener = vi.mocked(chrome.storage.sync.onChanged.addListener);

function emitChange(changes: Record<string, chrome.storage.StorageChange>): void {
  for (const [listener] of addListener.mock.calls) {
    listener(changes);
  }
}

beforeEach(() => {
  readStorage.mockClear().mockResolvedValue({});
  writeStorage.mockClear();
  addListener.mockClear();
});

describe('getSettings', () => {
  it('uses defaults when the sync entry is absent', async () => {
    expect(await getSettings()).toEqual(defaults);
    expect(readStorage).toHaveBeenCalledWith(SETTINGS_KEY);
  });

  it.each(settingsCases)('normalizes $name', async ({ stored, expected }) => {
    readStorage.mockResolvedValue({ [SETTINGS_KEY]: stored });
    expect(await getSettings()).toEqual(expected);
  });

  it('gives each reader an independent settings object and label map', async () => {
    const stored = { ...custom, categoryLabels: { ...custom.categoryLabels } };
    readStorage.mockResolvedValue({ [SETTINGS_KEY]: stored });
    const first = await getSettings();
    first.autoSync = false;
    first.categoryLabels.blue = 'Local edit';

    expect(await getSettings()).toEqual(custom);
  });
});

describe('onSettingsChange', () => {
  it.each(settingsCases)('normalizes $name', ({ stored, expected }) => {
    const callback = vi.fn();
    onSettingsChange(callback);
    emitChange({ [SETTINGS_KEY]: { newValue: stored } });
    expect(callback).toHaveBeenCalledExactlyOnceWith(expected);
  });

  it('ignores empty and unrelated change records', () => {
    const callback = vi.fn();
    onSettingsChange(callback);
    emitChange({});
    emitChange({ other_key: { oldValue: custom, newValue: defaults } });
    expect(callback).not.toHaveBeenCalled();
  });

  const subscriberCases = [
    { name: 'custom settings', change: { newValue: { ...custom, categoryLabels: { ...custom.categoryLabels } } }, expected: custom },
    { name: 'removal', change: { oldValue: custom }, expected: defaults },
  ];

  it.each(subscriberCases)('gives each subscriber independent settings on $name', ({ change, expected }) => {
    onSettingsChange((settings) => {
      settings.activeColorId = 'orange';
      settings.categoryLabels.blue = 'Local edit';
    });
    const second = vi.fn();
    onSettingsChange(second);

    emitChange({ [SETTINGS_KEY]: change });

    expect(second).toHaveBeenCalledExactlyOnceWith(expected);
  });
});

it('saves settings under the existing sync key', async () => {
  await saveSettings(custom);
  expect(writeStorage).toHaveBeenCalledExactlyOnceWith({ [SETTINGS_KEY]: custom });
});
