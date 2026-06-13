import { NumberSettingInput } from "../common/NumberSettingInput";
import { EDITOR_FONT_PRESETS } from "../../shared/types";
import { useEditorPreferencesStore } from "../../shared/store/editorPreferencesStore";

export function EditorSettingsBar() {
  const preferences = useEditorPreferencesStore((state) => state.preferences);
  const updateFontFamily = useEditorPreferencesStore((state) => state.updateFontFamily);
  const updateFontSize = useEditorPreferencesStore((state) => state.updateFontSize);
  const updateLineHeight = useEditorPreferencesStore((state) => state.updateLineHeight);
  const updateParagraphSpacing = useEditorPreferencesStore((state) => state.updateParagraphSpacing);
  const updatePaddingHorizontal = useEditorPreferencesStore(
    (state) => state.updatePaddingHorizontal,
  );
  const updatePaddingVertical = useEditorPreferencesStore((state) => state.updatePaddingVertical);
  const resetToDefaults = useEditorPreferencesStore((state) => state.resetToDefaults);

  return (
    <div className="editor-settings-bar">
      <label className="setting-control">
        Font
        <select
          value={preferences.fontFamily}
          onChange={(event) => updateFontFamily(event.target.value)}
        >
          {EDITOR_FONT_PRESETS.map((preset) => (
            <option key={preset.value} value={preset.value}>
              {preset.label}
            </option>
          ))}
        </select>
      </label>
      <NumberSettingInput
        label="Size"
        value={preferences.fontSize}
        min={10}
        max={48}
        live
        onCommit={updateFontSize}
      />
      <NumberSettingInput
        label="Line spacing"
        value={preferences.lineHeight}
        min={1}
        max={3}
        step={0.1}
        live
        onCommit={updateLineHeight}
      />
      <NumberSettingInput
        label="Paragraph spacing"
        value={preferences.paragraphSpacing}
        min={0}
        max={120}
        live
        onCommit={updateParagraphSpacing}
      />
      <NumberSettingInput
        label="H padding"
        value={preferences.paddingHorizontal}
        min={0}
        max={120}
        live
        onCommit={updatePaddingHorizontal}
      />
      <NumberSettingInput
        label="V padding"
        value={preferences.paddingVertical}
        min={0}
        max={120}
        live
        onCommit={updatePaddingVertical}
      />
      <button type="button" className="settings-reset-button" onClick={resetToDefaults}>
        Reset
      </button>
    </div>
  );
}
