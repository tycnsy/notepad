use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_initial_tables",
        sql: "
            CREATE TABLE IF NOT EXISTS folders (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              parent_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
              position INTEGER NOT NULL DEFAULT 0,
              created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS projects (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              name TEXT NOT NULL,
              folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
              markdown_filename TEXT NOT NULL UNIQUE,
              archived INTEGER NOT NULL DEFAULT 0,
              position INTEGER NOT NULL DEFAULT 0,
              created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS project_settings (
              project_id INTEGER PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
              min_bullet_chars INTEGER NOT NULL DEFAULT 80,
              group_size INTEGER NOT NULL DEFAULT 5
            );

            CREATE TABLE IF NOT EXISTS bullet_todos (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
              bullet_index INTEGER NOT NULL,
              bullet_hash TEXT NOT NULL,
              done INTEGER NOT NULL DEFAULT 0,
              updated_at INTEGER NOT NULL,
              UNIQUE(project_id, bullet_index)
            );

            CREATE TABLE IF NOT EXISTS app_settings (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_projects_folder_id ON projects(folder_id);
            CREATE INDEX IF NOT EXISTS idx_bullet_todos_project_id ON bullet_todos(project_id);
        ",
        kind: MigrationKind::Up,
    },
    Migration {
        version: 2,
        description: "add_min_words_per_bullet",
        sql: "
            ALTER TABLE project_settings ADD COLUMN min_words_per_bullet INTEGER NOT NULL DEFAULT 15;
            UPDATE project_settings
              SET min_words_per_bullet = MAX(5, min_bullet_chars / 5)
              WHERE min_words_per_bullet = 15;
        ",
        kind: MigrationKind::Up,
    },
    Migration {
        version: 3,
        description: "add_folder_archived",
        sql: "
            ALTER TABLE folders ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
        ",
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(tauri_plugin_window_state::Builder::new().build())
        .plugin(
            tauri_plugin_sql::Builder::new()
                .add_migrations("sqlite:scriptnotepad.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
