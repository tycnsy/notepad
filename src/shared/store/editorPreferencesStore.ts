import { create } from "zustand";
import {
  DEFAULT_EDITOR_PREFERENCES,
  type EditorPreferences,
} from "../types";

const STORAGE_KEY = "editor-preferences";

type EditorPreferencesState = {
  preferences: EditorPreferences;
  updateFontFamily: (fontFamily: string) => void;
  updateFontSize: (fontSize: number) => void;
  updateLineHeight: (lineHeight: number) => void;
  updateParagraphSpacing: (paragraphSpacing: number) => void;
  updatePaddingHorizontal: (paddingHorizontal: number) => void;
  updatePaddingVertical: (paddingVertical: number) => void;
  resetToDefaults: () => void;
};

function loadPreferences(): EditorPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_EDITOR_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<EditorPreferences>;
    return {
      fontFamily:
        typeof parsed.fontFamily === "string"
          ? parsed.fontFamily
          : DEFAULT_EDITOR_PREFERENCES.fontFamily,
      fontSize:
        typeof parsed.fontSize === "number"
          ? parsed.fontSize
          : DEFAULT_EDITOR_PREFERENCES.fontSize,
      lineHeight:
        typeof parsed.lineHeight === "number"
          ? parsed.lineHeight
          : DEFAULT_EDITOR_PREFERENCES.lineHeight,
      paragraphSpacing:
        typeof parsed.paragraphSpacing === "number"
          ? parsed.paragraphSpacing
          : DEFAULT_EDITOR_PREFERENCES.paragraphSpacing,
      paddingHorizontal:
        typeof parsed.paddingHorizontal === "number"
          ? parsed.paddingHorizontal
          : DEFAULT_EDITOR_PREFERENCES.paddingHorizontal,
      paddingVertical:
        typeof parsed.paddingVertical === "number"
          ? parsed.paddingVertical
          : DEFAULT_EDITOR_PREFERENCES.paddingVertical,
    };
  } catch {
    return DEFAULT_EDITOR_PREFERENCES;
  }
}

function persistPreferences(preferences: EditorPreferences): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function updatePreference<K extends keyof EditorPreferences>(
  key: K,
  value: EditorPreferences[K],
): void {
  const current = useEditorPreferencesStore.getState().preferences;
  const next = { ...current, [key]: value };
  useEditorPreferencesStore.setState({ preferences: next });
  persistPreferences(next);
}

export const useEditorPreferencesStore = create<EditorPreferencesState>(() => ({
  preferences: loadPreferences(),

  updateFontFamily: (fontFamily) => {
    updatePreference("fontFamily", fontFamily);
  },

  updateFontSize: (fontSize) => {
    updatePreference("fontSize", clamp(Math.round(fontSize), 10, 48));
  },

  updateLineHeight: (lineHeight) => {
    updatePreference("lineHeight", clamp(Math.round(lineHeight * 10) / 10, 1, 3));
  },

  updateParagraphSpacing: (paragraphSpacing) => {
    updatePreference("paragraphSpacing", clamp(Math.round(paragraphSpacing), 0, 120));
  },

  updatePaddingHorizontal: (paddingHorizontal) => {
    updatePreference("paddingHorizontal", clamp(Math.round(paddingHorizontal), 0, 120));
  },

  updatePaddingVertical: (paddingVertical) => {
    updatePreference("paddingVertical", clamp(Math.round(paddingVertical), 0, 120));
  },

  resetToDefaults: () => {
    useEditorPreferencesStore.setState({ preferences: DEFAULT_EDITOR_PREFERENCES });
    persistPreferences(DEFAULT_EDITOR_PREFERENCES);
  },
}));

export function getEffectiveEditorPreferences(
  preferences?: EditorPreferences | null,
): EditorPreferences {
  return preferences ?? DEFAULT_EDITOR_PREFERENCES;
}
