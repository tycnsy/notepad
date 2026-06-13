import { BaseDirectory, exists, mkdir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";

const VAULT_DIR = "vault";

export async function ensureVault(): Promise<void> {
  const vaultExists = await exists(VAULT_DIR, { baseDir: BaseDirectory.AppData });
  if (!vaultExists) {
    await mkdir(VAULT_DIR, { baseDir: BaseDirectory.AppData, recursive: true });
  }
}

export function createMarkdownFilename(): string {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  return `project-${id}.md`;
}

export async function readScriptFile(filename: string): Promise<string> {
  await ensureVault();
  try {
    return await readTextFile(`${VAULT_DIR}/${filename}`, { baseDir: BaseDirectory.AppData });
  } catch {
    return "";
  }
}

export async function writeScriptFile(filename: string, content: string): Promise<void> {
  await ensureVault();
  await writeTextFile(`${VAULT_DIR}/${filename}`, content, {
    baseDir: BaseDirectory.AppData,
  });
}

export async function createScriptFile(filename: string): Promise<void> {
  await writeScriptFile(filename, "");
}
