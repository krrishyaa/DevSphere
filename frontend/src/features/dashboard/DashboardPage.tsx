import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BarChart3, CheckCircle2, CirclePlus, Clock3, FolderKanban, History, LayoutGrid, ListTodo, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import type { Dashboard, Profile } from "../../lib/types";
import { relativeTime } from "../../lib/format";
import { ActivityRow } from "../../components/ActivityRow";
import { ProjectCard } from "../../components/ProjectCard";
import { StatusBadge } from "../../components/StatusBadge";
import { Button, Card, EmptyState, ErrorPanel, Loading, PageHeader } from "../../components/ui";
import { FocusQueue } from "./FocusQueue";

function ProgressRing({ progress }: { progress: number }) {
  return (
    <div className="progress-ring" style={{ background: `conic-gradient(hsl(var(--positive)) ${progress * 3.6}deg, var(--ring-track) 0deg)` }}>
      <span>{progress}%</span>
    </div>
  );
}

export function DashboardPage() {
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/me") });
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dashboard>("/dashboard") });
  const recentAccess = useQuery({
    queryKey: ["recent-access"],
    queryFn: () => api<{ entity_type: string; entity_id: string; title: string; url: string; accessed_at: string }[]>("/recent-access"),
  });
  const analytics = useQuery({
    queryKey: ["analytics", "dashboard"],
    queryFn: () => api<{ total_activity: number; completed_tasks: number; overdue_tasks: number }>("/analytics?days=7&grain=day"),
  });

  if (dashboard.isLoading) return <div className="page-wide"><Loading label="Loading workspace overview" /></div>;
  if (dashboard.isError) {
    return (
      <div className="page-wide">
        <PageHeader title="Overview" description="Your projects, tasks, and recent activity." />
        <ErrorPanel message={dashboard.error.message} onRetry={() => void dashboard.refetch()} />
      </div>
    );
  }
  if (!dashboard.data) return <div className="page-wide"><Loading label="Loading workspace overview" /></div>;

  const data = dashboard.data;
  const name = profile.data?.display_name || "there";
  const firstName = name.split(" ")[0];
  const dateText = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date());

  return (
    <div className="page-wide dashboard-page">
      <section className="overview-banner">
        <div>
          <div className="overview-banner-meta">
            <span className="overview-status-dot" />
            <span>{dateText}</span>
            <span>·</span>
            <span>{data.active_projects} active {data.active_projects === 1 ? "project" : "projects"}</span>
            <span>·</span>
            <span>{data.pending_tasks} open {data.pending_tasks === 1 ? "task" : "tasks"}</span>
          </div>
          <h1>Welcome back, {firstName}</h1>
          <p>Review open tasks, track project progress, and inspect recent workspace changes.</p>
        </div>
        <div className="overview-actions">
          <Link to="/projects?new=1"><Button><Plus size={15} />New project</Button></Link>
          <Link to="/tasks?new=1"><Button variant="secondary"><ListTodo size={15} />New task</Button></Link>
        </div>
      </section>

      <section className="metric-grid" aria-label="Workspace summary">
        <MetricCard to="/projects" label="Projects" value={data.total_projects} icon={<FolderKanban size={16} />} iconClass="metric-purple" footer="Total repositories & projects" />
        <MetricCard to="/projects" label="In progress" value={data.active_projects} icon={<ArrowUpRight size={16} />} iconClass="metric-green" footer="Active projects" />
        <MetricCard to="/tasks" label="Open tasks" value={data.pending_tasks} icon={<Clock3 size={16} />} iconClass="metric-amber" footer="Remaining tasks" />
        <MetricCard to="/projects" label="Completed" value={data.completed_projects} icon={<CheckCircle2 size={16} />} iconClass="metric-blue" footer="Finished projects" />
      </section>

      <section className="dashboard-insights" aria-label="Weekly activity and recently accessed work">
        <Card className="dashboard-insight-card">
          <div className="dashboard-insight-heading">
            <span><BarChart3 size={16} /></span>
            <div>
              <b>This week</b>
              <small>Past 7 days of recorded activity</small>
            </div>
            <Link to="/analytics">Analytics <ArrowUpRight size={13} /></Link>
          </div>
          {analytics.isError ? (
            <p className="dashboard-insight-empty">Weekly analytics are unavailable right now.</p>
          ) : analytics.data ? (
            <div className="dashboard-insight-stats">
              <span><b>{analytics.data.total_activity}</b> events</span>
              <span><b>{analytics.data.completed_tasks}</b> tasks done</span>
              <span><b>{analytics.data.overdue_tasks}</b> overdue</span>
            </div>
          ) : (
            <Loading label="Loading weekly summary" />
          )}
        </Card>

        <Card className="dashboard-insight-card">
          <div className="dashboard-insight-heading">
            <span><History size={16} /></span>
            <div>
              <b>Recently visited</b>
              <small>Jump back into recent items</small>
            </div>
          </div>
          {recentAccess.isError ? (
            <p className="dashboard-insight-empty">Recent items are unavailable right now.</p>
          ) : recentAccess.isLoading ? (
            <Loading label="Loading recent items" />
          ) : recentAccess.data?.length ? (
            <div className="recent-access-list">
              {recentAccess.data.slice(0, 4).map((item) => (
                <Link key={`${item.entity_type}-${item.entity_id}`} to={item.url}>
                  <span className="truncate">{item.title}</span>
                  <small>{item.entity_type} · {relativeTime(item.accessed_at)}</small>
                </Link>
              ))}
            </div>
          ) : (
            <p className="dashboard-insight-empty">Projects and tasks you open will show up here.</p>
          )}
        </Card>
      </section>

      <div className="dashboard-grid">
        <div className="dashboard-stack">
          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">REPOSITORIES & WORK</p>
                <h2>Recent projects</h2>
              </div>
              <Link to="/projects" className="section-link">All projects <ArrowUpRight size={14} /></Link>
            </div>
            {data.recent_projects.length ? (
              <div className="recent-project-grid">
                {data.recent_projects.slice(0, 4).map((project) => <ProjectCard key={project.id} project={project} />)}
              </div>
            ) : (
              <Card>
                <EmptyState
                  icon={<FolderKanban size={19} />}
                  title="No projects yet"
                  description="Create your first project to organize tasks, milestones, and linked repositories."
                  action={<Link to="/projects?new=1"><Button><CirclePlus size={15} />Create project</Button></Link>}
                />
              </Card>
            )}
          </section>

          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">TIMELINE</p>
                <h2>Recent activity</h2>
              </div>
              <Link to="/activity" className="section-link">Full log <ArrowUpRight size={14} /></Link>
            </div>
            <Card className="activity-card">
              {data.recent_activity.length ? (
                data.recent_activity.map((item) => <ActivityRow key={item.id} activity={item} />)
              ) : (
                <EmptyState icon={<Clock3 size={18} />} title="No activity recorded" description="Changes to your projects and tasks will appear here." />
              )}
            </Card>
          </section>
        </div>

        <div className="dashboard-stack">
          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">PROGRESS</p>
                <h2>Active work</h2>
              </div>
              <Link to="/tasks" className="section-link">All tasks <ArrowUpRight size={14} /></Link>
            </div>
            <Card className="work-card">
              {data.project_progress.length ? (
                data.project_progress.slice(0, 4).map((project) => (
                  <Link to={`/projects/${project.id}`} key={project.id} className="work-item">
                    <div className="work-item-mark">{project.name.slice(0, 1).toUpperCase()}</div>
                    <div className="work-item-copy">
                      <div>
                        <b>{project.name}</b>
                        <StatusBadge status={project.status} />
                      </div>
                      <span>{project.completed_tasks} of {project.total_tasks} tasks complete</span>
                      <div className="progress-track"><span style={{ width: `${project.progress_percent}%` }} /></div>
                    </div>
                    <ProgressRing progress={project.progress_percent} />
                  </Link>
                ))
              ) : (
                <EmptyState
                  icon={<LayoutGrid size={18} />}
                  title="Nothing in progress"
                  description="Add tasks to a project to track completion here."
                  action={<Link to="/projects"><Button variant="secondary">Browse projects</Button></Link>}
                />
              )}
            </Card>
          </section>

          <FocusQueue tasks={data.focus_tasks ?? []} />

          <Card className="shortcuts-card">
            <div className="section-heading" style={{ marginBottom: 0 }}>
              <div>
                <p className="eyebrow">NAVIGATION</p>
                <h2>Quick access</h2>
              </div>
            </div>
            <div className="shortcuts-list">
              <Link to="/search" className="shortcut-row"><span>Search workspace</span><kbd>/</kbd></Link>
              <Link to="/reports" className="shortcut-row"><span>Export workspace data</span><kbd>JSON / CSV</kbd></Link>
              <Link to="/integrations" className="shortcut-row"><span>GitHub repositories</span><kbd>Read-only</kbd></Link>
              <Link to="/settings" className="shortcut-row"><span>Theme & preferences</span><kbd>Settings</kbd></Link>
            </div>
          </Card>
        </div>
      </div>

      <div className="dashboard-footnote">
        <span>Counts reflect saved workspace records.</span>
        <span>Checked {relativeTime(new Date().toISOString())}</span>
      </div>
    </div>
  );
}

function MetricCard({ to, label, value, icon, iconClass, footer }: { to: string; label: string; value: number; icon: React.ReactNode; iconClass: string; footer: string }) {
  return (
    <Link to={to} className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className={`metric-icon ${iconClass}`}>{icon}</span>
      </div>
      <div className="metric-value">{value.toLocaleString()}</div>
      <div className="metric-footer">
        <span>{footer}</span>
        <ArrowUpRight size={13} />
      </div>
    </Link>
  );
}
