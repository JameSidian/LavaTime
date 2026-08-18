import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { TaskCard } from "../components/task/TaskCard";
import { Icon } from "../components/ui/Icon";
import { useStepParam } from "../hooks/useUrlFilters";
import { getApi, useLoadpath, userById } from "../store/useLoadpath";
import type { Project, Task } from "../types/loadpath";

export function ForReview() {
  const { projects, users, currentUserId } = useLoadpath();
  const { openStep } = useStepParam();
  const navigate = useNavigate();
  const me = userById(users, currentUserId);
  const [groups, setGroups] = useState<{ project: Project; tasks: Task[] }[]>([]);
  const [collapsedProjects, setCollapsedProjects] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    void getApi()
      .listMyReviews()
      .then((next) => {
        if (!cancelled) setGroups(next);
      })
      .catch(() => {
        if (!cancelled) setGroups([]);
      });
    return () => {
      cancelled = true;
    };
  }, [projects]);

  const reviewCount = groups.reduce((n, g) => n + g.tasks.length, 0);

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
        <h2 className="lp-h2">For My Review</h2>
        <p className="lp-sub">
          {reviewCount} pending {reviewCount === 1 ? "task" : "tasks"} · you are {me?.name ?? "…"}
        </p>
      </header>
      {groups.map(({ project, tasks }) => {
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
              <span className="progress-label" style={{ marginLeft: "auto" }}>
                {tasks.length} pending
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
      {groups.length === 0 && <p className="empty">Nothing waiting for your review.</p>}
    </>
  );
}
