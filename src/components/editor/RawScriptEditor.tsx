import { useCallback, useEffect, useRef } from "react";
import { getEditorContentStyle } from "../../shared/lib/editorContentStyle";
import { contentToHtml, htmlToContent } from "../../shared/lib/rawEditorContent";
import { useEditorPreferencesStore } from "../../shared/store/editorPreferencesStore";
import { useScriptStore } from "../../shared/store/scriptStore";

type RawScriptEditorProps = {
  filename: string;
};

export function RawScriptEditor({ filename }: RawScriptEditorProps) {
  const content = useScriptStore((state) => state.content);
  const setContent = useScriptStore((state) => state.setContent);
  const saveScript = useScriptStore((state) => state.saveScript);
  const isSaving = useScriptStore((state) => state.isSaving);
  const preferences = useEditorPreferencesStore((state) => state.preferences);
  const editorRef = useRef<HTMLDivElement>(null);
  const lastSyncedContentRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback(
    (value: string) => {
      setContent(value);
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = setTimeout(() => {
        void saveScript(filename, value);
      }, 500);
    },
    [filename, saveScript, setContent],
  );

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || lastSyncedContentRef.current === content) return;
    const current = htmlToContent(editor);
    if (current !== content) {
      editor.innerHTML = contentToHtml(content);
    }
    lastSyncedContentRef.current = content;
  }, [content]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const handleInput = () => {
    const editor = editorRef.current;
    if (!editor) return;
    handleChange(htmlToContent(editor));
  };

  return (
    <div className="raw-editor">
      <div
        ref={editorRef}
        className="raw-editor-textarea"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline
        spellCheck
        data-empty={content.length === 0 ? "true" : "false"}
        data-placeholder="Start writing your script..."
        onInput={handleInput}
        style={getEditorContentStyle(preferences, { bottomPadding: 40 })}
      />
      <div className="raw-editor-status">{isSaving ? "Saving..." : "Saved"}</div>
    </div>
  );
}
