import { NumberSettingInput } from "../common/NumberSettingInput";
import { DEFAULT_MIN_WORDS_PER_BULLET, type ParsedBullet } from "../../shared/types";
import { useSettingsStore } from "../../shared/store/settingsStore";
import { useTodosStore } from "../../shared/store/todosStore";

type BulletListViewProps = {
  projectId: number;
  bullets: ParsedBullet[];
};

export function BulletListView({ projectId, bullets }: BulletListViewProps) {
  const toggleTodo = useTodosStore((state) => state.toggleTodo);
  const updateMinWordsPerBullet = useSettingsStore((state) => state.updateMinWordsPerBullet);
  const minWordsPerBullet = useSettingsStore(
    (state) => state.settings?.minWordsPerBullet ?? DEFAULT_MIN_WORDS_PER_BULLET,
  );

  return (
    <div className="bullet-list-view">
      <div className="view-toolbar">
        <NumberSettingInput
          label="Min words per bullet"
          value={minWordsPerBullet}
          min={1}
          onCommit={(value) => void updateMinWordsPerBullet(value)}
        />
      </div>
      {bullets.length === 0 ? (
        <p className="empty-state">Write your script in the Raw tab to generate bullets.</p>
      ) : (
        <ul className="bullet-checklist">
          {bullets.map((bullet) => (
            <li key={bullet.index} className={bullet.done ? "done" : ""}>
              <label>
                <input
                  type="checkbox"
                  checked={bullet.done}
                  onChange={(event) =>
                    void toggleTodo(projectId, bullet.index, bullet.hash, event.target.checked)
                  }
                />
                <span className="bullet-number">{bullet.index + 1}.</span>
                <span>{bullet.text}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
