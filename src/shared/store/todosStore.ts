import { create } from "zustand";
import { getBulletTodos, setBulletTodo, setBulletTodosDone } from "../lib/db";
import type { BulletTodo } from "../types";

type TodosState = {
  todos: BulletTodo[];
  isLoading: boolean;
  error: string | null;
  loadTodos: (projectId: number) => Promise<void>;
  toggleTodo: (
    projectId: number,
    bulletIndex: number,
    bulletHash: string,
    done: boolean,
  ) => Promise<void>;
  markGroupDone: (
    projectId: number,
    bulletIndexes: number[],
    bulletHashes: Map<number, string>,
  ) => Promise<void>;
};

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return fallback;
}

export const useTodosStore = create<TodosState>((set) => ({
  todos: [],
  isLoading: false,
  error: null,

  loadTodos: async (projectId) => {
    set({ isLoading: true, error: null });
    try {
      const todos = await getBulletTodos(projectId);
      set({ todos, isLoading: false });
    } catch (error) {
      set({
        isLoading: false,
        error: toErrorMessage(error, "Unable to load todos"),
      });
    }
  },

  toggleTodo: async (projectId, bulletIndex, bulletHash, done) => {
    set({ error: null });
    try {
      await setBulletTodo(projectId, bulletIndex, bulletHash, done);
      const todos = await getBulletTodos(projectId);
      set({ todos });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to update todo") });
    }
  },

  markGroupDone: async (projectId, bulletIndexes, bulletHashes) => {
    set({ error: null });
    try {
      await setBulletTodosDone(projectId, bulletIndexes, bulletHashes);
      const todos = await getBulletTodos(projectId);
      set({ todos });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to mark group complete") });
    }
  },
}));
