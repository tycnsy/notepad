import type { ScriptTab } from "../../shared/types";

const TABS: { id: ScriptTab; label: string }[] = [
  { id: "raw", label: "Raw" },
  { id: "bullets", label: "Bullets" },
  { id: "groups", label: "Groups" },
  { id: "current", label: "Current" },
];

type TabBarProps = {
  activeTab: ScriptTab;
  onChange: (tab: ScriptTab) => void;
  currentTabBadgeCount?: number;
};

export function TabBar({ activeTab, onChange, currentTabBadgeCount = 0 }: TabBarProps) {
  return (
    <div className="tab-bar">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`tab-button ${activeTab === tab.id ? "active" : ""}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.id === "current" && currentTabBadgeCount > 0 && (
            <span className="tab-badge">{currentTabBadgeCount}</span>
          )}
        </button>
      ))}
    </div>
  );
}
