import { NumberSettingInput } from "../common/NumberSettingInput";
import { DEFAULT_GROUP_SIZE, type ParsedGroup } from "../../shared/types";
import { useSettingsStore } from "../../shared/store/settingsStore";
import { useTodosStore } from "../../shared/store/todosStore";

type GroupedListViewProps = {
  projectId: number;
  groups: ParsedGroup[];
};

export function GroupedListView({ projectId, groups }: GroupedListViewProps) {
  const toggleTodo = useTodosStore((state) => state.toggleTodo);
  const updateGroupSize = useSettingsStore((state) => state.updateGroupSize);
  const groupSize = useSettingsStore(
    (state) => state.settings?.groupSize ?? DEFAULT_GROUP_SIZE,
  );

  return (
    <div className="grouped-list-view">
      <div className="view-toolbar">
        <NumberSettingInput
          label="Bullets per group"
          value={groupSize}
          min={1}
          onCommit={(value) => void updateGroupSize(value)}
        />
      </div>
      {groups.length === 0 ? (
        <p className="empty-state">No groups yet. Add script content in the Raw tab.</p>
      ) : (
        <div className="group-list">
          {groups.map((group) => (
            <section key={group.index} className="group-section">
              <h2 className="group-heading">{group.index}</h2>
              <ul className="bullet-checklist">
                {group.bullets.map((bullet) => (
                  <li key={bullet.index} className={bullet.done ? "done" : ""}>
                    <label>
                      <input
                        type="checkbox"
                        checked={bullet.done}
                        onChange={(event) =>
                          void toggleTodo(
                            projectId,
                            bullet.index,
                            bullet.hash,
                            event.target.checked,
                          )
                        }
                      />
                      <span className="bullet-number">{bullet.index + 1}.</span>
                      <span>{bullet.text}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
