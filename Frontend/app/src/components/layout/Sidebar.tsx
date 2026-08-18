import { NavLink, useLocation } from "react-router-dom";
import { Icon } from "../ui/Icon";
import { Avatar } from "../ui/Avatar";
import { useLoadpath, userById } from "../../store/useLoadpath";
import { groupMyReviews } from "../../lib/filters";

export function Sidebar() {
  const location = useLocation();
  const { users, currentUserId, openModal, projects } = useLoadpath();
  const me = userById(users, currentUserId);
  const projectsActive = location.pathname.startsWith("/projects");
  const pendingReviews = groupMyReviews(projects, currentUserId).reduce((n, g) => n + g.tasks.length, 0);

  return (
    <aside className="lp-sidebar">
      <div className="lp-brand">
        <span className="lp-mark" />
        Loadpath
      </div>
      <nav className="lp-nav">
        <NavLink to="/work" className={({ isActive }) => `lp-nav-btn${isActive ? " active" : ""}`}>
          <Icon name="ph-user-focus" fill={location.pathname === "/work"} />
          My Work
        </NavLink>
        <NavLink to="/review" className={({ isActive }) => `lp-nav-btn${isActive ? " active" : ""}`}>
          <Icon name="ph-user-check" fill={location.pathname === "/review"} />
          For My Review
          {pendingReviews > 0 && <span className="lp-count">{pendingReviews}</span>}
        </NavLink>
        <NavLink to="/projects" className={`lp-nav-btn${projectsActive ? " active" : ""}`}>
          <Icon name="ph-squares-four" fill={projectsActive} />
          Projects
        </NavLink>
        <NavLink to="/templates" className={({ isActive }) => `lp-nav-btn${isActive ? " active" : ""}`}>
          <Icon name="ph-copy" fill={location.pathname === "/templates"} />
          Templates
        </NavLink>
      </nav>
      <div className="lp-quick">
        <div className="lp-quick-label">Quick</div>
        <button className="ghost-btn" onClick={() => openModal({ type: "add-task" })}>
          <Icon name="ph-plus" />
          Add task
        </button>
        <button className="ghost-btn" onClick={() => openModal({ type: "log-step" })}>
          <Icon name="ph-crosshair-simple" />
          Log a step
        </button>
        <button className="ghost-btn" onClick={() => openModal({ type: "export-timesheet" })}>
          <Icon name="ph-export" />
          Export timesheet
        </button>
      </div>
      {me && (
        <div className="lp-user">
          <Avatar initials={me.initials} color={me.color} size="lg" />
          <span style={{ lineHeight: 1.25 }}>
            <span style={{ display: "block", fontWeight: 500, fontSize: 12.5 }}>{me.name}</span>
            <span style={{ display: "block", fontSize: 11, color: "#8b8f9e" }}>{me.title}</span>
          </span>
        </div>
      )}
    </aside>
  );
}
