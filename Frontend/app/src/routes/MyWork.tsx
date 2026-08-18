import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FilterBar } from "../components/filters/FilterBar";
import { TaskCard } from "../components/task/TaskCard";
import { Icon } from "../components/ui/Icon";
import { useStepParam, useUrlFilters } from "../hooks/useUrlFilters";
import { groupMyWork } from "../lib/filters";
import { useLoadpath, userById } from "../store/useLoadpath";

export function MyWork() {
  const { projects, users, currentUserId } = useLoadpath();
  const { filters, patch, clear, active } = useUrlFilters();
  const { openStep } = useStepParam();
  const navigate = useNavigate();
  const me = userById(users, currentUserId);
  const groups = groupMyWork(projects, currentUserId, filters);
  const myCount = groups.reduce((n, g) => n + g.tasks.length, 0);
  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(new Set());

  function toggleProject(id: string) {
    setCollapsedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <>
      <header style={{ marginBottom: 18 }}>
        <h2 className="lp-h2">My Work</h2>
        <p className="lp-sub">
          {myCount} touchpoints across {groups.length} projects · you are {me?.name ?? "…"}
        </p>
      </header>
      <FilterBar
        filters={filters}
        onChange={patch}
        onClear={clear}
        active={active}
        projects={projects}
      />
      {groups.map(({ project, tasks }) => {
        const mine = project.tasks.filter((t) => t.assigneeId === currentUserId);
        const doneN = mine.filter((t) => t.status === "complete").length;
        const pct = mine.length ? Math.round((doneN / mine.length) * 100) : 0;
        const collapsed = collapsedProjects.has(project.id);
        return (
          <section key={project.id} style={{ marginBottom: 26 }}>
            <div className="group-head">
              <button
                className="group-toggle"
                onClick={() => toggleProject(project.id)}
                aria-expanded={!collapsed}
                title={collapsed ? "Show tasks" : "Hide tasks"}
              >
                <Icon name={collapsed ? "ph-caret-right" : "ph-caret-down"} size={12} />
              </button>
              <span className="mono-num">{project.number}</span>
              <button className="group-name" onClick={() => navigate(`/projects/${project.number}`)}>
                {project.name}
              </button>
              <span style={{ fontSize: 12, color: "#8b8f9e" }}>{project.client}</span>
              <span className="progress-wrap">
                <span className="progress-label">
                  {doneN}/{mine.length} complete
                </span>
                <span className="bar" style={{ width: 74 }}>
                  <span style={{ width: `${pct}%` }} />
                </span>
              </span>
            </div>
            {!collapsed && (
              <div className="task-list">
                {tasks.map((t) => (
                  <TaskCard key={t.id} task={t} onOpenStep={openStep} />
                ))}
              </div>
            )}
          </section>
        );
      })}
      {groups.length === 0 && <p className="empty">Nothing matches those filters.</p>}
    </>
  );
}
