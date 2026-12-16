import { CalendarDays, CheckCircle2, CircleDot, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { Project, Task, TaskStatus } from "../../lib/types";
import { formatDate } from "../../lib/format";
import { PriorityBadge, StatusBadge } from "../../components/StatusBadge";
import { ActionMenu } from "../../components/ui";

export function TaskRow({
  task,
  projects,
  onEdit,
  onDelete,
  onComplete,
  onStatusChange,
}: {
  task: Task;
  projects: Project[];
  onEdit: () => void;
  onDelete: () => void;
  onComplete: () => void;
  onStatusChange?: (status: TaskStatus) => void;
}) {
  const project = projects.find((item) => item.id === task.project_id);
  const overdue = task.due_date && task.status !== "done" && new Date(`${task.due_date}T23:59:59`) < new Date();
  const isDone = task.status === "done";

  return (
    <div className={`task-row ${isDone ? "task-row-done" : ""}`}>
      <button
        type="button"
        className={`task-check ${isDone ? "task-check-done" : ""}`}
        onClick={onComplete}
        aria-label={isDone ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}
      >
        {isDone ? <CheckCircle2 size={16} /> : <CircleDot size={16} />}
      </button>
      <div className="task-main">
        <div className="task-title-line">
          <h3>{task.title}</h3>
          <StatusBadge status={task.status} />
        </div>
        {task.description && <p className="task-description">{task.description}</p>}
        <div className="task-meta">
          <PriorityBadge priority={task.priority} />
          {project && <span className="task-project">{project.name}</span>}
          {task.due_date && (
            <span className={`task-due ${overdue ? "task-overdue" : ""}`}>
              <CalendarDays size={12} />
              {overdue ? "Overdue · " : "Due "}
              {formatDate(task.due_date)}
            </span>
          )}
        </div>
      </div>
      <div className="task-actions">
        {onStatusChange && (
          <select
            className="task-quick-status"
            aria-label={`Change status for ${task.title}`}
            value={task.status}
            onChange={(event) => onStatusChange(event.target.value as TaskStatus)}
          >
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="blocked">Blocked</option>
            <option value="done">Done</option>
          </select>
        )}
        <ActionMenu label={`Actions for ${task.title}`} trigger={<MoreHorizontal size={16} />}>
          <button type="button" onClick={onEdit}><Pencil size={14} />Edit task</button>
          <button type="button" className="menu-danger" onClick={onDelete}><Trash2 size={14} />Delete task</button>
        </ActionMenu>
      </div>
    </div>
  );
}
