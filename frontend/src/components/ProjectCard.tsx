import { ArrowUpRight, CalendarDays, FolderGit2, GitBranch, MoreHorizontal, Pencil, Archive, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import type { Project } from "../lib/types";
import { formatDate, getTechColor } from "../lib/format";
import { StatusBadge } from "./StatusBadge";
import { ActionMenu, Card, CopyButton } from "./ui";

export function ProjectCard({ project, onEdit, onDelete, onArchive }: { project: Project; onEdit?: () => void; onDelete?: () => void; onArchive?: () => void }) {
  const accent = getTechColor(project.tech_stack[0] || project.name);
  return (
    <Card className="project-card group">
      <div className="flex items-start justify-between gap-3">
        <div className="project-mark" style={{ background: `${accent}1a`, color: accent }}>
          <FolderGit2 size={15} />
        </div>
        <div className="flex items-center gap-1.5">
          <StatusBadge status={project.status} />
          {(onEdit || onDelete || onArchive) && (
            <ActionMenu label={`Actions for ${project.name}`} trigger={<MoreHorizontal size={16} />}>
              {onEdit && <button type="button" onClick={onEdit}><Pencil size={14} />Edit project</button>}
              {onArchive && <button type="button" onClick={onArchive}><Archive size={14} />{project.status === "archived" ? "Restore project" : "Archive project"}</button>}
              {onDelete && <button type="button" className="menu-danger" onClick={onDelete}><Trash2 size={14} />Delete project</button>}
            </ActionMenu>
          )}
        </div>
      </div>
      <Link to={`/projects/${project.id}`} className="project-link">
        <h3>{project.name}<ArrowUpRight size={14} /></h3>
      </Link>
      <p className="project-description">{project.description || "No description provided."}</p>
      <div className="flex min-h-6 flex-wrap gap-1.5">
        {project.tech_stack.slice(0, 3).map((tech) => (
          <span key={tech} className="tech-chip">
            <i className="lang-dot" style={{ background: getTechColor(tech) }} />
            {tech}
          </span>
        ))}
        {project.tech_stack.length > 3 && <span className="tech-chip">+{project.tech_stack.length - 3}</span>}
      </div>
      <div className="project-meta">
        <span><CalendarDays size={13} />{formatDate(project.target_date)}</span>
        {project.repository_url && (
          <span className="flex items-center gap-1.5">
            <a href={project.repository_url} target="_blank" rel="noreferrer" aria-label={`Open ${project.name} repository`}>
              <GitBranch size={13} />Repository
            </a>
            <CopyButton value={project.repository_url} label="Copy" />
          </span>
        )}
      </div>
      <div className="project-card-footer">
        <span>Updated {formatDate(project.updated_at, { month: "short", day: "numeric", year: "numeric" })}</span>
        <Link to={`/projects/${project.id}`} className="project-open">Open <ArrowUpRight size={13} /></Link>
      </div>
    </Card>
  );
}
