export type Folder = {
  id: number;
  name: string;
  parentId: number | null;
  position: number;
  archived: boolean;
  createdAt: number;
};

export type Project = {
  id: number;
  name: string;
  folderId: number | null;
  markdownFilename: string;
  archived: boolean;
  position: number;
  createdAt: number;
};

export type ProjectSettings = {
  projectId: number;
  minWordsPerBullet: number;
  groupSize: number;
};

export type BulletTodo = {
  id: number;
  projectId: number;
  bulletIndex: number;
  bulletHash: string;
  done: boolean;
  updatedAt: number;
};

export type ParsedBullet = {
  index: number;
  text: string;
  hash: string;
  done: boolean;
};

export type ParsedGroup = {
  index: number;
  bullets: ParsedBullet[];
};

export type ParsedScript = {
  bullets: ParsedBullet[];
  groups: ParsedGroup[];
  currentGroupIndex: number;
  allComplete: boolean;
  fullIncompleteGroupCount: number;
};

export type ScriptTab = "raw" | "bullets" | "groups" | "current";

export const DEFAULT_MIN_WORDS_PER_BULLET = 50;
export const DEFAULT_GROUP_SIZE = 6;

export type EditorPreferences = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  paragraphSpacing: number;
  paddingHorizontal: number;
  paddingVertical: number;
};

export type EditorFontPreset = {
  label: string;
  value: string;
};

export const EDITOR_FONT_PRESETS: EditorFontPreset[] = [
  {
    label: "Monospace",
    value: '"SF Mono", "Fira Code", "Cascadia Code", ui-monospace, monospace',
  },
  {
    label: "Sans-serif",
    value: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  {
    label: "Serif",
    value: 'Georgia, "Times New Roman", serif',
  },
  {
    label: "Fira Code",
    value: '"Fira Code", monospace',
  },
  {
    label: "Cascadia Code",
    value: '"Cascadia Code", monospace',
  },
  {
    label: "Excalifont",
    value: '"Excalifont", cursive',
  },
];

export const DEFAULT_EDITOR_PREFERENCES: EditorPreferences = {
  fontFamily: EDITOR_FONT_PRESETS[0].value,
  fontSize: 16,
  lineHeight: 1.7,
  paragraphSpacing: 10,
  paddingHorizontal: 28,
  paddingVertical: 24,
};
