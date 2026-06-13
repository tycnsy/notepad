import { create } from "zustand";
import {
  createFolder,
  createProject,
  deleteFolder,
  getActiveProjectId,
  getFolders,
  getProjects,
  moveProjectToFolder as moveProjectToFolderDb,
  saveActiveProjectId,
  setFolderArchived,
  updateFolderName,
  updateProject,
} from "../lib/db";
import { createMarkdownFilename, createScriptFile } from "../lib/vault";
import type { Folder, Project } from "../types";

type ProjectsState = {
  folders: Folder[];
  projects: Project[];
  activeProjectId: number | null;
  isLoading: boolean;
  error: string | null;
  loadAll: () => Promise<void>;
  addFolder: (name: string, parentId: number | null) => Promise<void>;
  renameFolder: (id: number, name: string) => Promise<void>;
  archiveFolder: (id: number) => Promise<void>;
  unarchiveFolder: (id: number) => Promise<void>;
  removeFolder: (id: number) => Promise<void>;
  addProject: (name: string, folderId: number | null) => Promise<number>;
  renameProject: (id: number, name: string) => Promise<void>;
  archiveProject: (id: number) => Promise<void>;
  unarchiveProject: (id: number) => Promise<void>;
  moveProjectToFolder: (
    projectId: number,
    folderId: number | null,
    beforeProjectId?: number | null,
  ) => Promise<void>;
  setActiveProject: (id: number | null) => Promise<void>;
};

function toErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return fallback;
}

export const useProjectsStore = create<ProjectsState>((set, get) => ({
  folders: [],
  projects: [],
  activeProjectId: null,
  isLoading: false,
  error: null,

  loadAll: async () => {
    set({ isLoading: true, error: null });
    try {
      const [folders, projects, activeProjectId] = await Promise.all([
        getFolders(),
        getProjects(),
        getActiveProjectId(),
      ]);

      let resolvedActiveId = activeProjectId;
      if (resolvedActiveId !== null && !projects.some((p) => p.id === resolvedActiveId)) {
        resolvedActiveId = projects.find((p) => !p.archived)?.id ?? null;
        await saveActiveProjectId(resolvedActiveId);
      }
      if (resolvedActiveId === null) {
        resolvedActiveId = projects.find((p) => !p.archived)?.id ?? null;
        if (resolvedActiveId !== null) {
          await saveActiveProjectId(resolvedActiveId);
        }
      }

      set({
        folders,
        projects,
        activeProjectId: resolvedActiveId,
        isLoading: false,
      });
    } catch (error) {
      set({
        isLoading: false,
        error: toErrorMessage(error, "Unable to load projects"),
      });
    }
  },

  addFolder: async (name, parentId) => {
    set({ error: null });
    try {
      await createFolder(name, parentId);
      const folders = await getFolders();
      set({ folders });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to create folder") });
    }
  },

  renameFolder: async (id, name) => {
    set({ error: null });
    try {
      await updateFolderName(id, name);
      const folders = await getFolders();
      set({ folders });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to rename folder") });
    }
  },

  archiveFolder: async (id) => {
    set({ error: null });
    try {
      const folders = get().folders;
      const folderIds = new Set<number>();
      const collectIds = (folderId: number) => {
        folderIds.add(folderId);
        for (const folder of folders) {
          if (folder.parentId === folderId) collectIds(folder.id);
        }
      };
      collectIds(id);

      const activeProjectId = get().activeProjectId;
      const activeWasArchived =
        activeProjectId !== null &&
        get().projects.some(
          (project) =>
            project.id === activeProjectId &&
            project.folderId !== null &&
            folderIds.has(project.folderId),
        );

      await setFolderArchived(id, true);
      const [nextFolders, projects] = await Promise.all([getFolders(), getProjects()]);

      let nextActiveId = activeProjectId;
      if (activeWasArchived) {
        nextActiveId = projects.find((project) => !project.archived)?.id ?? null;
        await saveActiveProjectId(nextActiveId);
      }

      set({ folders: nextFolders, projects, activeProjectId: nextActiveId });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to archive folder") });
    }
  },

  unarchiveFolder: async (id) => {
    set({ error: null });
    try {
      await setFolderArchived(id, false);
      const [folders, projects] = await Promise.all([getFolders(), getProjects()]);
      set({ folders, projects });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to restore folder") });
    }
  },

  removeFolder: async (id) => {
    set({ error: null });
    try {
      await deleteFolder(id);
      const [folders, projects] = await Promise.all([getFolders(), getProjects()]);
      set({ folders, projects });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to delete folder") });
    }
  },

  addProject: async (name, folderId) => {
    set({ error: null });
    try {
      const filename = createMarkdownFilename();
      await createScriptFile(filename);
      const id = await createProject(name, folderId, filename);
      const projects = await getProjects();
      await saveActiveProjectId(id);
      set({ projects, activeProjectId: id });
      return id;
    } catch (error) {
      const message = toErrorMessage(error, "Unable to create project");
      set({ error: message });
      throw new Error(message);
    }
  },

  renameProject: async (id, name) => {
    set({ error: null });
    try {
      const project = get().projects.find((p) => p.id === id);
      if (!project) return;
      const trimmed = name.trim();
      if (!trimmed || trimmed === project.name) return;
      await updateProject({ ...project, name: trimmed });
      const projects = await getProjects();
      set({ projects });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to rename project") });
    }
  },

  archiveProject: async (id) => {
    set({ error: null });
    try {
      const project = get().projects.find((p) => p.id === id);
      if (!project) return;
      await updateProject({ ...project, archived: true });
      const projects = await getProjects();
      let activeProjectId = get().activeProjectId;
      if (activeProjectId === id) {
        activeProjectId = projects.find((p) => !p.archived)?.id ?? null;
        await saveActiveProjectId(activeProjectId);
      }
      set({ projects, activeProjectId });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to archive project") });
    }
  },

  unarchiveProject: async (id) => {
    set({ error: null });
    try {
      const project = get().projects.find((p) => p.id === id);
      if (!project) return;
      await updateProject({ ...project, archived: false });
      const projects = await getProjects();
      set({ projects });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to unarchive project") });
    }
  },

  moveProjectToFolder: async (projectId, folderId, beforeProjectId = null) => {
    set({ error: null });
    try {
      const project = get().projects.find((p) => p.id === projectId);
      if (!project) return;
      await moveProjectToFolderDb(projectId, folderId, beforeProjectId);
      const projects = await getProjects();
      set({ projects });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to move project") });
    }
  },

  setActiveProject: async (id) => {
    if (get().activeProjectId === id) return;
    try {
      await saveActiveProjectId(id);
      set({ activeProjectId: id });
    } catch (error) {
      set({ error: toErrorMessage(error, "Unable to set active project") });
    }
  },
}));
