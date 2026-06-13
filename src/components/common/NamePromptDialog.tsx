import { useEffect, useRef, useState } from "react";

type NamePromptDialogProps = {
  title: string;
  label: string;
  defaultValue?: string;
  confirmLabel?: string;
  onConfirm: (name: string) => void;
  onCancel: () => void;
};

export function NamePromptDialog({
  title,
  label,
  defaultValue = "",
  confirmLabel = "Create",
  onConfirm,
  onCancel,
}: NamePromptDialogProps) {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      onConfirm(trimmed);
    }
  };

  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div
        className="dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="name-prompt-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h3 id="name-prompt-title" className="dialog-title">
          {title}
        </h3>
        <form onSubmit={handleSubmit}>
          <label className="dialog-label">
            {label}
            <input
              ref={inputRef}
              type="text"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  onCancel();
                }
              }}
            />
          </label>
          <div className="dialog-actions">
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="primary-button" disabled={value.trim().length === 0}>
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
