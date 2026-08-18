import { useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/ui/Icon";
import { Avatar } from "../components/ui/Avatar";
import { StatusTag } from "../components/ui/StatusTag";
import { ReviewTag } from "../components/ui/ReviewTag";
import { FilterBar } from "../components/filters/FilterBar";
import { StepChain } from "../components/chain/StepChain";
import { TOOL_ICON } from "../data/tools";
import { useStepParam, useUrlFilters } from "../hooks/useUrlFilters";
import { hoursOf, isContainer, matchesTask } from "../lib/filters";
import { formatDate, formatHours, trimHours } from "../lib/format";
import { useLoadpath, userById } from "../store/useLoadpath";
import type { Task } from "../types/loadpath";

export function ProjectHistory() {
  const { projectNumber } = useParams();
  const navigate = useNavigate();
  const { projects, users, expandedTaskId, setExpandedTaskId, openModal, deleteStep, reorderSteps } = useLoadpath();
  const { filters, patch, clear, active } = useUrlFilters();
  const { openStep } = useStepParam();
  const project = projects.find((p) => p.number === projectNumber || p.id === projectNumber);

  if (!project) {
    return (
      <>
        <button className="back-link" onClick={() => navigate("/projects")}>
          <Icon name="ph-arrow-left" size={13} />
          All projects
        </button>
        <p className="empty">Project not found.</p>
      </>
    );
  }

  const doneN = project.tasks.filter((t) => t.status === "complete").length;
  const stepTotal = project.tasks.reduce((a, t) => a + countSteps(t), 0);
  const hoursTotal = project.tasks.reduce((a, t) => a + hoursOf(t), 0);
  const tasks = project.tasks.filter((t) =>
    matchesTask(t, project, { ...filters, project: "all" }),
  );

  return (
    <>
      <button className="back-link" onClick={() => navigate("/projects")}>
        <Icon name="ph-arrow-left" size={13} />
        All projects
      </button>
      <header className="project-header">
        <div>
          <div className="mono-num" style={{ marginBottom: 3 }}>
            {project.number}
          </div>
          <h2 className="lp-h2">{project.name}</h2>
          <p className="lp-sub" style={{ marginTop: 4 }}>
            {project.client} · Project History
          </p>
        </div>
        <div className="project-stats">
          <span>
            <span className="stat-value">
              {doneN}/{project.tasks.length}
            </span>
            <span className="stat-label">tasks complete</span>
          </span>
          <span>
            <span className="stat-value">{stepTotal}</span>
            <span className="stat-label">steps logged</span>
          </span>
          <span>
            <span className="stat-value">{trimHours(hoursTotal)}</span>
            <span className="stat-label">hours</span>
          </span>
        </div>
      </header>
      <FilterBar
        filters={filters}
        onChange={patch}
        onClear={clear}
        active={active}
        projects={projects}
        users={users}
        showPerson
        searchPlaceholder="Search this project"
        extra={
          <button
            className="ghost-btn"
            style={{ marginLeft: "auto", fontSize: 12.5, padding: "6px 10px" }}
            onClick={() => openModal({ type: "add-task" })}
          >
            <Icon name="ph-plus" size={13} />
            Add task
          </button>
        }
      />
      <div className="history-table">
        <div className="history-head">
          <span>Task</span>
          <span>Assigned to</span>
          <span>Status</span>
          <span>Chain</span>
          <span style={{ textAlign: "right" }}>Hours</span>
          <span />
        </div>
        {tasks.map((t) => {
          const assignee = userById(users, t.assigneeId);
          const expanded = expandedTaskId === t.id;
          return (
            <div className="history-item" key={t.id}>
              <div className="history-row">
                <button className="linkish" onClick={() => setExpandedTaskId(expanded ? null : t.id)}>
                  <span className="ellipsis" style={{ display: "block", font: "500 13.5px Inter, sans-serif", letterSpacing: "-0.01em" }}>
                    {t.title}
                  </span>
                  <span className="ellipsis" style={{ display: "block", font: "400 11.5px Inter, sans-serif", color: "#9aa0b0" }}>
                    {formatDate(t.date)}
                  </span>
                </button>
                <button
                  className="assignee-btn"
                  onClick={() => openModal({ type: "reassign", taskId: t.id })}
                >
                  {assignee && <Avatar initials={assignee.initials} color={assignee.color} size="sm" />}
                  <span className="ellipsis" style={{ font: "400 12px Inter, sans-serif", color: "#4c505e" }}>
                    {assignee?.name}
                  </span>
                  <Icon name="ph-caret-down" size={9} />
                </button>
                <span>
                  <StatusTag status={t.status} />
                  <span style={{ marginLeft: 6 }}>
                    <ReviewTag status={t.reviewStatus ?? "none"} />
                  </span>
                </span>
                <button className="glyphs" onClick={() => setExpandedTaskId(expanded ? null : t.id)}>
                  {toolIcons(t).length === 0 ? (
                    <span style={{ color: "#c1c6d6", fontSize: 13 }}>—</span>
                  ) : (
                    toolIcons(t).map((icon, i) => <Icon key={`${t.id}-g-${i}`} name={icon} size={14} />)
                  )}
                </button>
                <span className="hours-cell">{formatHours(hoursOf(t))}</span>
                <button className="caret-btn" onClick={() => setExpandedTaskId(expanded ? null : t.id)}>
                  <Icon name={expanded ? "ph-caret-up" : "ph-caret-down"} size={12} />
                </button>
              </div>
              {expanded && (
                <div className="history-expand">
                  <p className="history-desc">{t.description}</p>
                  {isContainer(t) ? (
                    <div className="subtask-list">
                      {(t.subtasks ?? []).map((child) => (
                        <div key={child.id} className="history-subtask">
                          <div className="task-head" style={{ marginBottom: 8 }}>
                            <span className="task-title">{child.title}</span>
                            <StatusTag status={child.status} />
                            <ReviewTag status={child.reviewStatus ?? "none"} />
                          </div>
                          <StepChain
                            steps={child.steps}
                            onOpen={openStep}
                            onLog={() => openModal({ type: "log-step", taskId: child.id, projectId: project.id })}
                            onDelete={(id) => {
                              if (window.confirm("Delete this step?")) void deleteStep(id);
                            }}
                            onReorder={(ids) => void reorderSteps(child.id, ids)}
                            emptyLabel="No steps logged yet"
                          />
                        </div>
                      ))}
                      <button
                        className="log-next"
                        onClick={() => openModal({ type: "add-subtask", parentTaskId: t.id })}
                      >
                        <span className="log-next-plus">
                          <Icon name="ph-plus" />
                        </span>
                        <span>Add a subtask</span>
                      </button>
                    </div>
                  ) : (
                    <StepChain
                      steps={t.steps}
                      onOpen={openStep}
                      onLog={() => openModal({ type: "log-step", taskId: t.id, projectId: project.id })}
                      onDelete={(id) => {
                        if (window.confirm("Delete this step?")) void deleteStep(id);
                      }}
                      onReorder={(ids) => void reorderSteps(t.id, ids)}
                      emptyLabel="No steps logged yet"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function countSteps(task: Task): number {
  return task.steps.length + (task.subtasks ?? []).reduce((sum, child) => sum + countSteps(child), 0);
}

function toolIcons(task: Task): string[] {
  const icons = task.steps.map((s) => TOOL_ICON[s.tool]);
  for (const child of task.subtasks ?? []) {
    icons.push(...toolIcons(child));
  }
  return icons;
}
