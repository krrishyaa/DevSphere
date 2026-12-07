import { ArrowUpRight, CalendarDays, GitBranch, MoreHorizontal } from "lucide-react";
import { Link } from "react-router-dom";
import type { Project } from "../lib/types";
import { formatDate } from "../lib/format";
import { StatusBadge } from "./StatusBadge";
import { Card } from "./ui";

const colors = ["#8190ff", "#42c9a5", "#e39bff", "#f4ad65", "#65c2e8"];

export function ProjectCard({ project, onEdit, onDelete, onArchive }: { project: Project; onEdit?: () => void; onDelete?: () => void; onArchive?: () => void }) {
  const tone = colors[(project.name.charCodeAt(0) || 0) % colors.length];
  return <Card className="project-card group">
    <div className="flex items-start justify-between gap-3"><div className="project-mark" style={{ background: `${tone}18`, color: tone }}>{project.name.slice(0, 1).toUpperCase()}</div><div className="flex items-center gap-2"><StatusBadge status={project.status} />{(onEdit || onDelete || onArchive) && <details className="relative"><summary className="icon-summary" aria-label={`Actions for ${project.name}`}><MoreHorizontal size={18} /></summary><div className="action-menu"><button onClick={onEdit}>Edit project</button><button onClick={onArchive}>{project.status === "archived" ? "Restore project" : "Archive project"}</button><button onClick={onDelete}>Delete project</button></div></details>}</div></div>
    <Link to={`/projects/${project.id}`} className="project-link"><h3>{project.name}<ArrowUpRight size={15} /></h3></Link>
    <p className="project-description">{project.description || "No description yet."}</p>
    <div className="flex min-h-6 flex-wrap gap-1.5">{project.tech_stack.slice(0, 3).map((tech) => <span key={tech} className="tech-chip">{tech}</span>)}{project.tech_stack.length > 3 && <span className="tech-chip">+{project.tech_stack.length - 3}</span>}</div>
    <div className="project-meta"><span><CalendarDays size={14} />{formatDate(project.target_date)}</span>{project.repository_url && <a href={project.repository_url} target="_blank" rel="noreferrer" aria-label={`Open ${project.name} repository`}><GitBranch size={14} />Repository</a>}</div>
    <div className="project-card-footer"><span>Updated {formatDate(project.updated_at, { month: "short", day: "numeric", year: "numeric" })}</span><Link to={`/projects/${project.id}`} className="project-open">Open workspace <ArrowUpRight size={14} /></Link></div>
  </Card>;
}
