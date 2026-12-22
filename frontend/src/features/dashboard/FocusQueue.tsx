import { ArrowUpRight, ListTodo } from "lucide-react";
import { Link } from "react-router-dom";
import { PriorityBadge } from "../../components/StatusBadge";
import { Card } from "../../components/ui";
import { formatDate, humanize } from "../../lib/format";
import type { Task } from "../../lib/types";

export function FocusQueue({ tasks }: { tasks: Task[] }) {
  return <Card className="shortcuts-card focus-queue">
    <div className="section-heading focus-queue-heading">
      <div><p className="eyebrow">NEXT UP</p><h2>Focus queue</h2></div>
      <ListTodo size={18} />
    </div>
    <p className="focus-queue-description">Overdue and due-today work appears first, followed by priority.</p>
    {tasks.length ? <ul className="focus-queue-list">
      {tasks.map((task) => <li key={task.id}>
        <Link to={`/tasks?task_id=${task.id}`}>
          <span className="focus-task-title">{task.title}<ArrowUpRight size={14} /></span>
          <span className="focus-task-meta"><PriorityBadge priority={task.priority} />
            <span>{task.due_date ? `Due ${formatDate(task.due_date)}` : humanize(task.status)}</span>
          </span>
        </Link>
      </li>)}
    </ul> : <p className="focus-queue-empty">No open tasks in your active workspace.</p>}
    <Link className="section-link focus-queue-link" to="/tasks">View all tasks <ArrowUpRight size={14} /></Link>
  </Card>;
}
