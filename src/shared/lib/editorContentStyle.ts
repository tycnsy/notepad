import type { CSSProperties } from "react";
import type { EditorPreferences } from "../types";

export function getEditorContentStyle(
  preferences: EditorPreferences,
  options?: { bottomPadding?: number },
): CSSProperties {
  const bottom = options?.bottomPadding ?? preferences.paddingVertical;
  return {
    fontFamily: preferences.fontFamily,
    fontSize: `${preferences.fontSize}px`,
    lineHeight: preferences.lineHeight,
    padding: `${preferences.paddingVertical}px ${preferences.paddingHorizontal}px ${bottom}px`,
    ["--editor-paragraph-spacing" as string]: `${preferences.paragraphSpacing}px`,
  };
}
