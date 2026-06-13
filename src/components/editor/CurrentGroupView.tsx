import type { ParsedGroup, ParsedScript } from "../../shared/types";
import { useTodosStore } from "../../shared/store/todosStore";

type CurrentGroupViewProps = {
  projectId: number;
  parsed: ParsedScript;
};

export function CurrentGroupView({ projectId, parsed }: CurrentGroupViewProps) {
  const toggleTodo = useTodosStore((state) => state.toggleTodo);
  const markGroupDone = useTodosStore((state) => state.markGroupDone);

  const currentGroup: ParsedGroup | undefined = parsed.groups.find(
    (group) => group.index === parsed.currentGroupIndex,
  );

  const handleMarkComplete = () => {
    if (!currentGroup) return;
    const indexes = currentGroup.bullets.map((bullet) => bullet.index);
    const hashes = new Map(currentGroup.bullets.map((bullet) => [bullet.index, bullet.hash]));
    void markGroupDone(projectId, indexes, hashes);
  };

  if (!currentGroup) {
    return <p className="empty-state">No groups yet. Add script content in the Raw tab.</p>;
  }

  const allDoneInGroup = currentGroup.bullets.every((bullet) => bullet.done);

  return (
    <div className="current-group-view">
      <h2 className="current-group-heading">Group {currentGroup.index}</h2>
      {parsed.allComplete && (
        <p className="complete-banner">All groups complete. Great work!</p>
      )}
      <ul className="bullet-checklist">
        {currentGroup.bullets.map((bullet) => (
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
      <div className="current-group-actions">
        <button
          type="button"
          className="primary-button"
          disabled={allDoneInGroup}
          onClick={handleMarkComplete}
        >
          Mark group complete
        </button>
      </div>
    </div>
  );
}
