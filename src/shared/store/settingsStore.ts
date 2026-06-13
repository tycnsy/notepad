import { create } from "zustand";
import { getProjectSettings, saveProjectSettings } from "../lib/db";
import { DEFAULT_GROUP_SIZE, DEFAULT_MIN_WORDS_PER_BULLET, type ProjectSettings } from "../types";

type SettingsState = {
  settings: ProjectSettings | null;
  isLoading: boolean;
  error: string | null;
  loadSettings: (projectId: number) => Promise<void>;
  updateMinWordsPerBullet: (value: number) => Promise<void>;
  updateGroupSize: (value: number) => Promise<void>;
};

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return fallback;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  isLoading: false,
  error: null,

  loadSettings: async (projectId) => {
    set({ isLoading: true, error: null });
    try {
      const settings = await getProjectSettings(projectId);
      set({ settings, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: toErrorMessage(error, "Unable to load settings"),
      });
    }
  },

  updateMinWordsPerBullet: async (value) => {
    const current = get().settings;
    if (!current) return;
    const next = { ...current, minWordsPerBullet: Math.max(1, value) };
    set({ settings: next, error: null });
    try {
      await saveProjectSettings(next);
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to save settings") });
    }
  },

  updateGroupSize: async (value) => {
    const current = get().settings;
    if (!current) return;
    const next = { ...current, groupSize: Math.max(1, value) };
    set({ settings: next, error: null });
    try {
      await saveProjectSettings(next);
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to save settings") });
    }
  },
}));

export function getEffectiveSettings(settings: ProjectSettings | null): ProjectSettings {
  return (
    settings ?? {
      projectId: 0,
      minWordsPerBullet: DEFAULT_MIN_WORDS_PER_BULLET,
      groupSize: DEFAULT_GROUP_SIZE,
    }
  );
}
