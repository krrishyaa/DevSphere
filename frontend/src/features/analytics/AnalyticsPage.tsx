import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertTriangle, CheckCircle2, FolderKanban, ListTodo } from "lucide-react";
import { api } from "../../lib/api";
import type { Project } from "../../lib/types";
import { Card, ErrorPanel, Loading, PageHeader, Select } from "../../components/ui";

type Analytics = {
  start_date: string;
  end_date: string;
  project_id: string | null;
  project_status_counts: Record<string, number>;
  project_progress_distribution: Record<string, number>;
  current_project_progress: { project_id: string; name: string; status: string; completed_tasks: number; total_tasks: number; progress_percent: number }[];
  total_projects: number;
  active_projects: number;
  completed_projects: number;
  task_status_counts: Record<string, number>;
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  overdue_tasks: number;
  blocked_tasks: number;
  priority_counts: Record<string, number>;
  total_activity: number;
  completion_timeline: { date: string; activity_count: number; completed_tasks: number; completed_projects: number }[];
};

const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());

export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [grain, setGrain] = useState("day");
  const [projectId, setProjectId] = useState("");
  const [activeDate, setActiveDate] = useState<string | null>(null);

  const projects = useQuery({ queryKey: ["projects", "analytics"], queryFn: () => api<Project[]>("/projects?sort=name") });
  const params = new URLSearchParams({ days: String(days), grain });
  if (projectId) params.set("project_id", projectId);
  const analytics = useQuery({ queryKey: ["analytics", days, grain, projectId], queryFn: () => api<Analytics>(`/analytics?${params}`) });

  if (analytics.isLoading) {
    return (
      <div className="page-wide">
        <PageHeader title="Analytics" description="Activity and progress drawn from your workspace records." />
        <Loading label="Calculating analytics" />
      </div>
    );
  }
  if (analytics.isError) {
    return (
      <div className="page-wide">
        <PageHeader title="Analytics" description="Activity and progress drawn from your workspace records." />
        <ErrorPanel message={analytics.error.message} onRetry={() => void analytics.refetch()} />
      </div>
    );
  }

  const data = analytics.data!;
  const maxValue = Math.max(1, ...data.completion_timeline.map((point) => point.activity_count));
  const selectedPoint = data.completion_timeline.find((point) => point.date === activeDate) || data.completion_timeline[data.completion_timeline.length - 1];

  return (
    <div className="page-wide">
      <PageHeader
        eyebrow="WORKSPACE INSIGHTS"
        title="Analytics"
        description="Track completed work, current load, and recorded activity over time."
        action={
          <div className="analytics-filters">
            <label>
              <span>Range</span>
              <Select value={days} onChange={(event) => setDays(Number(event.target.value))}>
                <option value={7}>7 days</option>
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
              </Select>
            </label>
            <label>
              <span>Trend</span>
              <Select value={grain} onChange={(event) => setGrain(event.target.value)}>
                <option value="day">Daily</option>
                <option value="week">Weekly</option>
                <option value="month">Monthly</option>
              </Select>
            </label>
            <label>
              <span>Project</span>
              <Select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                <option value="">All projects</option>
                {(projects.data || []).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </Select>
            </label>
          </div>
        }
      />

      {projects.isError && <div className="mb-4"><ErrorPanel message={`Project filter unavailable: ${projects.error.message}`} onRetry={() => void projects.refetch()} /></div>}

      <section className="analytics-metrics">
        <Metric icon={<FolderKanban size={16} />} label="Projects" value={data.total_projects} detail={`${data.active_projects} active · ${data.completed_projects} completed`} />
        <Metric icon={<ListTodo size={16} />} label="Tasks completed" value={data.completed_tasks} detail={`${data.pending_tasks} pending of ${data.total_tasks}`} />
        <Metric icon={<AlertTriangle size={16} />} label="Needs attention" value={data.overdue_tasks + data.blocked_tasks} detail={`${data.overdue_tasks} overdue · ${data.blocked_tasks} blocked`} />
        <Metric icon={<Activity size={16} />} label="Activity" value={data.total_activity} detail={`Since ${data.start_date}`} />
      </section>

      <div className="analytics-grid">
        <Card className="analytics-card">
          <div className="analytics-heading">
            <div>
              <h2>Activity trend</h2>
              <p>Recorded updates and completed work by {grain}.</p>
            </div>
            {selectedPoint && data.total_activity > 0 && (
              <span className="trend-readout" aria-live="polite">
                {selectedPoint.date} · {selectedPoint.activity_count} events · {selectedPoint.completed_tasks} done
              </span>
            )}
          </div>
          {data.total_activity === 0 ? (
            <p className="analytics-empty">No activity was recorded in this range.</p>
          ) : (
            <div className="trend-chart" role="img" aria-label={`Activity trend with ${data.total_activity} recorded events`}>
              {data.completion_timeline.map((point) => (
                <div
                  className={`trend-column ${selectedPoint?.date === point.date ? "trend-column-active" : ""}`}
                  key={point.date}
                  title={`${point.date}: ${point.activity_count} events, ${point.completed_tasks} tasks completed`}
                  onMouseEnter={() => setActiveDate(point.date)}
                  onClick={() => setActiveDate(point.date)}
                >
                  <span className="trend-bar" style={{ height: `${Math.max(point.activity_count ? 8 : 3, (point.activity_count / maxValue) * 100)}%` }} />
                  <small>{point.date.slice(5)}</small>
                </div>
              ))}
            </div>
          )}
          <div className="chart-legend">
            <span><i />Recorded activity</span>
            <span><CheckCircle2 size={13} />Completed task events are included in recorded activity</span>
          </div>
        </Card>

        <Card className="analytics-card">
          <div className="analytics-heading"><div><h2>Project status</h2><p>Current distribution from your saved projects.</p></div></div>
          <CountBars counts={data.project_status_counts} empty="No projects to summarize." />
        </Card>
        <Card className="analytics-card">
          <div className="analytics-heading"><div><h2>Project completion</h2><p>Current task completion distribution by project.</p></div></div>
          <CountBars counts={data.project_progress_distribution} empty="No projects to summarize." />
        </Card>
        <Card className="analytics-card">
          <div className="analytics-heading"><div><h2>Task status</h2><p>Current task load and progress.</p></div></div>
          <CountBars counts={data.task_status_counts} empty="No tasks to summarize." />
        </Card>
        <Card className="analytics-card">
          <div className="analytics-heading"><div><h2>Priority mix</h2><p>Priority distribution across saved tasks.</p></div></div>
          <CountBars counts={data.priority_counts} empty="No tasks to summarize." />
        </Card>
      </div>

      <Card className="analytics-card project-progress-list">
        <div className="analytics-heading">
          <div>
            <h2>Progress by project</h2>
            <p>Completion calculated from saved task records.</p>
          </div>
        </div>
        {data.current_project_progress.length ? (
          data.current_project_progress.map((project) => (
            <div className="project-progress-analytics" key={project.project_id}>
              <div>
                <b>{project.name}</b>
                <small>{project.total_tasks ? `${project.completed_tasks} of ${project.total_tasks} tasks` : "No tasks"} · {label(project.status)}</small>
              </div>
              <div className="project-progress-track"><i style={{ width: `${project.progress_percent}%` }} /></div>
              <strong>{project.total_tasks ? `${project.progress_percent}%` : "—"}</strong>
            </div>
          ))
        ) : (
          <p className="analytics-empty">No projects to summarize.</p>
        )}
      </Card>

      <p className="analytics-note">Current status and project progress describe saved records. Trend history shows recorded events only.</p>
    </div>
  );
}

function Metric({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: number; detail: string }) {
  return (
    <Card className="analytics-metric">
      <span className="analytics-metric-icon">{icon}</span>
      <span className="analytics-metric-label">{label}</span>
      <b>{value.toLocaleString()}</b>
      <small>{detail}</small>
    </Card>
  );
}

function CountBars({ counts, empty }: { counts: Record<string, number>; empty: string }) {
  const max = Math.max(1, ...Object.values(counts));
  if (Object.values(counts).every((count) => count === 0)) return <p className="analytics-empty">{empty}</p>;
  return (
    <div className="count-bars">
      {Object.entries(counts).map(([key, count]) => (
        <div className="count-bar-row" key={key}>
          <span>{label(key)}</span>
          <span className="count-track"><i style={{ width: `${(count / max) * 100}%` }} /></span>
          <b>{count}</b>
        </div>
      ))}
    </div>
  );
}
