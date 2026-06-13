import { useEffect, useMemo, useState } from "react";
import { EditableProjectName } from "./components/common/EditableProjectName";
import { BulletListView } from "./components/editor/BulletListView";
import { CurrentGroupView } from "./components/editor/CurrentGroupView";
import { GroupedListView } from "./components/editor/GroupedListView";
import { EditorSettingsBar } from "./components/editor/EditorSettingsBar";
import { RawScriptEditor } from "./components/editor/RawScriptEditor";
import { TabBar } from "./components/editor/TabBar";
import { ProjectSidebar } from "./components/sidebar/ProjectSidebar";
import { getEditorContentStyle } from "./shared/lib/editorContentStyle";
import { countWords, formatReadingTime, parseScript } from "./shared/lib/scriptParser";
import { useEditorPreferencesStore } from "./shared/store/editorPreferencesStore";
import { useProjectsStore } from "./shared/store/projectsStore";
import { getEffectiveSettings, useSettingsStore } from "./shared/store/settingsStore";
import { useScriptStore } from "./shared/store/scriptStore";
import { useTodosStore } from "./shared/store/todosStore";
import type { ScriptTab } from "./shared/types";
import "./App.css";

function App() {
  const [activeTab, setActiveTab] = useState<ScriptTab>("raw");
  const [editorSettingsOpen, setEditorSettingsOpen] = useState(false);
  const loadAll = useProjectsStore((state) => state.loadAll);
  const projects = useProjectsStore((state) => state.projects);
  const activeProjectId = useProjectsStore((state) => state.activeProjectId);
  const archiveProject = useProjectsStore((state) => state.archiveProject);
  const renameProject = useProjectsStore((state) => state.renameProject);
  const isLoadingProjects = useProjectsStore((state) => state.isLoading);
  const projectsError = useProjectsStore((state) => state.error);

  const content = useScriptStore((state) => state.content);
  const loadScript = useScriptStore((state) => state.loadScript);
  const scriptError = useScriptStore((state) => state.error);

  const settings = useSettingsStore((state) => state.settings);
  const loadSettings = useSettingsStore((state) => state.loadSettings);
  const settingsError = useSettingsStore((state) => state.error);

  const todos = useTodosStore((state) => state.todos);
  const loadTodos = useTodosStore((state) => state.loadTodos);
  const todosError = useTodosStore((state) => state.error);

  const editorPreferences = useEditorPreferencesStore((state) => state.preferences);

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? null;

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!activeProject) return;
    void Promise.all([
      loadScript(activeProject.markdownFilename),
      loadSettings(activeProject.id),
      loadTodos(activeProject.id),
    ]);
  }, [activeProject, loadScript, loadSettings, loadTodos]);

  const effectiveSettings = getEffectiveSettings(settings);
  const parsed = useMemo(
    () =>
      parseScript(
        content,
        effectiveSettings.minWordsPerBullet,
        effectiveSettings.groupSize,
        todos,
      ),
    [content, effectiveSettings.minWordsPerBullet, effectiveSettings.groupSize, todos],
  );

  const handleSelectProject = (projectId: number) => {
    setActiveTab("raw");
    void loadSettings(projectId);
    void loadTodos(projectId);
    const project = projects.find((item) => item.id === projectId);
    if (project) {
      void loadScript(project.markdownFilename);
    }
  };

  const wordCount = useMemo(() => countWords(content), [content]);
  const readingTime = useMemo(() => formatReadingTime(wordCount), [wordCount]);
  const bulletCount = parsed.bullets.length;

  const error = projectsError ?? scriptError ?? settingsError ?? todosError;

  return (
    <div className="app-shell">
      <ProjectSidebar onSelectProject={handleSelectProject} />
      <main className="main-panel">
        {error && <div className="error-banner">{error}</div>}
        {isLoadingProjects ? (
          <p className="empty-state">Loading projects...</p>
        ) : !activeProject ? (
          <p className="empty-state">Create a project to start scripting.</p>
        ) : (
          <>
            <div className="main-header">
              <div className="main-header-top">
                <EditableProjectName
                  name={activeProject.name}
                  onRename={(name) => void renameProject(activeProject.id, name)}
                />
                <div className="main-header-actions">
                  <div className="header-stats">
                    <span>{readingTime}</span>
                    <span>{wordCount} words</span>
                    <span>{bulletCount} bullets</span>
                  </div>
                  <button
                    type="button"
                    className={`settings-button ${editorSettingsOpen ? "active" : ""}`}
                    onClick={() => setEditorSettingsOpen((open) => !open)}
                  >
                    Settings
                  </button>
                  <button
                    type="button"
                    className="archive-button"
                    onClick={() => void archiveProject(activeProject.id)}
                  >
                    Archive
                  </button>
                </div>
              </div>
              <TabBar
                activeTab={activeTab}
                onChange={setActiveTab}
                currentTabBadgeCount={parsed.fullIncompleteGroupCount}
              />
              {editorSettingsOpen && <EditorSettingsBar />}
            </div>
            <div
              className={`main-content ${activeTab === "raw" ? "main-content--raw" : ""}`}
              style={activeTab === "raw" ? undefined : getEditorContentStyle(editorPreferences)}
            >
              {activeTab === "raw" && (
                <RawScriptEditor filename={activeProject.markdownFilename} />
              )}
              {activeTab === "bullets" && (
                <BulletListView projectId={activeProject.id} bullets={parsed.bullets} />
              )}
              {activeTab === "groups" && (
                <GroupedListView projectId={activeProject.id} groups={parsed.groups} />
              )}
              {activeTab === "current" && (
                <CurrentGroupView projectId={activeProject.id} parsed={parsed} />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
