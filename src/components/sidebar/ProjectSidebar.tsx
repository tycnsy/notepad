import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NamePromptDialog } from "../common/NamePromptDialog";
import { useProjectsStore } from "../../shared/store/projectsStore";
import type { Folder, Project } from "../../shared/types";

type PromptState =
  | { type: "project"; folderId: number | null }
  | { type: "folder"; parentId: number | null }
  | { type: "rename-folder"; folderId: number; defaultValue: string };

type FolderNode = Folder & { children: FolderNode[] };

type DropTarget =
  | { type: "root" }
  | { type: "folder"; folderId: number }
  | { type: "before"; projectId: number };

const COLLAPSED_FOLDERS_KEY = "sidebar-collapsed-folders";
const DRAG_THRESHOLD_PX = 5;

function buildFolderTree(folders: Folder[]): FolderNode[] {
  const map = new Map<number, FolderNode>();
  const roots: FolderNode[] = [];

  for (const folder of folders) {
    map.set(folder.id, { ...folder, children: [] });
  }

  for (const folder of folders) {
    const node = map.get(folder.id);
    if (!node) continue;
    const parent = folder.parentId === null ? null : map.get(folder.parentId);
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function loadCollapsedFolders(): Set<number> {
  try {
    const raw = localStorage.getItem(COLLAPSED_FOLDERS_KEY);
    if (raw) return new Set(JSON.parse(raw) as number[]);
  } catch {
    // ignore invalid persisted state
  }
  return new Set();
}

function isSameDropTarget(a: DropTarget | null, b: DropTarget): boolean {
  if (!a) return false;
  if (a.type !== b.type) return false;
  if (a.type === "root" && b.type === "root") return true;
  if (a.type === "folder" && b.type === "folder") return a.folderId === b.folderId;
  if (a.type === "before" && b.type === "before") return a.projectId === b.projectId;
  return false;
}

function resolveDropTargetFromPoint(
  x: number,
  y: number,
  draggingProjectId: number | null,
): DropTarget | null {
  const elements = document.elementsFromPoint(x, y);

  for (const element of elements) {
    if (draggingProjectId !== null) {
      const draggingProject = element.closest(
        `[data-drop-before-project="${draggingProjectId}"]`,
      );
      if (draggingProject) continue;
    }

    const projectElement = element.closest("[data-drop-before-project]");
    if (projectElement) {
      const projectId = Number(projectElement.getAttribute("data-drop-before-project"));
      if (Number.isFinite(projectId)) {
        return { type: "before", projectId };
      }
    }

    const folderDropElement = element.closest("[data-folder-drop]");
    if (folderDropElement) {
      const folderId = Number(folderDropElement.getAttribute("data-folder-drop"));
      if (Number.isFinite(folderId)) {
        return { type: "folder", folderId };
      }
    }

    const folderElement = element.closest("[data-folder-id]");
    if (folderElement) {
      const folderId = Number(folderElement.getAttribute("data-folder-id"));
      if (Number.isFinite(folderId)) {
        return { type: "folder", folderId };
      }
    }

    if (element.closest("[data-root-drop]")) {
      return { type: "root" };
    }
  }

  return null;
}

type ProjectSidebarProps = {
  onSelectProject: (projectId: number) => void;
};

export function ProjectSidebar({ onSelectProject }: ProjectSidebarProps) {
  const folders = useProjectsStore((state) => state.folders);
  const projects = useProjectsStore((state) => state.projects);
  const activeProjectId = useProjectsStore((state) => state.activeProjectId);
  const addFolder = useProjectsStore((state) => state.addFolder);
  const renameFolder = useProjectsStore((state) => state.renameFolder);
  const archiveFolder = useProjectsStore((state) => state.archiveFolder);
  const unarchiveFolder = useProjectsStore((state) => state.unarchiveFolder);
  const removeFolder = useProjectsStore((state) => state.removeFolder);
  const addProject = useProjectsStore((state) => state.addProject);
  const unarchiveProject = useProjectsStore((state) => state.unarchiveProject);
  const setActiveProject = useProjectsStore((state) => state.setActiveProject);

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [prompt, setPrompt] = useState<PromptState | null>(null);
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("sidebar-collapsed") === "true",
  );
  const [collapsedFolders, setCollapsedFolders] = useState(loadCollapsedFolders);
  const [draggingProjectId, setDraggingProjectId] = useState<number | null>(null);
  const draggingProjectIdRef = useRef<number | null>(null);
  const dropTargetRef = useRef<DropTarget | null>(null);
  const justDraggedRef = useRef(false);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  const setDropTargetState = (target: DropTarget | null) => {
    dropTargetRef.current = target;
    setDropTarget(target);
  };
  const [folderMenu, setFolderMenu] = useState<{
    folderId: number;
    folderName: string;
    x: number;
    y: number;
  } | null>(null);
  const folderMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem("sidebar-collapsed", String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    localStorage.setItem(
      COLLAPSED_FOLDERS_KEY,
      JSON.stringify([...collapsedFolders]),
    );
  }, [collapsedFolders]);

  useEffect(() => {
    if (!folderMenu) return;
    const closeMenu = (event: MouseEvent) => {
      if (folderMenuRef.current?.contains(event.target as Node)) return;
      setFolderMenu(null);
    };
    const frame = window.requestAnimationFrame(() => {
      window.addEventListener("click", closeMenu);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("click", closeMenu);
    };
  }, [folderMenu]);

  const activeFolders = useMemo(() => folders.filter((folder) => !folder.archived), [folders]);
  const archivedFolders = useMemo(() => folders.filter((folder) => folder.archived), [folders]);
  const folderTree = useMemo(() => buildFolderTree(activeFolders), [activeFolders]);
  const archivedFolderTree = useMemo(
    () => buildFolderTree(archivedFolders),
    [archivedFolders],
  );
  const activeProjects = projects.filter((project) => !project.archived);
  const archivedProjects = projects.filter((project) => project.archived);
  const looseArchivedProjects = useMemo(
    () =>
      archivedProjects.filter((project) => {
        if (project.folderId === null) return true;
        const folder = folders.find((entry) => entry.id === project.folderId);
        return !folder?.archived;
      }),
    [archivedProjects, folders],
  );

  const archivedProjectsInFolder = (folderId: number) =>
    archivedProjects
      .filter((project) => project.folderId === folderId)
      .sort((a, b) => a.position - b.position || a.createdAt - b.createdAt);

  const projectsInFolder = (folderId: number | null) =>
    activeProjects
      .filter((project) => project.folderId === folderId)
      .sort((a, b) => a.position - b.position || a.createdAt - b.createdAt);

  const expandFolder = (folderId: number) => {
    setCollapsedFolders((current) => {
      if (!current.has(folderId)) return current;
      const next = new Set(current);
      next.delete(folderId);
      return next;
    });
  };

  const toggleFolder = (folderId: number) => {
    setCollapsedFolders((current) => {
      const next = new Set(current);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  const endDrag = () => {
    draggingProjectIdRef.current = null;
    dropTargetRef.current = null;
    setDraggingProjectId(null);
    setDropTarget(null);
    document.body.classList.remove("sidebar-dragging");
    window.getSelection()?.removeAllRanges();
  };

  const applyDrop = (projectId: number, target: DropTarget) => {
    const { moveProjectToFolder: moveProject, projects: storeProjects } =
      useProjectsStore.getState();
    const active = storeProjects.filter((project) => !project.archived);

    if (target.type === "root") {
      void moveProject(projectId, null);
      return;
    }

    if (target.type === "folder") {
      void moveProject(projectId, target.folderId);
      expandFolder(target.folderId);
      return;
    }

    const targetProject = active.find((project) => project.id === target.projectId);
    if (!targetProject || targetProject.id === projectId) return;

    void moveProject(projectId, targetProject.folderId, targetProject.id);
    if (targetProject.folderId !== null) {
      expandFolder(targetProject.folderId);
    }
  };

  const handlePromptConfirm = async (name: string) => {
    if (!prompt) return;
    const current = prompt;
    setPrompt(null);

    if (current.type === "project") {
      const id = await addProject(name, current.folderId);
      onSelectProject(id);
    } else if (current.type === "folder") {
      await addFolder(name, current.parentId);
    } else if (current.type === "rename-folder") {
      await renameFolder(current.folderId, name);
    }
  };

  const handleProjectPointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
    project: Project,
  ) => {
    if (event.button !== 0) return;

    event.preventDefault();

    const pointerId = event.pointerId;
    const pointerTarget = event.currentTarget;
    const startX = event.clientX;
    const startY = event.clientY;
    let isDragging = false;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;

      if (!isDragging) {
        const dx = Math.abs(moveEvent.clientX - startX);
        const dy = Math.abs(moveEvent.clientY - startY);
        if (dx < DRAG_THRESHOLD_PX && dy < DRAG_THRESHOLD_PX) return;

        isDragging = true;
        justDraggedRef.current = false;
        draggingProjectIdRef.current = project.id;
        setDraggingProjectId(project.id);
        document.body.classList.add("sidebar-dragging");
        window.getSelection()?.removeAllRanges();
        pointerTarget.setPointerCapture(pointerId);
      }

      moveEvent.preventDefault();

      const target = resolveDropTargetFromPoint(
        moveEvent.clientX,
        moveEvent.clientY,
        project.id,
      );
      setDropTargetState(target);
    };

    const finishDrag = (endEvent: PointerEvent) => {
      if (endEvent.pointerId !== pointerId) return;

      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", finishDrag);
      document.removeEventListener("pointercancel", finishDrag);

      if (pointerTarget.hasPointerCapture(pointerId)) {
        pointerTarget.releasePointerCapture(pointerId);
      }

      if (!isDragging) return;

      endEvent.preventDefault();
      justDraggedRef.current = true;

      const target = dropTargetRef.current;
      if (target) {
        applyDrop(project.id, target);
      }

      endDrag();

      window.setTimeout(() => {
        justDraggedRef.current = false;
      }, 0);
    };

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", finishDrag);
    document.addEventListener("pointercancel", finishDrag);
  };

  const renderProject = (project: Project) => (
    <div
      key={project.id}
      data-drop-before-project={project.id}
      className={`project-item ${activeProjectId === project.id ? "active" : ""} ${
        draggingProjectId === project.id ? "dragging" : ""
      } ${isSameDropTarget(dropTarget, { type: "before", projectId: project.id }) ? "drop-before" : ""}`}
      onPointerDown={(event) => handleProjectPointerDown(event, project)}
    >
      <span
        className="project-select"
        role="button"
        tabIndex={0}
        onClick={() => {
          if (justDraggedRef.current) return;
          void setActiveProject(project.id);
          onSelectProject(project.id);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            void setActiveProject(project.id);
            onSelectProject(project.id);
          }
        }}
      >
        {project.name}
      </span>
    </div>
  );

  const renderArchivedFolder = (node: FolderNode, depth = 0) => {
    const folderProjects = archivedProjectsInFolder(node.id);

    return (
      <div key={node.id} className="archive-folder" style={{ paddingLeft: depth * 12 }}>
        <div className="archive-folder-header">
          <span className="archive-folder-name">{node.name}</span>
          <button type="button" onClick={() => void unarchiveFolder(node.id)}>
            Restore
          </button>
        </div>
        {folderProjects.length > 0 && (
          <div className="archive-folder-projects">
            {folderProjects.map((project) => (
              <div key={project.id} className="archive-item archive-item-nested">
                <span>{project.name}</span>
                <button type="button" onClick={() => void unarchiveProject(project.id)}>
                  Restore
                </button>
              </div>
            ))}
          </div>
        )}
        {node.children.map((child) => renderArchivedFolder(child, depth + 1))}
      </div>
    );
  };

  const renderFolder = (node: FolderNode, depth = 0) => {
    const isExpanded = !collapsedFolders.has(node.id);
    const folderProjects = projectsInFolder(node.id);
    const isDropTarget = isSameDropTarget(dropTarget, { type: "folder", folderId: node.id });

    return (
      <div
        key={node.id}
        data-folder-id={node.id}
        className={`folder-group ${isDropTarget ? "drop-target" : ""}`}
        style={{ paddingLeft: depth * 12 }}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setFolderMenu({
            folderId: node.id,
            folderName: node.name,
            x: event.clientX,
            y: event.clientY,
          });
        }}
      >
        <div
          data-folder-drop={node.id}
          className={`folder-toggle ${isDropTarget ? "drop-target" : ""}`}
        >
          <button
            type="button"
            className="folder-chevron"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
            onClick={() => toggleFolder(node.id)}
          >
            {isExpanded ? "▾" : "▸"}
          </button>
          <span className="folder-name">{node.name}</span>
          <span className="folder-count">{folderProjects.length}</span>
        </div>
        {isExpanded && (
          <div className="folder-contents">
            {folderProjects.map(renderProject)}
            {node.children.map((child) => renderFolder(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className={`project-sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="sidebar-header">
        <div className="sidebar-header-row">
          {!collapsed && <h1>Projects</h1>}
          <button
            type="button"
            className="sidebar-toggle"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((open) => !open)}
          >
            {collapsed ? "›" : "‹"}
          </button>
        </div>
        {!collapsed && (
          <div className="sidebar-header-actions">
            <button type="button" onClick={() => setPrompt({ type: "project", folderId: null })}>
              + Project
            </button>
            <button type="button" onClick={() => setPrompt({ type: "folder", parentId: null })}>
              + Folder
            </button>
          </div>
        )}
      </div>

      {!collapsed && (
        <>
          <div className="sidebar-content">
            <div
              data-root-drop="true"
              className={`root-drop-zone ${isSameDropTarget(dropTarget, { type: "root" }) ? "drop-target" : ""}`}
            >
              {projectsInFolder(null).length === 0 && draggingProjectId !== null && (
                <p className="drop-hint muted">Drop here to remove from folder</p>
              )}
              {projectsInFolder(null).map(renderProject)}
            </div>
            {folderTree.map((folder) => renderFolder(folder))}
          </div>

          <div className="sidebar-footer">
            <button type="button" onClick={() => setArchiveOpen((open) => !open)}>
              Archive ({archivedFolderTree.length + looseArchivedProjects.length})
            </button>
            {archiveOpen && (
              <div className="archive-list">
                {archivedProjects.length === 0 && archivedFolders.length === 0 ? (
                  <p className="muted">Nothing archived</p>
                ) : (
                  <>
                    {archivedFolderTree.map((folder) => renderArchivedFolder(folder))}
                    {looseArchivedProjects.map((project) => (
                      <div key={project.id} className="archive-item">
                        <span>{project.name}</span>
                        <button type="button" onClick={() => void unarchiveProject(project.id)}>
                          Restore
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {folderMenu &&
        createPortal(
          <div
            ref={folderMenuRef}
            className="folder-context-menu"
            style={{ top: folderMenu.y, left: folderMenu.x }}
            onClick={(event) => event.stopPropagation()}
            onContextMenu={(event) => event.preventDefault()}
          >
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setPrompt({
                  type: "rename-folder",
                  folderId: folderMenu.folderId,
                  defaultValue: folderMenu.folderName,
                });
                setFolderMenu(null);
              }}
            >
              Rename
            </button>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                void archiveFolder(folderMenu.folderId);
                setFolderMenu(null);
              }}
            >
              Archive
            </button>
            <button
              type="button"
              className="danger"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                void removeFolder(folderMenu.folderId);
                setFolderMenu(null);
              }}
            >
              Delete
            </button>
          </div>,
          document.body,
        )}

      {prompt?.type === "project" && (
        <NamePromptDialog
          title="New project"
          label="Project name"
          confirmLabel="Create"
          onConfirm={(name) => void handlePromptConfirm(name)}
          onCancel={() => setPrompt(null)}
        />
      )}
      {prompt?.type === "folder" && (
        <NamePromptDialog
          title="New folder"
          label="Folder name"
          confirmLabel="Create"
          onConfirm={(name) => void handlePromptConfirm(name)}
          onCancel={() => setPrompt(null)}
        />
      )}
      {prompt?.type === "rename-folder" && (
        <NamePromptDialog
          title="Rename folder"
          label="Folder name"
          defaultValue={prompt.defaultValue}
          confirmLabel="Save"
          onConfirm={(name) => void handlePromptConfirm(name)}
          onCancel={() => setPrompt(null)}
        />
      )}
    </aside>
  );
}
