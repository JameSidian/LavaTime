import type { ReactNode } from "react";
import { Icon } from "../ui/Icon";
import { TOOLS } from "../../data/tools";
import type { UrlFilters } from "../../hooks/useUrlFilters";
import type { Project, User } from "../../types/loadpath";

type FilterBarProps = {
  filters: UrlFilters;
  onChange: (next: Partial<UrlFilters>) => void;
  onClear: () => void;
  active: boolean;
  projects: Project[];
  users?: User[];
  showPerson?: boolean;
  searchPlaceholder?: string;
  extra?: ReactNode;
};

export function FilterBar({
  filters,
  onChange,
  onClear,
  active,
  projects,
  users,
  showPerson,
  searchPlaceholder = "Search tasks, projects, steps",
  extra,
}: FilterBarProps) {
  return (
    <div className="filter-bar">
      <span className="search">
        <Icon name="ph-magnifying-glass" size={14} />
        <input
          value={filters.q}
          onChange={(e) => onChange({ q: e.target.value })}
          placeholder={searchPlaceholder}
        />
      </span>
      <select
        className="select"
        value={filters.project}
        onChange={(e) => onChange({ project: e.target.value })}
      >
        <option value="all">All projects</option>
        {projects.map((p) => (
          <option key={p.id} value={p.number}>
            {p.number} — {p.name}
          </option>
        ))}
      </select>
      <select
        className="select"
        value={filters.tool}
        onChange={(e) => onChange({ tool: e.target.value as UrlFilters["tool"] })}
      >
        <option value="">All tools</option>
        {TOOLS.map((t) => (
          <option key={t.name} value={t.name}>
            {t.name}
          </option>
        ))}
      </select>
      <select
        className="select"
        value={filters.date}
        onChange={(e) => onChange({ date: e.target.value as UrlFilters["date"] })}
      >
        <option value="all">All dates</option>
        <option value="this-week">This week</option>
        <option value="this-month">This month</option>
        <option value="earlier">Earlier</option>
      </select>
      {showPerson && users && (
        <select
          className="select"
          value={filters.person}
          onChange={(e) => onChange({ person: e.target.value })}
        >
          <option value="all">All people</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      )}
      {active && (
        <button className="clear-btn" onClick={onClear}>
          Clear
        </button>
      )}
      {extra}
    </div>
  );
}
