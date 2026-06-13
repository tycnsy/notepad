import { create } from "zustand";
import { readScriptFile, writeScriptFile } from "../lib/vault";

type ScriptState = {
  content: string;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  loadScript: (filename: string) => Promise<void>;
  setContent: (content: string) => void;
  saveScript: (filename: string, content: string) => Promise<void>;
};

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return fallback;
}

export const useScriptStore = create<ScriptState>((set) => ({
  content: "",
  isLoading: false,
  isSaving: false,
  error: null,

  loadScript: async (filename) => {
    set({ isLoading: true, error: null });
    try {
      const content = await readScriptFile(filename);
      set({ content, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: toErrorMessage(error, "Unable to load script"),
      });
    }
  },

  setContent: (content) => set({ content }),

  saveScript: async (filename, content) => {
    set({ isSaving: true, error: null });
    try {
      await writeScriptFile(filename, content);
      set({ isSaving: false });
    } catch (error) {
      set({
        isSaving: false,
        error: toErrorMessage(error, "Unable to save script"),
      });
    }
  },
}));
