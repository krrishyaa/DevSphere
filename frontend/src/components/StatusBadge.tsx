import { Badge } from "./ui";
import { humanize } from "../lib/format";

export function StatusBadge({ status }: { status: string }) {
  const tone = status === "done" || status === "completed" || status === "active" ? "green" : status === "blocked" || status === "archived" ? "red" : status === "in_progress" || status === "on_hold" ? "blue" : status === "planning" || status === "todo" ? "amber" : "neutral";
  return <Badge tone={tone}>{humanize(status)}</Badge>;
}

export function PriorityBadge({ priority }: { priority: string }) {
  const tone = priority === "critical" ? "red" : priority === "high" ? "amber" : priority === "low" ? "neutral" : "blue";
  return <Badge tone={tone}>{humanize(priority)}</Badge>;
}
