import { useNavigate } from "react-router-dom";
import { ProjectCard } from "../components/project/ProjectCard";
import { useLoadpath } from "../store/useLoadpath";

export function Projects() {
  const { projects, users } = useLoadpath();
  const navigate = useNavigate();
  const stepTotal = projects.reduce((a, p) => a + p.tasks.reduce((b, t) => b + t.steps.length, 0), 0);

  return (
    <>
      <header style={{ marginBottom: 18 }}>
        <h2 className="lp-h2">Projects</h2>
        <p className="lp-sub">
          {projects.length} projects · {stepTotal} steps on the record
        </p>
      </header>
      <div className="project-grid">
        {projects.map((p) => (
          <ProjectCard key={p.id} project={p} users={users} onOpen={() => navigate(`/projects/${p.number}`)} />
        ))}
      </div>
    </>
  );
}
