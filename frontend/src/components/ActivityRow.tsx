import { ArrowUpRight, CheckCircle2, CirclePlus, FolderKanban, Pencil, UserRound, Workflow } from "lucide-react";
import { Link } from "react-router-dom";
import type { Activity } from "../lib/types";
import { humanize, relativeTime } from "../lib/format";

const icons: Record<string, typeof FolderKanban> = {
  project_created: CirclePlus,
  project_updated: Pencil,
  project_archived: FolderKanban,
  task_created: CirclePlus,
  task_updated: Workflow,
  task_completed: CheckCircle2,
  profile_updated: UserRound,
};

function getActivityHref(activity: Activity): string | null {
  if (activity.related_entity_type === "project" && activity.related_entity_id) {
    return `/projects/${activity.related_entity_id}`;
  }
  if (activity.related_entity_type === "task" && activity.related_entity_id) {
    return `/tasks?task_id=${activity.related_entity_id}`;
  }
  return null;
}

export function ActivityRow({ activity }: { activity: Activity }) {
  const Icon = icons[activity.event_type] || ArrowUpRight;
  const label = String(activity.event_metadata.name || activity.event_metadata.title || "Workspace");
  const href = getActivityHref(activity);

  return (
    <div className="activity-row">
      <span className="activity-icon"><Icon size={14} /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px]">
          <span className="font-medium text-foreground">{humanize(activity.event_type)}</span>
          <span className="text-muted-foreground"> · </span>
          {href ? (
            <Link to={href} className="font-medium text-primary hover:underline">{label}</Link>
          ) : (
            <span className="text-muted-foreground">{label}</span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{relativeTime(activity.created_at)}</p>
      </div>
    </div>
  );
}
