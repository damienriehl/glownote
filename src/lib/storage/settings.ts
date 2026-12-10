import type { GlowNoteSettings } from '../types';
import { COLOR_IDS, DEFAULT_CATEGORIES, type ColorId } from '../colors';

const SETTINGS_KEY = 'glownote_settings';

function defaultSettings(): GlowNoteSettings {
  const labels = {} as Record<ColorId, string>;
  for (const id of COLOR_IDS) {
    labels[id] = DEFAULT_CATEGORIES[id].label;
  }
  return {
    noteMode: 'popover',
    autoSync: false,
    activeColorId: 'yellow',
    categoryLabels: labels,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeSettings(stored: unknown): GlowNoteSettings {
  const settings = defaultSettings();
  if (!isRecord(stored)) return settings;

  const { noteMode, autoSync, activeColorId, categoryLabels } = stored;
  if (noteMode === 'popover' || noteMode === 'sidepanel') settings.noteMode = noteMode;
  if (typeof autoSync === 'boolean') settings.autoSync = autoSync;
  settings.activeColorId = COLOR_IDS.find((id) => id === activeColorId) ?? settings.activeColorId;

  if (isRecord(categoryLabels)) {
    for (const id of COLOR_IDS) {
      const label = categoryLabels[id];
      if (typeof label === 'string' && label.trim()) {
        settings.categoryLabels[id] = label;
      }
    }
  }

  return settings;
}

/** Get settings from chrome.storage.sync */
export async function getSettings(): Promise<GlowNoteSettings> {
  const result = await chrome.storage.sync.get(SETTINGS_KEY);
  return normalizeSettings(result[SETTINGS_KEY]);
}

/** Save settings to chrome.storage.sync */
export async function saveSettings(settings: GlowNoteSettings): Promise<void> {
  await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
}

/** Listen for settings changes */
export function onSettingsChange(callback: (settings: GlowNoteSettings) => void): void {
  chrome.storage.sync.onChanged.addListener((changes) => {
    if (Object.hasOwn(changes, SETTINGS_KEY)) {
      callback(normalizeSettings(changes[SETTINGS_KEY].newValue));
    }
  });
}
