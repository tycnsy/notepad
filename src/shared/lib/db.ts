import Database from "@tauri-apps/plugin-sql";
import {
  DEFAULT_GROUP_SIZE,
  DEFAULT_MIN_WORDS_PER_BULLET,
  type BulletTodo,
  type Folder,
  type Project,
  type ProjectSettings,
} from "../types";

const DB_URL = "sqlite:scriptnotepad.db";

type FolderRow = {
  id: number;
  name: string;
  parent_id: number | null;
  position: number;
  archived: number;
  created_at: number;
};

type ProjectRow = {
  id: number;
  name: string;
  folder_id: number | null;
  markdown_filename: string;
  archived: number;
  position: number;
  created_at: number;
};

type ProjectSettingsRow = {
  project_id: number;
  min_bullet_chars: number;
  min_words_per_bullet: number | null;
  group_size: number;
};

type BulletTodoRow = {
  id: number;
  project_id: number;
  bullet_index: number;
  bullet_hash: string;
  done: number;
  updated_at: number;
};

let dbPromise: Promise<Database> | null = null;

async function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = Database.load(DB_URL);
  }
  return dbPromise;
}

function mapFolder(row: FolderRow): Folder {
  return {
    id: row.id,
    name: row.name,
    parentId: row.parent_id,
    position: row.position,
    archived: row.archived === 1,
    createdAt: row.created_at,
  };
}

function collectFolderDescendantIds(folderId: number, folders: Folder[]): number[] {
  const ids = [folderId];
  for (const folder of folders) {
    if (folder.parentId === folderId) {
      ids.push(...collectFolderDescendantIds(folder.id, folders));
    }
  }
  return ids;
}

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    folderId: row.folder_id,
    markdownFilename: row.markdown_filename,
    archived: row.archived === 1,
    position: row.position,
    createdAt: row.created_at,
  };
}

function mapSettings(row: ProjectSettingsRow): ProjectSettings {
  const minWordsPerBullet =
    row.min_words_per_bullet ?? Math.max(5, Math.round(row.min_bullet_chars / 5));
  return {
    projectId: row.project_id,
    minWordsPerBullet,
    groupSize: row.group_size,
  };
}

function mapTodo(row: BulletTodoRow): BulletTodo {
  return {
    id: row.id,
    projectId: row.project_id,
    bulletIndex: row.bullet_index,
    bulletHash: row.bullet_hash,
    done: row.done === 1,
    updatedAt: row.updated_at,
  };
}

export async function getFolders(): Promise<Folder[]> {
  const db = await getDb();
  const rows = await db.select<FolderRow[]>(
    "SELECT * FROM folders ORDER BY position ASC, created_at ASC",
  );
  return rows.map(mapFolder);
}

export async function createFolder(name: string, parentId: number | null): Promise<number> {
  const db = await getDb();
  const now = Date.now();
  const positionRows = await db.select<{ max_pos: number | null }[]>(
    parentId === null
      ? "SELECT MAX(position) as max_pos FROM folders WHERE parent_id IS NULL AND archived = 0"
      : "SELECT MAX(position) as max_pos FROM folders WHERE parent_id = ? AND archived = 0",
    parentId === null ? [] : [parentId],
  );
  const position = (positionRows[0]?.max_pos ?? -1) + 1;
  const result = await db.execute(
    "INSERT INTO folders (name, parent_id, position, created_at) VALUES (?, ?, ?, ?)",
    [name, parentId, position, now],
  );
  return result.lastInsertId ?? 0;
}

export async function updateFolderName(id: number, name: string): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE folders SET name = ? WHERE id = ?", [name, id]);
}

export async function deleteFolder(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM folders WHERE id = ?", [id]);
}

export async function setFolderArchived(folderId: number, archived: boolean): Promise<void> {
  const db = await getDb();
  const folders = (await db.select<FolderRow[]>("SELECT * FROM folders")).map(mapFolder);
  const folderIds = collectFolderDescendantIds(folderId, folders);
  const archivedValue = archived ? 1 : 0;

  for (const id of folderIds) {
    await db.execute("UPDATE folders SET archived = ? WHERE id = ?", [archivedValue, id]);
  }

  const projects = (await db.select<ProjectRow[]>("SELECT * FROM projects")).map(mapProject);
  for (const project of projects) {
    if (project.folderId !== null && folderIds.includes(project.folderId)) {
      await updateProject({ ...project, archived });
    }
  }
}

export async function getProjects(): Promise<Project[]> {
  const db = await getDb();
  const rows = await db.select<ProjectRow[]>(
    "SELECT * FROM projects ORDER BY position ASC, created_at ASC",
  );
  return rows.map(mapProject);
}

export async function createProject(
  name: string,
  folderId: number | null,
  markdownFilename: string,
): Promise<number> {
  const db = await getDb();
  const now = Date.now();
  const positionRows = await db.select<{ max_pos: number | null }[]>(
    folderId === null
      ? "SELECT MAX(position) as max_pos FROM projects WHERE folder_id IS NULL AND archived = 0"
      : "SELECT MAX(position) as max_pos FROM projects WHERE folder_id = ? AND archived = 0",
    folderId === null ? [] : [folderId],
  );
  const position = (positionRows[0]?.max_pos ?? -1) + 1;
  const result = await db.execute(
    "INSERT INTO projects (name, folder_id, markdown_filename, archived, position, created_at) VALUES (?, ?, ?, 0, ?, ?)",
    [name, folderId, markdownFilename, position, now],
  );
  const projectId = result.lastInsertId ?? 0;
  await db.execute(
    "INSERT INTO project_settings (project_id, min_bullet_chars, min_words_per_bullet, group_size) VALUES (?, ?, ?, ?)",
    [projectId, DEFAULT_MIN_WORDS_PER_BULLET * 5, DEFAULT_MIN_WORDS_PER_BULLET, DEFAULT_GROUP_SIZE],
  );
  return projectId;
}

export async function updateProject(project: Project): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE projects SET name = ?, folder_id = ?, archived = ?, position = ? WHERE id = ?",
    [project.name, project.folderId, project.archived ? 1 : 0, project.position, project.id],
  );
}

function sortProjects(projects: Project[]): Project[] {
  return [...projects].sort(
    (a, b) => a.position - b.position || a.createdAt - b.createdAt,
  );
}

export async function moveProjectToFolder(
  projectId: number,
  folderId: number | null,
  beforeProjectId: number | null = null,
): Promise<void> {
  const allProjects = await getProjects();
  const project = allProjects.find((entry) => entry.id === projectId);
  if (!project) return;

  const sourceFolderId = project.folderId;
  const targetList = sortProjects(
    allProjects.filter(
      (entry) => !entry.archived && entry.folderId === folderId && entry.id !== projectId,
    ),
  );

  let insertAt = targetList.length;
  if (beforeProjectId !== null) {
    const index = targetList.findIndex((entry) => entry.id === beforeProjectId);
    if (index >= 0) insertAt = index;
  }

  targetList.splice(insertAt, 0, { ...project, folderId });

  for (let index = 0; index < targetList.length; index += 1) {
    await updateProject({ ...targetList[index], folderId, position: index });
  }

  if (sourceFolderId !== folderId) {
    const sourceList = sortProjects(
      allProjects.filter(
        (entry) =>
          !entry.archived && entry.folderId === sourceFolderId && entry.id !== projectId,
      ),
    );
    for (let index = 0; index < sourceList.length; index += 1) {
      await updateProject({ ...sourceList[index], position: index });
    }
  }
}

export async function deleteProject(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM projects WHERE id = ?", [id]);
}

export async function getProjectSettings(projectId: number): Promise<ProjectSettings> {
  const db = await getDb();
  const rows = await db.select<ProjectSettingsRow[]>(
    "SELECT * FROM project_settings WHERE project_id = ?",
    [projectId],
  );
  if (rows.length === 0) {
    return {
      projectId,
      minWordsPerBullet: DEFAULT_MIN_WORDS_PER_BULLET,
      groupSize: DEFAULT_GROUP_SIZE,
    };
  }
  return mapSettings(rows[0]);
}

export async function saveProjectSettings(settings: ProjectSettings): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO project_settings (project_id, min_bullet_chars, min_words_per_bullet, group_size)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(project_id) DO UPDATE SET
       min_words_per_bullet = excluded.min_words_per_bullet,
       group_size = excluded.group_size`,
    [
      settings.projectId,
      settings.minWordsPerBullet * 5,
      settings.minWordsPerBullet,
      settings.groupSize,
    ],
  );
}

export async function getBulletTodos(projectId: number): Promise<BulletTodo[]> {
  const db = await getDb();
  const rows = await db.select<BulletTodoRow[]>(
    "SELECT * FROM bullet_todos WHERE project_id = ? ORDER BY bullet_index ASC",
    [projectId],
  );
  return rows.map(mapTodo);
}

export async function setBulletTodo(
  projectId: number,
  bulletIndex: number,
  bulletHash: string,
  done: boolean,
): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  await db.execute(
    `INSERT INTO bullet_todos (project_id, bullet_index, bullet_hash, done, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(project_id, bullet_index) DO UPDATE SET
       bullet_hash = excluded.bullet_hash,
       done = excluded.done,
       updated_at = excluded.updated_at`,
    [projectId, bulletIndex, bulletHash, done ? 1 : 0, now],
  );
}

export async function setBulletTodosDone(
  projectId: number,
  bulletIndexes: number[],
  bulletHashes: Map<number, string>,
): Promise<void> {
  const db = await getDb();
  const now = Date.now();
  for (const index of bulletIndexes) {
    const hash = bulletHashes.get(index) ?? "";
    await db.execute(
      `INSERT INTO bullet_todos (project_id, bullet_index, bullet_hash, done, updated_at)
       VALUES (?, ?, ?, 1, ?)
       ON CONFLICT(project_id, bullet_index) DO UPDATE SET
         bullet_hash = excluded.bullet_hash,
         done = 1,
         updated_at = excluded.updated_at`,
      [projectId, index, hash, now],
    );
  }
}

export async function getActiveProjectId(): Promise<number | null> {
  const db = await getDb();
  const rows = await db.select<{ value: string }[]>(
    "SELECT value FROM app_settings WHERE key = 'active_project_id'",
  );
  if (rows.length === 0) {
    return null;
  }
  const parsed = Number(rows[0].value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function saveActiveProjectId(id: number | null): Promise<void> {
  const db = await getDb();
  if (id === null) {
    await db.execute("DELETE FROM app_settings WHERE key = 'active_project_id'");
    return;
  }
  await db.execute(
    `INSERT INTO app_settings (key, value) VALUES ('active_project_id', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [String(id)],
  );
}
