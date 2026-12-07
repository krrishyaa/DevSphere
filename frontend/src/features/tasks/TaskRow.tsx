import { CalendarDays, Check, Circle, MoreHorizontal, Pencil } from "lucide-react";
import type { Project, Task } from "../../lib/types";
import { formatDate } from "../../lib/format";
import { PriorityBadge, StatusBadge } from "../../components/StatusBadge";

export function TaskRow({ task, projects, onEdit, onDelete, onComplete }: { task: Task; projects: Project[]; onEdit: () => void; onDelete: () => void; onComplete: () => void }) {
  const project = projects.find((item) => item.id === task.project_id);
  const overdue = task.due_date && task.status !== "done" && new Date(`${task.due_date}T23:59:59`) < new Date();
  return <div className={`task-row ${task.status === "done" ? "task-row-done" : ""}`}>
    <button className={`task-check ${task.status === "done" ? "task-check-done" : ""}`} onClick={onComplete} aria-label={task.status === "done" ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}>{task.status === "done" ? <Check size={14} /> : <Circle size={17} />}</button>
    <div className="task-main"><div className="task-title-line"><h3>{task.title}</h3><StatusBadge status={task.status} /></div>{task.description && <p className="task-description">{task.description}</p>}<div className="task-meta"><PriorityBadge priority={task.priority} />{project && <span className="task-project">{project.name}</span>}{task.due_date && <span className={`task-due ${overdue ? "task-overdue" : ""}`}><CalendarDays size={13} />{overdue ? "Overdue · " : "Due "}{formatDate(task.due_date)}</span>}</div></div>
    <details className="relative task-actions"><summary className="icon-summary" aria-label={`Actions for ${task.title}`}><MoreHorizontal size={18} /></summary><div className="action-menu"><button onClick={onEdit}><Pencil size={14} />Edit task</button><button className="menu-danger" onClick={onDelete}>Delete task</button></div></details>
  </div>;
}
