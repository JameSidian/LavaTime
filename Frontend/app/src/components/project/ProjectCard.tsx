import type { Project, User } from "../../types/loadpath";
import { Avatar } from "../ui/Avatar";

export function ProjectCard({
  project,
  users,
  onOpen,
}: {
  project: Project;
  users: User[];
  onOpen: () => void;
}) {
  const doneN = project.tasks.filter((t) => t.status === "complete").length;
  const stepN = project.tasks.reduce((a, t) => a + t.steps.length, 0);
  const who = [...new Set(project.tasks.map((t) => t.assigneeId))]
    .map((id) => users.find((u) => u.id === id))
    .filter((u): u is User => Boolean(u));
  const pct = project.tasks.length ? Math.round((doneN / project.tasks.length) * 100) : 0;

  return (
    <button className="project-card" onClick={onOpen}>
      <div className="project-card-top">
        <span className="mono-num">{project.number}</span>
        {project.status === "active" && <span className="tag tag-active">Active</span>}
        {project.status === "reference" && <span className="tag tag-ref">Reference</span>}
      </div>
      <div>
        <div className="project-card-name">{project.name}</div>
        <div className="project-card-client">{project.client}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <span className="bar" style={{ flex: 1 }}>
          <span style={{ width: `${pct}%` }} />
        </span>
        <span className="progress-label">
          {doneN}/{project.tasks.length}
        </span>
      </div>
      <div className="card-foot">
        <span className="avatars">
          {who.map((u) => (
            <Avatar key={u.id} initials={u.initials} color={u.color} />
          ))}
        </span>
        <span style={{ fontSize: 11.5, color: "#8b8f9e" }}>{stepN} steps logged</span>
      </div>
    </button>
  );
}
